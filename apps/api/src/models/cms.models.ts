import mongoose, { Schema, Document } from 'mongoose';
import {
  CMS_SECTION_KEYS,
  CmsSectionKey,
  IMAGE_DISPLAY_MODES,
  IMAGE_FOCAL_POSITIONS,
  ImageDisplayMode,
  ImageFocalPosition,
} from '@holstein/constants';

export interface IWebsiteContent extends Document {
  sectionKey: CmsSectionKey;
  title: string;
  subtitle?: string;
  body?: string;
  ctaLabel?: string;
  ctaHref?: string;
  imageUrl?: string;
  images?: string[];
  items?: Array<Record<string, unknown>>;
  metadata?: Record<string, unknown>;
  isPublished: boolean;
  updatedBy?: mongoose.Types.ObjectId;
}

const websiteContentSchema = new Schema<IWebsiteContent>(
  {
    sectionKey: { type: String, enum: CMS_SECTION_KEYS, required: true, unique: true },
    title: { type: String, required: true },
    subtitle: { type: String },
    body: { type: String },
    ctaLabel: { type: String },
    ctaHref: { type: String },
    imageUrl: { type: String },
    images: [{ type: String }],
    items: [{ type: Schema.Types.Mixed }],
    metadata: { type: Schema.Types.Mixed },
    isPublished: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'websiteContent' },
);

export interface IBanner extends Document {
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl: string;
  mobileImageUrl?: string;
  imageFit?: ImageDisplayMode;
  imagePosition?: ImageFocalPosition;
  ctaText?: string;
  ctaLink?: string;
  placement: 'HERO' | 'PROMO' | 'MOBILE_HOME';
  sortOrder: number;
  isActive: boolean;
}

const bannerSchema = new Schema<IBanner>(
  {
    title: { type: String, required: true },
    subtitle: { type: String },
    description: { type: String },
    imageUrl: { type: String, required: true },
    mobileImageUrl: { type: String },
    imageFit: { type: String, enum: IMAGE_DISPLAY_MODES, default: 'COVER' },
    imagePosition: { type: String, enum: IMAGE_FOCAL_POSITIONS, default: 'center' },
    ctaText: { type: String },
    ctaLink: { type: String },
    placement: { type: String, enum: ['HERO', 'PROMO', 'MOBILE_HOME'], default: 'HERO' },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'banners' },
);

export interface ITestimonial extends Document {
  authorName: string;
  authorRole: string;
  location?: string;
  rating: number;
  quote?: string;
  videoUrl?: string;
  avatarUrl?: string;
  sortOrder?: number;
  isFeatured: boolean;
  isActive: boolean;
}

const testimonialSchema = new Schema<ITestimonial>(
  {
    authorName: { type: String, required: true },
    authorRole: { type: String, required: true },
    location: { type: String },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    quote: { type: String },
    videoUrl: { type: String },
    avatarUrl: { type: String },
    sortOrder: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'testimonials' },
);

export interface INotification extends Document {
  recipientId?: mongoose.Types.ObjectId;
  recipientRole?: string;
  title: string;
  message: string;
  category: 'ORDER' | 'PAYMENT' | 'FARM' | 'VETERINARY' | 'MILK' | 'CRM' | 'HRM' | 'SYSTEM';
  isRead: boolean;
  actionUrl?: string;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientId: { type: Schema.Types.ObjectId, index: true },
    recipientRole: { type: String, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: ['ORDER', 'PAYMENT', 'FARM', 'VETERINARY', 'MILK', 'CRM', 'HRM', 'SYSTEM'],
      default: 'SYSTEM',
    },
    isRead: { type: Boolean, default: false },
    actionUrl: { type: String },
  },
  { timestamps: true, collection: 'notifications' },
);

export interface IAuditLog extends Document {
  actorId?: mongoose.Types.ObjectId;
  actorName?: string;
  actorRole?: string;
  action: string;
  module: string;
  entityType: string;
  entityId?: string;
  entityLabel?: string;
  summary?: string;
  reversible: boolean;
  previousState?: Record<string, unknown>;
  nextState?: Record<string, unknown>;
  reverted: boolean;
  revertedAt?: Date;
  revertedById?: mongoose.Types.ObjectId;
  revertedByName?: string;
  revertReason?: string;
  expiresAt?: Date;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, index: true },
    actorName: { type: String },
    actorRole: { type: String },
    action: { type: String, required: true, index: true },
    module: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, index: true },
    entityLabel: { type: String },
    summary: { type: String },
    reversible: { type: Boolean, default: false, index: true },
    previousState: { type: Schema.Types.Mixed },
    nextState: { type: Schema.Types.Mixed },
    reverted: { type: Boolean, default: false, index: true },
    revertedAt: { type: Date },
    revertedById: { type: Schema.Types.ObjectId },
    revertedByName: { type: String },
    revertReason: { type: String },
    expiresAt: { type: Date, index: true },
    metadata: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
  },
  { timestamps: true, collection: 'auditLogs' },
);

export interface IIdempotencyRecord extends Document {
  key: string;
  scope: string;
  responseStatus: number;
  responseBody: unknown;
}

const idempotencySchema = new Schema<IIdempotencyRecord>(
  {
    key: { type: String, required: true },
    scope: { type: String, required: true },
    responseStatus: { type: Number, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, collection: 'idempotencyRecords' },
);
idempotencySchema.index({ key: 1, scope: 1 }, { unique: true });

export const WebsiteContentModel = mongoose.model<IWebsiteContent>('WebsiteContent', websiteContentSchema);
export const BannerModel = mongoose.model<IBanner>('Banner', bannerSchema);
export const TestimonialModel = mongoose.model<ITestimonial>('Testimonial', testimonialSchema);
export const NotificationModel = mongoose.model<INotification>('Notification', notificationSchema);
export const AuditLogModel = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
export const IdempotencyRecordModel = mongoose.model<IIdempotencyRecord>('IdempotencyRecord', idempotencySchema);
