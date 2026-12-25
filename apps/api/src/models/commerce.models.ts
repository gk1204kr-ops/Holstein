import mongoose, { Schema, Document } from 'mongoose';
import {
  IMAGE_DISPLAY_MODES,
  IMAGE_FOCAL_POSITIONS,
  ImageDisplayMode,
  ImageFocalPosition,
  ORDER_STATUSES,
  OrderStatus,
  PAYMENT_STATUSES,
  PaymentStatus,
  POPUP_FREQUENCIES,
  PopupFrequency,
  STOCK_MOVEMENT_TYPES,
  StockMovementType,
  UNITS,
  UnitType,
} from '@holstein/constants';

export interface ICategory extends Document {
  code?: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: mongoose.Types.ObjectId | null;
  sortOrder: number;
  isActive: boolean;
  isDeleted: boolean;
}

const categorySchema = new Schema<ICategory>(
  {
    code: { type: String, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true },
    imageUrl: { type: String },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'categories' },
);

export interface IProduct extends Document {
  sku: string;
  name: string;
  slug: string;
  categoryId: mongoose.Types.ObjectId;
  shortDescription?: string;
  description: string;
  images: string[];
  packSize: number;
  unit: UnitType;
  sellingPrice: number;
  mrp: number;
  dealerPrice?: number;
  gstPercent: number;
  hsnCode: string;
  nutritionInfo: Array<{ nutrient: string; value: string }>;
  feedingInstructions: string[];
  animalTypes: string[];
  benefits: string[];
  stockQuantity: number;
  reservedQuantity: number;
  reorderLevel: number;
  isFeatured: boolean;
  isActive: boolean;
  isDeleted: boolean;
}

const productSchema = new Schema<IProduct>(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    shortDescription: { type: String, trim: true },
    description: { type: String, required: true },
    images: [{ type: String }],
    packSize: { type: Number, required: true, min: 0.01 },
    unit: { type: String, enum: UNITS, required: true },
    sellingPrice: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    dealerPrice: { type: Number, min: 0 },
    gstPercent: { type: Number, default: 0, min: 0, max: 28 },
    hsnCode: { type: String, default: '23099090' },
    nutritionInfo: [{ nutrient: String, value: String }],
    feedingInstructions: [{ type: String }],
    animalTypes: [{ type: String }],
    benefits: [{ type: String }],
    stockQuantity: { type: Number, default: 0, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 20, min: 0 },
    isFeatured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'products' },
);
productSchema.index({ name: 'text', description: 'text', sku: 'text' });

export interface IProductBatch extends Document {
  productId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  batchNumber: string;
  manufacturedAt: Date;
  expiryDate: Date;
  quantity: number;
  costPrice: number;
}

const productBatchSchema = new Schema<IProductBatch>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    batchNumber: { type: String, required: true, trim: true },
    manufacturedAt: { type: Date, required: true },
    expiryDate: { type: Date, required: true },
    quantity: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'productBatches' },
);

export interface IInventory extends Document {
  productId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  availableQuantity: number;
  reservedQuantity: number;
  reorderLevel: number;
}

const inventorySchema = new Schema<IInventory>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    availableQuantity: { type: Number, default: 0, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 20, min: 0 },
  },
  { timestamps: true, collection: 'inventory' },
);

export interface IStockMovement extends Document {
  productId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  movementType: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceType?: string;
  referenceId?: string;
  note?: string;
  idempotencyKey?: string;
  createdBy?: mongoose.Types.ObjectId;
}

const stockMovementSchema = new Schema<IStockMovement>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    movementType: { type: String, enum: STOCK_MOVEMENT_TYPES, required: true },
    quantityDelta: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    referenceType: { type: String },
    referenceId: { type: String },
    note: { type: String },
    idempotencyKey: { type: String, sparse: true, unique: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'stockMovements' },
);

export interface IPromotion extends Document {
  code: string;
  title: string;
  description?: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  validFrom: Date;
  validTo: Date;
  usageLimit?: number;
  usedCount: number;
  singleUsePerCustomer: boolean;
  perCustomerLimit?: number;
  applicableProductIds: mongoose.Types.ObjectId[];
  applicableCategoryIds: mongoose.Types.ObjectId[];
  redeemedByCustomerIds: mongoose.Types.ObjectId[];
  isPopup: boolean;
  popupTitle?: string;
  popupSubtitle?: string;
  popupDescription?: string;
  popupImageUrl?: string;
  popupImageFit?: ImageDisplayMode;
  popupImagePosition?: ImageFocalPosition;
  popupCtaText?: string;
  popupCtaLink?: string;
  popupFrequency: PopupFrequency;
  showAfterLogin: boolean;
  priority: number;
  isActive: boolean;
  isDeleted: boolean;
}

const promotionSchema = new Schema<IPromotion>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    discountType: { type: String, enum: ['PERCENT', 'FLAT'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minOrderAmount: { type: Number, default: 0 },
    maxDiscountAmount: { type: Number },
    validFrom: { type: Date, required: true },
    validTo: { type: Date, required: true },
    usageLimit: { type: Number },
    usedCount: { type: Number, default: 0 },
    singleUsePerCustomer: { type: Boolean, default: false },
    perCustomerLimit: { type: Number },
    applicableProductIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    applicableCategoryIds: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    redeemedByCustomerIds: [{ type: Schema.Types.ObjectId }],
    isPopup: { type: Boolean, default: false },
    popupTitle: { type: String, trim: true },
    popupSubtitle: { type: String, trim: true },
    popupDescription: { type: String, trim: true },
    popupImageUrl: { type: String, trim: true },
    popupImageFit: { type: String, enum: IMAGE_DISPLAY_MODES, default: 'CONTAIN' },
    popupImagePosition: { type: String, enum: IMAGE_FOCAL_POSITIONS, default: 'center' },
    popupCtaText: { type: String, trim: true },
    popupCtaLink: { type: String, trim: true },
    popupFrequency: { type: String, enum: POPUP_FREQUENCIES, default: 'ONCE_PER_SESSION' },
    showAfterLogin: { type: Boolean, default: true },
    priority: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'promotions' },
);

export interface IAddress extends Document {
  customerId: mongoose.Types.ObjectId;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
  isDeleted: boolean;
}

const addressSchema = new Schema<IAddress>(
  {
    customerId: { type: Schema.Types.ObjectId, required: true, index: true },
    label: { type: String, default: 'Home' },
    recipientName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    country: { type: String, default: 'India' },
    isDefault: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'addresses' },
);

export interface ICart extends Document {
  ownerId: mongoose.Types.ObjectId;
  ownerType: 'CUSTOMER' | 'DEALER';
  items: Array<{ productId: mongoose.Types.ObjectId; quantity: number }>;
  couponCode?: string;
}

const cartSchema = new Schema<ICart>(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true, unique: true },
    ownerType: { type: String, enum: ['CUSTOMER', 'DEALER'], default: 'CUSTOMER' },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        quantity: { type: Number, required: true, min: 1 },
      },
    ],
    couponCode: { type: String, uppercase: true },
  },
  { timestamps: true, collection: 'carts' },
);

export interface IWishlist extends Document {
  customerId: mongoose.Types.ObjectId;
  productIds: mongoose.Types.ObjectId[];
}

const wishlistSchema = new Schema<IWishlist>(
  {
    customerId: { type: Schema.Types.ObjectId, required: true, unique: true },
    productIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
  },
  { timestamps: true, collection: 'wishlists' },
);

export interface IOrder extends Document {
  orderNumber: string;
  customerId: mongoose.Types.ObjectId;
  customerType: 'CUSTOMER' | 'DEALER';
  customerName: string;
  customerEmail: string;
  orderSource: 'WEBSITE' | 'ANDROID' | 'ADMIN' | 'DEALER';
  items: Array<{
    productId: mongoose.Types.ObjectId;
    sku: string;
    name: string;
    imageUrl?: string;
    quantity: number;
    unitPrice: number;
    mrp: number;
    gstPercent: number;
    taxAmount: number;
    lineTotal: number;
  }>;
  shippingAddress: {
    label: string;
    recipientName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
  couponCode?: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  grandTotal: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  idempotencyKey: string;
  stockDeducted: boolean;
  statusHistory: Array<{
    status: OrderStatus;
    note?: string;
    updatedBy?: mongoose.Types.ObjectId;
    updatedAt: Date;
  }>;
  adminNotes?: string;
  isDeleted: boolean;
}

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, required: true, index: true },
    customerType: { type: String, enum: ['CUSTOMER', 'DEALER'], default: 'CUSTOMER' },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    orderSource: { type: String, enum: ['WEBSITE', 'ANDROID', 'ADMIN', 'DEALER'], default: 'WEBSITE' },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        sku: { type: String, required: true },
        name: { type: String, required: true },
        imageUrl: { type: String },
        quantity: { type: Number, required: true, min: 1 },
        unitPrice: { type: Number, required: true },
        mrp: { type: Number, required: true },
        gstPercent: { type: Number, required: true },
        taxAmount: { type: Number, required: true },
        lineTotal: { type: Number, required: true },
      },
    ],
    shippingAddress: {
      label: String,
      recipientName: String,
      phone: String,
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
      country: String,
    },
    couponCode: { type: String },
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    shippingFee: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    orderStatus: { type: String, enum: ORDER_STATUSES, default: 'PENDING_PAYMENT', index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'PENDING', index: true },
    idempotencyKey: { type: String, required: true, unique: true },
    stockDeducted: { type: Boolean, default: false },
    statusHistory: [
      {
        status: { type: String, enum: ORDER_STATUSES, required: true },
        note: String,
        updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    adminNotes: { type: String },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'orders' },
);

export interface IOrderItemDoc extends Document {
  orderId: mongoose.Types.ObjectId;
  productId: mongoose.Types.ObjectId;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
  taxAmount: number;
  lineTotal: number;
}

const orderItemSchema = new Schema<IOrderItemDoc>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true },
    unitPrice: { type: Number, required: true },
    gstPercent: { type: Number, required: true },
    taxAmount: { type: Number, required: true },
    lineTotal: { type: Number, required: true },
  },
  { timestamps: true, collection: 'orderItems' },
);

export interface IPayment extends Document {
  orderId: mongoose.Types.ObjectId;
  orderNumber: string;
  customerId: mongoose.Types.ObjectId;
  provider: 'RAZORPAY' | 'OFFLINE' | 'BANK_TRANSFER';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  verifiedAt?: Date;
  metadata?: Record<string, unknown>;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, required: true, index: true },
    provider: { type: String, enum: ['RAZORPAY', 'OFFLINE', 'BANK_TRANSFER'], default: 'RAZORPAY' },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, sparse: true, unique: true },
    razorpaySignature: { type: String },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'INITIATED', index: true },
    verifiedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'payments' },
);

export interface IRefund extends Document {
  orderId: mongoose.Types.ObjectId;
  paymentId: mongoose.Types.ObjectId;
  amount: number;
  reason: string;
  razorpayRefundId?: string;
  status: 'REQUESTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  processedBy?: mongoose.Types.ObjectId;
}

const refundSchema = new Schema<IRefund>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    reason: { type: String, required: true },
    razorpayRefundId: { type: String },
    status: { type: String, enum: ['REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED'], default: 'REQUESTED' },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'refunds' },
);

export interface IInvoice extends Document {
  invoiceNumber: string;
  orderId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  grandTotal: number;
  issuedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, required: true, index: true },
    subtotal: { type: Number, required: true },
    taxAmount: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'invoices' },
);

export const CategoryModel = mongoose.model<ICategory>('Category', categorySchema);
export const ProductModel = mongoose.model<IProduct>('Product', productSchema);
export const ProductBatchModel = mongoose.model<IProductBatch>('ProductBatch', productBatchSchema);
export const InventoryModel = mongoose.model<IInventory>('Inventory', inventorySchema);
export const StockMovementModel = mongoose.model<IStockMovement>('StockMovement', stockMovementSchema);
export const PromotionModel = mongoose.model<IPromotion>('Promotion', promotionSchema);
export const AddressModel = mongoose.model<IAddress>('Address', addressSchema);
export const CartModel = mongoose.model<ICart>('Cart', cartSchema);
export const WishlistModel = mongoose.model<IWishlist>('Wishlist', wishlistSchema);
export const OrderModel = mongoose.model<IOrder>('Order', orderSchema);
export const OrderItemModel = mongoose.model<IOrderItemDoc>('OrderItem', orderItemSchema);
export const PaymentModel = mongoose.model<IPayment>('Payment', paymentSchema);
export const RefundModel = mongoose.model<IRefund>('Refund', refundSchema);
export const InvoiceModel = mongoose.model<IInvoice>('Invoice', invoiceSchema);
