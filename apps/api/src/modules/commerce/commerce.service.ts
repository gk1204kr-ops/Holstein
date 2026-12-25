import crypto from 'crypto';
import { calculateGstBreakdown, roundMoney } from '@holstein/shared-utils';
import {
  AddressModel,
  CartModel,
  IdempotencyRecordModel,
  InvoiceModel,
  NotificationModel,
  OrderItemModel,
  OrderModel,
  PaymentModel,
  ProductModel,
  PromotionModel,
  StockMovementModel,
} from '../../models';
import { AppError } from '../../utils/AppError';
import { withTransaction } from '../../utils/transactions';
import { getRazorpayClient } from '../../config/integrations';
import { env } from '../../config/env';
import { generateNextSequenceCode } from '../crm/crm.service';

const FREE_SHIPPING_THRESHOLD = 5000;
const STANDARD_SHIPPING_FEE = 150;

export async function evaluateCouponForCart(params: {
  ownerId: string;
  couponCode: string;
  items: Array<{ productId: string; categoryId?: string; lineSubtotal: number }>;
  subtotal: number;
}) {
  const cleanCode = params.couponCode.trim().toUpperCase();
  const promo = await PromotionModel.findOne({
    code: cleanCode,
    isDeleted: { $ne: true },
  }).lean();

  if (!promo) {
    return { valid: false as const, message: 'Invalid coupon code', discountAmount: 0 };
  }
  if (!promo.isActive) {
    return { valid: false as const, message: 'This offer is currently inactive', discountAmount: 0 };
  }

  const now = new Date();
  if (now < new Date(promo.validFrom)) {
    return { valid: false as const, message: 'This coupon is not active yet', discountAmount: 0 };
  }
  if (now > new Date(promo.validTo)) {
    return { valid: false as const, message: 'This coupon has expired', discountAmount: 0 };
  }
  if (promo.usageLimit && promo.usedCount >= promo.usageLimit) {
    return {
      valid: false as const,
      message: 'This coupon has reached its global redemption limit',
      discountAmount: 0,
    };
  }

  const perCustomerCap = promo.singleUsePerCustomer ? 1 : promo.perCustomerLimit;
  if (perCustomerCap && params.ownerId) {
    const recordedUses = (promo.redeemedByCustomerIds || []).filter(
      (id) => String(id) === String(params.ownerId),
    ).length;
    const orderUses = await OrderModel.countDocuments({
      customerId: params.ownerId,
      couponCode: promo.code,
      isDeleted: false,
      orderStatus: { $nin: ['CANCELLED', 'REJECTED'] },
    });
    if (Math.max(recordedUses, orderUses) >= perCustomerCap) {
      return {
        valid: false as const,
        message: promo.singleUsePerCustomer
          ? 'This coupon can only be redeemed once per customer account'
          : `You have reached the ${perCustomerCap}-use limit for this coupon`,
        discountAmount: 0,
      };
    }
  }

  const prodIds = new Set((promo.applicableProductIds || []).map((id) => String(id)));
  const catIds = new Set((promo.applicableCategoryIds || []).map((id) => String(id)));
  const hasRestrictions = prodIds.size > 0 || catIds.size > 0;

  let eligibleSubtotal = params.subtotal;
  if (hasRestrictions) {
    eligibleSubtotal = params.items
      .filter(
        (item) =>
          (prodIds.size > 0 && prodIds.has(item.productId)) ||
          (catIds.size > 0 && item.categoryId && catIds.has(item.categoryId)),
      )
      .reduce((acc, item) => roundMoney(acc + item.lineSubtotal), 0);

    if (eligibleSubtotal <= 0) {
      return {
        valid: false as const,
        message: 'This coupon is not applicable to the items in your cart',
        discountAmount: 0,
      };
    }
  }

  if (eligibleSubtotal < (promo.minOrderAmount || 0)) {
    return {
      valid: false as const,
      message: `Minimum order value of ₹${promo.minOrderAmount.toLocaleString('en-IN')} is required for ${promo.code}`,
      discountAmount: 0,
    };
  }

  let discountAmount =
    promo.discountType === 'PERCENT'
      ? roundMoney((eligibleSubtotal * promo.discountValue) / 100)
      : promo.discountValue;

  if (promo.maxDiscountAmount) {
    discountAmount = Math.min(discountAmount, promo.maxDiscountAmount);
  }
  discountAmount = roundMoney(Math.min(discountAmount, eligibleSubtotal));

  return {
    valid: true as const,
    code: promo.code,
    message: `${promo.code} applied — you save ₹${discountAmount.toLocaleString('en-IN')}`,
    discountAmount,
    promotion: promo,
  };
}

export async function computeCartBreakdown(
  ownerId: string,
  ownerType: 'CUSTOMER' | 'DEALER',
  explicitCouponCode?: string,
  strictCoupon = false,
) {
  const cart = await CartModel.findOne({ ownerId });
  const rawItems = cart?.items || [];

  const productIds = rawItems.map((i) => i.productId);
  const products = await ProductModel.find({
    _id: { $in: productIds },
    isActive: true,
    isDeleted: false,
  }).lean();
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  let subtotal = 0;
  let taxAmount = 0;

  const computedItems = rawItems
    .map((item) => {
      const prod = productMap.get(String(item.productId));
      if (!prod) return null;
      const unitPrice =
        ownerType === 'DEALER' && prod.dealerPrice !== undefined ? prod.dealerPrice : prod.sellingPrice;
      const breakdown = calculateGstBreakdown(unitPrice, item.quantity, prod.gstPercent);
      subtotal = roundMoney(subtotal + breakdown.lineSubtotal);
      taxAmount = roundMoney(taxAmount + breakdown.lineTax);
      return {
        productId: String(prod._id),
        categoryId: prod.categoryId ? String(prod.categoryId) : undefined,
        sku: prod.sku,
        name: prod.name,
        imageUrl: prod.images?.[0],
        packSize: prod.packSize,
        unit: prod.unit,
        quantity: item.quantity,
        unitPrice,
        mrp: prod.mrp,
        gstPercent: prod.gstPercent,
        lineSubtotal: breakdown.lineSubtotal,
        lineTax: breakdown.lineTax,
        lineTotal: breakdown.lineTotal,
        availableStock: Math.max(0, prod.stockQuantity - prod.reservedQuantity),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const couponCode = explicitCouponCode || cart?.couponCode;
  let discountAmount = 0;
  let appliedCoupon: string | undefined;
  let couponMessage: string | undefined;

  if (couponCode && subtotal > 0) {
    const evalResult = await evaluateCouponForCart({
      ownerId,
      couponCode,
      items: computedItems,
      subtotal,
    });
    if (evalResult.valid) {
      discountAmount = evalResult.discountAmount;
      appliedCoupon = evalResult.code;
      couponMessage = evalResult.message;
    } else if (strictCoupon) {
      throw new AppError(evalResult.message, 400, 'COUPON_INVALID');
    } else {
      couponMessage = evalResult.message;
    }
  }

  const shippingFee =
    computedItems.length === 0 || subtotal - discountAmount >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING_FEE;
  const grandTotal = roundMoney(Math.max(0, subtotal - discountAmount + taxAmount + shippingFee));

  return {
    cartId: cart ? String(cart._id) : '',
    items: computedItems,
    couponCode: appliedCoupon,
    couponMessage,
    discountAmount,
    subtotal,
    taxAmount,
    shippingFee,
    grandTotal,
  };
}

export const commerceService = {
  async createOrderFromCart(params: {
    customerId: string;
    customerType: 'CUSTOMER' | 'DEALER';
    customerName: string;
    customerEmail: string;
    addressId: string;
    couponCode?: string;
    idempotencyKey: string;
    orderSource: 'WEBSITE' | 'ANDROID' | 'ADMIN' | 'DEALER';
    paymentMethod: 'RAZORPAY' | 'OFFLINE' | 'CREDIT';
    notes?: string;
  }) {
    const existingIdempotent = await IdempotencyRecordModel.findOne({
      key: params.idempotencyKey,
      scope: `CREATE_ORDER_${params.customerId}`,
    }).lean();

    if (existingIdempotent) {
      return existingIdempotent.responseBody as {
        order: unknown;
        razorpay?: unknown;
      };
    }

    const address = await AddressModel.findOne({
      _id: params.addressId,
      customerId: params.customerId,
      isDeleted: false,
    }).lean();

    if (!address) {
      throw new AppError('Delivery address not found', 404, 'ADDRESS_NOT_FOUND');
    }

    const breakdown = await computeCartBreakdown(
      params.customerId,
      params.customerType,
      params.couponCode,
      Boolean(params.couponCode),
    );

    if (breakdown.items.length === 0) {
      throw new AppError('Your cart is empty', 400, 'CART_EMPTY');
    }

    for (const item of breakdown.items) {
      if (item.availableStock < item.quantity) {
        throw new AppError(
          `Insufficient available stock for ${item.name} (available: ${item.availableStock})`,
          409,
          'INSUFFICIENT_STOCK',
        );
      }
    }

    const orderNumber = await generateNextSequenceCode('O', OrderModel, 'orderNumber');

    const createdOrder = await withTransaction(async (session) => {
      // Reserve stock atomically inside transaction
      for (const item of breakdown.items) {
        const updated = await ProductModel.findOneAndUpdate(
          {
            _id: item.productId,
            isDeleted: false,
            $expr: { $gte: [{ $subtract: ['$stockQuantity', '$reservedQuantity'] }, item.quantity] },
          },
          { $inc: { reservedQuantity: item.quantity } },
          { new: true, session: session || undefined },
        );

        if (!updated) {
          throw new AppError(`Stock changed concurrently for ${item.name}`, 409, 'STOCK_CONFLICT');
        }
      }

      const [order] = await OrderModel.create(
        [
          {
            orderNumber,
            customerId: params.customerId,
            customerType: params.customerType,
            customerName: params.customerName,
            customerEmail: params.customerEmail,
            orderSource: params.orderSource,
            items: breakdown.items.map((item) => ({
              productId: item.productId,
              sku: item.sku,
              name: item.name,
              imageUrl: item.imageUrl,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              mrp: item.mrp,
              gstPercent: item.gstPercent,
              taxAmount: item.lineTax,
              lineTotal: item.lineTotal,
            })),
            shippingAddress: {
              label: address.label,
              recipientName: address.recipientName,
              phone: address.phone,
              line1: address.line1,
              line2: address.line2,
              city: address.city,
              state: address.state,
              pincode: address.pincode,
              country: address.country,
            },
            couponCode: breakdown.couponCode,
            subtotal: breakdown.subtotal,
            discountAmount: breakdown.discountAmount,
            taxAmount: breakdown.taxAmount,
            shippingFee: breakdown.shippingFee,
            grandTotal: breakdown.grandTotal,
            orderStatus: params.paymentMethod === 'RAZORPAY' ? 'PENDING_PAYMENT' : 'PENDING_REVIEW',
            paymentStatus: params.paymentMethod === 'RAZORPAY' ? 'INITIATED' : 'PENDING',
            idempotencyKey: params.idempotencyKey,
            stockDeducted: false,
            statusHistory: [
              {
                status: params.paymentMethod === 'RAZORPAY' ? 'PENDING_PAYMENT' : 'PENDING_REVIEW',
                note: params.notes || `Order created via ${params.orderSource}`,
                updatedAt: new Date(),
              },
            ],
          },
        ],
        { session: session || undefined },
      );

      await OrderItemModel.insertMany(
        breakdown.items.map((item) => ({
          orderId: order._id,
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          gstPercent: item.gstPercent,
          taxAmount: item.lineTax,
          lineTotal: item.lineTotal,
        })),
        { session: session || undefined },
      );

      // Record promotion usage if a coupon was applied
      if (breakdown.couponCode) {
        const promoDoc = await PromotionModel.findOneAndUpdate(
          {
            code: breakdown.couponCode,
            isActive: true,
            isDeleted: { $ne: true },
            $or: [{ usageLimit: null }, { usageLimit: { $exists: false } }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
          },
          {
            $inc: { usedCount: 1 },
            $push: { redeemedByCustomerIds: params.customerId },
          },
          { new: true, session: session || undefined },
        );
        if (!promoDoc) {
          throw new AppError('Coupon is no longer available or usage limit reached', 400, 'COUPON_INVALID');
        }
      }

      // Clear customer cart after order reservation
      await CartModel.updateOne(
        { ownerId: params.customerId },
        { $set: { items: [], couponCode: undefined } },
        { session: session || undefined },
      );

      return order;
    });

    let razorpayPayload:
      | {
          orderId: string;
          amount: number;
          currency: string;
          keyId: string;
          mode: 'LIVE' | 'TEST_CONFIG_MISSING';
        }
      | undefined;

    if (params.paymentMethod === 'RAZORPAY') {
      const razorpay = getRazorpayClient();
      const amountPaise = Math.round(createdOrder.grandTotal * 100);

      if (razorpay) {
        const rpOrder = await razorpay.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: createdOrder.orderNumber,
        });
        await PaymentModel.create({
          orderId: createdOrder._id,
          orderNumber: createdOrder.orderNumber,
          customerId: params.customerId,
          provider: 'RAZORPAY',
          razorpayOrderId: rpOrder.id,
          amount: createdOrder.grandTotal,
          currency: 'INR',
          status: 'INITIATED',
        });
        razorpayPayload = {
          orderId: rpOrder.id,
          amount: amountPaise,
          currency: 'INR',
          keyId: env.razorpayKeyId,
          mode: 'LIVE',
        };
      } else {
        await PaymentModel.create({
          orderId: createdOrder._id,
          orderNumber: createdOrder.orderNumber,
          customerId: params.customerId,
          provider: 'RAZORPAY',
          amount: createdOrder.grandTotal,
          currency: 'INR',
          status: 'PENDING',
          metadata: { note: 'Razorpay credentials not configured in backend environment' },
        });
        razorpayPayload = {
          orderId: '',
          amount: amountPaise,
          currency: 'INR',
          keyId: '',
          mode: 'TEST_CONFIG_MISSING',
        };
      }
    } else {
      await PaymentModel.create({
        orderId: createdOrder._id,
        orderNumber: createdOrder.orderNumber,
        customerId: params.customerId,
        provider: 'OFFLINE',
        amount: createdOrder.grandTotal,
        currency: 'INR',
        status: 'PENDING',
      });
    }

    await NotificationModel.create({
      recipientRole: 'ADMIN',
      title: `New Order ${createdOrder.orderNumber}`,
      message: `${params.customerName} placed an order worth ₹${createdOrder.grandTotal}.`,
      category: 'ORDER',
      actionUrl: `/orders`,
    });

    const responsePayload = { order: createdOrder, razorpay: razorpayPayload };
    await IdempotencyRecordModel.create({
      key: params.idempotencyKey,
      scope: `CREATE_ORDER_${params.customerId}`,
      responseStatus: 201,
      responseBody: responsePayload,
    });

    return responsePayload;
  },

  async verifyRazorpayPayment(params: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) {
    if (!env.razorpayKeySecret) {
      throw new AppError(
        'Razorpay secret is not configured on backend; payment cannot be verified.',
        503,
        'RAZORPAY_NOT_CONFIGURED',
      );
    }

    const expectedSignature = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
      .digest('hex');

    if (expectedSignature !== params.razorpaySignature) {
      throw new AppError('Invalid Razorpay payment signature', 400, 'INVALID_PAYMENT_SIGNATURE');
    }

    return this.markOrderPaidAndEligibleForReview({
      orderId: params.orderId,
      razorpayOrderId: params.razorpayOrderId,
      razorpayPaymentId: params.razorpayPaymentId,
      razorpaySignature: params.razorpaySignature,
    });
  },

  async markOrderPaidAndEligibleForReview(params: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature?: string;
  }) {
    return withTransaction(async (session) => {
      const order = await OrderModel.findById(params.orderId).session(session || null);
      if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

      let payment = await PaymentModel.findOne({ orderId: order._id }).session(session || null);
      if (!payment) {
        [payment] = await PaymentModel.create(
          [
            {
              orderId: order._id,
              orderNumber: order.orderNumber,
              customerId: order.customerId,
              provider: 'RAZORPAY',
              razorpayOrderId: params.razorpayOrderId,
              razorpayPaymentId: params.razorpayPaymentId,
              razorpaySignature: params.razorpaySignature,
              amount: order.grandTotal,
              currency: 'INR',
              status: 'PAID',
              verifiedAt: new Date(),
            },
          ],
          { session: session || undefined },
        );
      } else {
        payment.razorpayOrderId = params.razorpayOrderId;
        payment.razorpayPaymentId = params.razorpayPaymentId;
        payment.razorpaySignature = params.razorpaySignature;
        payment.status = 'PAID';
        payment.verifiedAt = new Date();
        await payment.save({ session: session || undefined });
      }

      if (order.paymentStatus !== 'PAID') {
        order.paymentStatus = 'PAID';
        if (order.orderStatus === 'PENDING_PAYMENT') {
          order.orderStatus = 'PENDING_REVIEW';
          order.statusHistory.push({
            status: 'PENDING_REVIEW',
            note: `Payment verified (${params.razorpayPaymentId}). Eligible for admin review.`,
            updatedAt: new Date(),
          });
        }
        await order.save({ session: session || undefined });
      }

      return { order, payment };
    });
  },

  async updateOrderStatusByAdmin(params: {
    orderId: string;
    nextStatus: string;
    note?: string;
    adminUserId: string;
  }) {
    return withTransaction(async (session) => {
      const order = await OrderModel.findById(params.orderId).session(session || null);
      if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');

      // Deduct physical stock ONLY ONCE upon admin confirmation/processing
      if (
        (params.nextStatus === 'CONFIRMED' || params.nextStatus === 'PROCESSING') &&
        !order.stockDeducted
      ) {
        for (const item of order.items) {
          const product = await ProductModel.findById(item.productId).session(session || null);
          if (!product) continue;
          const previousStock = product.stockQuantity;
          const newStock = Math.max(0, previousStock - item.quantity);
          product.stockQuantity = newStock;
          product.reservedQuantity = Math.max(0, product.reservedQuantity - item.quantity);
          await product.save({ session: session || undefined });

          await StockMovementModel.create(
            [
              {
                productId: product._id,
                movementType: 'SALE_DEDUCTION',
                quantityDelta: -item.quantity,
                previousStock,
                newStock,
                referenceType: 'Order',
                referenceId: String(order._id),
                note: `Order ${order.orderNumber} confirmed`,
                idempotencyKey: `ORDER_DEDUCT_${order._id}_${product._id}`,
                createdBy: params.adminUserId,
              },
            ],
            { session: session || undefined },
          );
        }
        order.stockDeducted = true;

        // Auto-generate invoice if not already issued
        const existingInvoice = await InvoiceModel.findOne({ orderId: order._id }).session(
          session || null,
        );
        if (!existingInvoice) {
          const invoiceNumber = await generateNextSequenceCode('I', InvoiceModel, 'invoiceNumber');
          await InvoiceModel.create(
            [
              {
                invoiceNumber,
                orderId: order._id,
                customerId: order.customerId,
                subtotal: order.subtotal,
                taxAmount: order.taxAmount,
                discountAmount: order.discountAmount,
                grandTotal: order.grandTotal,
              },
            ],
            { session: session || undefined },
          );
        }
      }

      // Release reserved stock if cancelled/rejected before deduction
      if (
        (params.nextStatus === 'CANCELLED' || params.nextStatus === 'REJECTED') &&
        !order.stockDeducted &&
        order.orderStatus !== 'CANCELLED' &&
        order.orderStatus !== 'REJECTED'
      ) {
        for (const item of order.items) {
          await ProductModel.updateOne(
            { _id: item.productId },
            { $inc: { reservedQuantity: -item.quantity } },
            { session: session || undefined },
          );
        }
      }

      order.orderStatus = params.nextStatus as typeof order.orderStatus;
      order.statusHistory.push({
        status: order.orderStatus,
        note: params.note || `Updated to ${params.nextStatus}`,
        updatedBy: params.adminUserId as unknown as typeof order.statusHistory[0]['updatedBy'],
        updatedAt: new Date(),
      });
      await order.save({ session: session || undefined });

      return order;
    });
  },
};
