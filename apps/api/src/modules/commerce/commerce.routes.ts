import crypto from 'crypto';
import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS } from '@holstein/constants';
import {
  addressSchema,
  applyCouponSchema,
  cartItemUpdateSchema,
  createOrderSchema,
  createQuotationSchema,
  updateOrderStatusSchema,
  verifyRazorpayPaymentSchema,
} from '@holstein/shared-validation';
import {
  AddressModel,
  CartModel,
  InvoiceModel,
  OrderModel,
  PaymentModel,
  ProductModel,
  RefundModel,
  WishlistModel,
} from '../../models';
import { authenticate } from '../../middleware/auth';
import { requireCommerceActor, requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog } from '../../middleware/audit';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { sendSuccess } from '../../utils/apiResponse';
import { env } from '../../config/env';
import { getRazorpayClient } from '../../config/integrations';
import { commerceService, computeCartBreakdown } from './commerce.service';

export const commerceRouter: Router = Router();

// ============================================================================
// Cart
// ============================================================================
commerceRouter.get('/cart', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
    const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType);
    return sendSuccess(res, { _id: breakdown.cartId, ...breakdown });
  } catch (err) {
    return next(err);
  }
});

commerceRouter.put(
  '/cart/items',
  authenticate,
  requireCommerceActor,
  validateBody(cartItemUpdateSchema),
  async (req, res, next) => {
    try {
      const { productId, quantity } = req.body;
      const product = await ProductModel.findOne({ _id: productId, isActive: true, isDeleted: false });
      if (!product) return next(new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND'));

      const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
      let cart = await CartModel.findOne({ ownerId: req.auth!.userId });
      if (!cart) {
        cart = await CartModel.create({
          ownerId: req.auth!.userId,
          ownerType,
          items: [{ productId, quantity }],
        });
      } else {
        const idx = cart.items.findIndex((i) => String(i.productId) === productId);
        if (idx >= 0) {
          cart.items[idx].quantity = quantity;
        } else {
          cart.items.push({ productId, quantity });
        }
        await cart.save();
      }
      const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType);
      return sendSuccess(res, { _id: breakdown.cartId, ...breakdown }, 'Cart updated');
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.delete(
  '/cart/items/:productId',
  authenticate,
  requireCommerceActor,
  async (req, res, next) => {
    try {
      const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
      await CartModel.updateOne(
        { ownerId: req.auth!.userId },
        { $pull: { items: { productId: req.params.productId } } },
      );
      const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType);
      return sendSuccess(res, { _id: breakdown.cartId, ...breakdown }, 'Item removed from cart');
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.post(
  '/cart/coupon',
  authenticate,
  requireCommerceActor,
  validateBody(applyCouponSchema),
  async (req, res, next) => {
    try {
      const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
      const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType, req.body.code, true);
      await CartModel.updateOne(
        { ownerId: req.auth!.userId },
        { $set: { couponCode: breakdown.couponCode } },
      );
      return sendSuccess(
        res,
        { _id: breakdown.cartId, ...breakdown },
        breakdown.couponMessage || 'Coupon applied',
      );
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.delete('/cart/coupon', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
    await CartModel.updateOne(
      { ownerId: req.auth!.userId },
      { $unset: { couponCode: 1 } },
    );
    const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType);
    return sendSuccess(res, { _id: breakdown.cartId, ...breakdown }, 'Coupon removed');
  } catch (err) {
    return next(err);
  }
});

commerceRouter.delete('/cart', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
    await CartModel.updateOne(
      { ownerId: req.auth!.userId },
      { $set: { items: [], couponCode: undefined } },
    );
    const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType);
    return sendSuccess(res, { _id: breakdown.cartId, ...breakdown }, 'Cart cleared');
  } catch (err) {
    return next(err);
  }
});

// ============================================================================
// Wishlist
// ============================================================================
commerceRouter.get('/wishlist', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const wl = await WishlistModel.findOne({ customerId: req.auth!.userId })
      .populate('productIds')
      .lean();
    return sendSuccess(res, wl?.productIds || []);
  } catch (err) {
    return next(err);
  }
});

commerceRouter.post(
  '/wishlist/toggle/:productId',
  authenticate,
  requireCommerceActor,
  async (req, res, next) => {
    try {
      const { productId } = req.params;
      let wl = await WishlistModel.findOne({ customerId: req.auth!.userId });
      if (!wl) {
        wl = await WishlistModel.create({
          customerId: req.auth!.userId,
          productIds: [productId],
        });
      } else {
        const exists = wl.productIds.some((id) => String(id) === productId);
        if (exists) {
          wl.productIds = wl.productIds.filter((id) => String(id) !== productId);
        } else {
          wl.productIds.push(productId as unknown as typeof wl.productIds[0]);
        }
        await wl.save();
      }
      const populated = await WishlistModel.findById(wl._id).populate('productIds').lean();
      const wishlisted = (wl.productIds || []).some((id) => String(id) === productId);
      return sendSuccess(res, { wishlisted, items: populated?.productIds || [] });
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Addresses
// ============================================================================
commerceRouter.get('/addresses', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const addresses = await AddressModel.find({
      customerId: req.auth!.userId,
      isDeleted: false,
    })
      .sort({ isDefault: -1, createdAt: -1 })
      .lean();
    return sendSuccess(res, addresses);
  } catch (err) {
    return next(err);
  }
});

commerceRouter.post(
  '/addresses',
  authenticate,
  requireCommerceActor,
  validateBody(addressSchema),
  async (req, res, next) => {
    try {
      if (req.body.isDefault) {
        await AddressModel.updateMany(
          { customerId: req.auth!.userId },
          { $set: { isDefault: false } },
        );
      }
      const created = await AddressModel.create({
        ...req.body,
        customerId: req.auth!.userId,
      });
      return sendSuccess(res, created, 'Address added', 201);
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.patch(
  '/addresses/:id',
  authenticate,
  requireCommerceActor,
  async (req, res, next) => {
    try {
      if (req.body.isDefault) {
        await AddressModel.updateMany(
          { customerId: req.auth!.userId },
          { $set: { isDefault: false } },
        );
      }
      const updated = await AddressModel.findOneAndUpdate(
        { _id: req.params.id, customerId: req.auth!.userId, isDeleted: false },
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND'));
      return sendSuccess(res, updated, 'Address updated');
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.delete(
  '/addresses/:id',
  authenticate,
  requireCommerceActor,
  async (req, res, next) => {
    try {
      await AddressModel.updateOne(
        { _id: req.params.id, customerId: req.auth!.userId },
        { $set: { isDeleted: true } },
      );
      return sendSuccess(res, null, 'Address removed');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Quotation & Orders
// ============================================================================
commerceRouter.post(
  '/orders/quotation',
  authenticate,
  requireCommerceActor,
  validateBody(createQuotationSchema),
  async (req, res, next) => {
    try {
      const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
      const breakdown = await computeCartBreakdown(
        req.auth!.userId,
        ownerType,
        req.body.couponCode,
      );
      return sendSuccess(res, {
        quotationId: `QT-${Date.now()}`,
        ...breakdown,
        currency: 'INR',
        validUntil: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      });
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.post(
  '/orders',
  authenticate,
  requireCommerceActor,
  validateBody(createOrderSchema),
  async (req, res, next) => {
    try {
      const customerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
      const result = await commerceService.createOrderFromCart({
        customerId: req.auth!.userId,
        customerType,
        customerName: req.auth!.name,
        customerEmail: req.auth!.email,
        addressId: req.body.addressId,
        couponCode: req.body.couponCode,
        idempotencyKey: req.body.idempotencyKey,
        orderSource: req.body.orderSource,
        paymentMethod: req.body.paymentMethod,
        notes: req.body.notes,
      });
      await recordAuditLog({
        req,
        action: 'CREATE_ORDER',
        module: MODULES.ORDERS,
        entityType: 'Order',
        entityId: String((result.order as { _id: unknown })._id),
      });
      return sendSuccess(res, result, 'Order created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.get('/orders/my', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
    const filter = { customerId: req.auth!.userId, isDeleted: false };
    const [orders, total] = await Promise.all([
      OrderModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      OrderModel.countDocuments(filter),
    ]);
    return sendSuccess(res, orders, 'Orders fetched', 200, buildPaginationMeta(page, limit, total));
  } catch (err) {
    return next(err);
  }
});

commerceRouter.get(
  '/orders',
  authenticate,
  requirePermission(MODULES.ORDERS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = { isDeleted: false };
      if (req.query.orderStatus) filter.orderStatus = req.query.orderStatus;
      if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
      if (req.query.orderSource) filter.orderSource = req.query.orderSource;
      if (req.query.startDate || req.query.endDate) {
        const dateFilter: Record<string, Date> = {};
        if (req.query.startDate) dateFilter.$gte = new Date(String(req.query.startDate));
        if (req.query.endDate) {
          const end = new Date(String(req.query.endDate));
          end.setHours(23, 59, 59, 999);
          dateFilter.$lte = end;
        }
        filter.createdAt = dateFilter;
      }
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ orderNumber: rx }, { customerName: rx }, { customerEmail: rx }];
      }
      const [orders, total] = await Promise.all([
        OrderModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        OrderModel.countDocuments(filter),
      ]);
      return sendSuccess(res, orders, 'Orders fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.get('/orders/:id', authenticate, async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
    if (!order) return next(new AppError('Order not found', 404, 'ORDER_NOT_FOUND'));

    if (
      (req.auth!.userType === 'CUSTOMER' || req.auth!.userType === 'DEALER') &&
      String(order.customerId) !== req.auth!.userId
    ) {
      return next(new AppError('Access denied to this order', 403, 'FORBIDDEN'));
    }
    return sendSuccess(res, order);
  } catch (err) {
    return next(err);
  }
});

commerceRouter.post('/orders/:id/cancel', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({
      _id: req.params.id,
      customerId: req.auth!.userId,
      isDeleted: false,
    }).lean();
    if (!order) return next(new AppError('Order not found', 404, 'ORDER_NOT_FOUND'));

    const cancellable = ['PENDING_PAYMENT', 'PENDING_REVIEW', 'CONFIRMED'];
    if (!cancellable.includes(order.orderStatus)) {
      return next(
        new AppError(
          `Orders in ${order.orderStatus} status cannot be cancelled online`,
          400,
          'ORDER_CANNOT_CANCEL',
        ),
      );
    }

    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Cancelled by customer';

    // If physical stock was already deducted at CONFIRMED stage, restore it cleanly
    if (order.stockDeducted) {
      for (const item of order.items) {
        await ProductModel.updateOne(
          { _id: item.productId },
          { $inc: { stockQuantity: item.quantity } },
        );
      }
    }

    const updated = await commerceService.updateOrderStatusByAdmin({
      orderId: req.params.id,
      nextStatus: 'CANCELLED',
      note: reason,
      adminUserId: req.auth!.userId,
    });
    return sendSuccess(res, updated, 'Order cancelled');
  } catch (err) {
    return next(err);
  }
});

commerceRouter.post('/orders/:id/reorder', authenticate, requireCommerceActor, async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({
      _id: req.params.id,
      customerId: req.auth!.userId,
      isDeleted: false,
    }).lean();
    if (!order) return next(new AppError('Order not found', 404, 'ORDER_NOT_FOUND'));

    const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
    let cart = await CartModel.findOne({ ownerId: req.auth!.userId });
    if (!cart) {
      cart = await CartModel.create({ ownerId: req.auth!.userId, ownerType, items: [] });
    }

    let addedCount = 0;
    for (const item of order.items) {
      const prod = await ProductModel.findOne({
        _id: item.productId,
        isActive: true,
        isDeleted: false,
      }).lean();
      if (!prod) continue;
      const available = Math.max(0, prod.stockQuantity - prod.reservedQuantity);
      if (available <= 0) continue;
      const qtyToAdd = Math.min(item.quantity, available);
      const idx = cart.items.findIndex((i) => String(i.productId) === String(prod._id));
      if (idx >= 0) {
        cart.items[idx].quantity = Math.min(available, cart.items[idx].quantity + qtyToAdd);
      } else {
        cart.items.push({ productId: prod._id, quantity: qtyToAdd });
      }
      addedCount += 1;
    }

    if (addedCount === 0) {
      return next(
        new AppError('Items from this order are currently unavailable or out of stock', 409, 'OUT_OF_STOCK'),
      );
    }

    await cart.save();
    const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType);
    return sendSuccess(res, { _id: breakdown.cartId, ...breakdown }, 'Items added to cart');
  } catch (err) {
    return next(err);
  }
});

commerceRouter.patch(
  '/orders/:id/status',
  authenticate,
  requirePermission(MODULES.ORDERS, PERMISSION_ACTIONS.UPDATE),
  validateBody(updateOrderStatusSchema),
  async (req, res, next) => {
    try {
      const existing = await OrderModel.findById(req.params.id)
        .select('orderStatus orderNumber')
        .lean();
      const updated = await commerceService.updateOrderStatusByAdmin({
        orderId: req.params.id,
        nextStatus: req.body.status,
        note: req.body.note,
        adminUserId: req.auth!.userId,
      });
      await recordAuditLog({
        req,
        action: 'UPDATE_ORDER_STATUS',
        module: MODULES.ORDERS,
        entityType: 'Order',
        entityId: String(updated._id),
        entityLabel: existing?.orderNumber || updated.orderNumber || String(updated._id),
        summary: `Order status changed from ${existing?.orderStatus || 'UNKNOWN'} to ${req.body.status}`,
        reversible: Boolean(existing?.orderStatus),
        previousState: existing ? { orderStatus: existing.orderStatus } : undefined,
        nextState: { orderStatus: req.body.status },
        metadata: { previousStatus: existing?.orderStatus, status: req.body.status },
      });
      return sendSuccess(res, updated, 'Order status updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Payments, Refunds & Invoices
// ============================================================================
commerceRouter.post(
  '/payments/razorpay/verify',
  authenticate,
  requireCommerceActor,
  validateBody(verifyRazorpayPaymentSchema),
  async (req, res, next) => {
    try {
      const result = await commerceService.verifyRazorpayPayment(req.body);
      return sendSuccess(res, result, 'Payment verified');
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.post('/payments/razorpay/webhook', async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (!env.razorpayWebhookSecret || typeof signature !== 'string') {
      return next(new AppError('Webhook verification not configured or missing signature', 400, 'WEBHOOK_INVALID'));
    }
    const rawBody = JSON.stringify(req.body);
    const expected = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(rawBody)
      .digest('hex');
    if (expected !== signature) {
      return next(new AppError('Invalid Razorpay webhook signature', 401, 'WEBHOOK_SIGNATURE_MISMATCH'));
    }

    const event = req.body?.event;
    if (event === 'payment.captured') {
      const entity = req.body?.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        const payment = await PaymentModel.findOne({ razorpayOrderId: entity.order_id });
        if (payment) {
          await commerceService.markOrderPaidAndEligibleForReview({
            orderId: String(payment.orderId),
            razorpayOrderId: entity.order_id,
            razorpayPaymentId: entity.id,
          });
        }
      }
    }
    return sendSuccess(res, { received: true });
  } catch (err) {
    return next(err);
  }
});

commerceRouter.get(
  '/payments',
  authenticate,
  requirePermission(MODULES.PAYMENTS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const [items, total] = await Promise.all([
        PaymentModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        PaymentModel.countDocuments(),
      ]);
      return sendSuccess(res, items, 'Payments fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.get(
  '/refunds',
  authenticate,
  requirePermission(MODULES.REFUNDS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const refunds = await RefundModel.find().populate('orderId', 'orderNumber grandTotal').sort({ createdAt: -1 }).lean();
      return sendSuccess(res, refunds);
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.post(
  '/refunds',
  authenticate,
  requirePermission(MODULES.REFUNDS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const { orderId, amount, reason } = req.body;
      const payment = await PaymentModel.findOne({ orderId, status: 'PAID' });
      if (!payment) return next(new AppError('No paid payment found for this order', 404, 'PAYMENT_NOT_FOUND'));

      let razorpayRefundId: string | undefined;
      let status: 'REQUESTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' = 'REQUESTED';
      const razorpay = getRazorpayClient();
      if (razorpay && payment.razorpayPaymentId) {
        const rpRefund = await razorpay.payments.refund(payment.razorpayPaymentId, {
          amount: Math.round(Number(amount) * 100),
          notes: { reason },
        });
        razorpayRefundId = rpRefund.id;
        status = 'PROCESSING';
      }

      const refund = await RefundModel.create({
        orderId,
        paymentId: payment._id,
        amount,
        reason,
        razorpayRefundId,
        status,
        processedBy: req.auth!.userId,
      });
      return sendSuccess(res, refund, 'Refund initiated', 201);
    } catch (err) {
      return next(err);
    }
  },
);

commerceRouter.get('/invoices', authenticate, async (req, res, next) => {
  try {
    const filter =
      req.auth!.userType === 'CUSTOMER' || req.auth!.userType === 'DEALER'
        ? { customerId: req.auth!.userId }
        : {};
    const invoices = await InvoiceModel.find(filter)
      .populate('orderId', 'orderNumber orderStatus paymentStatus')
      .sort({ issuedAt: -1 })
      .lean();
    return sendSuccess(res, invoices);
  } catch (err) {
    return next(err);
  }
});
