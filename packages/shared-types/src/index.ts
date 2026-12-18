import type {
  AnimalCategory,
  AnimalHealthStatus,
  CaseSeverity,
  CmsSectionKey,
  EnquiryType,
  LeadStage,
  MilkShift,
  ModuleCode,
  OrderStatus,
  PaymentStatus,
  PermissionAction,
  PopupFrequency,
  ImageDisplayMode,
  ImageFocalPosition,
  RoleCode,
  StockMovementType,
  UnitType,
} from '@holstein/constants';

// ============================================================================
// Standard API Contracts
// ============================================================================

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code: string;
  errors?: Array<{ field?: string; message: string }>;
  timestamp: string;
}

// ============================================================================
// Auth & RBAC
// ============================================================================

export type AuthUserType = 'EMPLOYEE' | 'CUSTOMER' | 'DEALER';

export interface PermissionGrant {
  module: ModuleCode;
  actions: PermissionAction[];
}

export interface RoleDTO {
  _id: string;
  name: string;
  code: RoleCode;
  description?: string;
  permissions: PermissionGrant[];
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthUserDTO {
  _id: string;
  userType: AuthUserType;
  name: string;
  username?: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  roleCode: RoleCode;
  permissions: Partial<Record<ModuleCode, PermissionAction[]>>;
  organizationId?: string;
  branchId?: string;
  regionId?: string;
  assignedFarmIds?: string[];
  emailVerified: boolean;
  isActive: boolean;
}

export interface AuthTokensDTO {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthSessionResponse {
  user: AuthUserDTO;
  tokens: AuthTokensDTO;
}

// ============================================================================
// Organization Hierarchy
// ============================================================================

export interface OrganizationDTO {
  _id: string;
  name: string;
  code: string;
  gstin?: string;
  email: string;
  phone: string;
  address: string;
  logoUrl?: string;
  isActive: boolean;
}

export interface RegionDTO {
  _id: string;
  organizationId: string;
  name: string;
  code: string;
  state: string;
  managerId?: string;
  isActive: boolean;
}

export interface BranchDTO {
  _id: string;
  organizationId: string;
  regionId?: string;
  name: string;
  code: string;
  city: string;
  state: string;
  address?: string;
  phone?: string;
  managerId?: string;
  isActive: boolean;
}

// ============================================================================
// People & Partners
// ============================================================================

export interface AddressDTO {
  _id: string;
  customerId: string;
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
}

export interface CustomerDTO {
  _id: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  emailVerified: boolean;
  isActive: boolean;
  organizationId?: string;
  branchId?: string;
  totalOrders?: number;
  totalSpent?: number;
  createdAt: string;
}

export interface DealerDTO {
  _id: string;
  organizationId: string;
  branchId?: string;
  regionId?: string;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  gstin?: string;
  pan?: string;
  city: string;
  state: string;
  address: string;
  creditLimit: number;
  outstandingBalance: number;
  status: 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED';
  createdAt: string;
}

// ============================================================================
// Catalog, Inventory & Orders
// ============================================================================

export interface CategoryDTO {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface NutritionFact {
  nutrient: string;
  value: string;
}

export interface ProductDTO {
  _id: string;
  sku: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName?: string;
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
  nutritionInfo: NutritionFact[];
  feedingInstructions: string[];
  animalTypes: string[];
  benefits: string[];
  stockQuantity: number;
  reservedQuantity: number;
  reorderLevel: number;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItemDTO {
  productId: string;
  sku: string;
  name: string;
  imageUrl?: string;
  packSize: number;
  unit: UnitType;
  quantity: number;
  unitPrice: number;
  gstPercent: number;
  lineSubtotal: number;
  lineTax: number;
  lineTotal: number;
}

export interface CartDTO {
  _id: string;
  items: CartItemDTO[];
  couponCode?: string;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  shippingFee: number;
  grandTotal: number;
}

export interface QuotationDTO {
  quotationId: string;
  items: CartItemDTO[];
  couponCode?: string;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  shippingFee: number;
  grandTotal: number;
  currency: string;
  validUntil: string;
}

export interface OrderItemDTO {
  productId: string;
  sku: string;
  name: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
  mrp: number;
  gstPercent: number;
  taxAmount: number;
  lineTotal: number;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  note?: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface OrderDTO {
  _id: string;
  orderNumber: string;
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  orderSource: 'WEBSITE' | 'ANDROID' | 'ADMIN' | 'DEALER';
  items: OrderItemDTO[];
  shippingAddress: Omit<AddressDTO, '_id' | 'customerId' | 'isDefault'>;
  couponCode?: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  shippingFee: number;
  grandTotal: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  statusHistory: OrderStatusHistoryEntry[];
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDTO {
  _id: string;
  orderId: string;
  orderNumber: string;
  provider: 'RAZORPAY' | 'OFFLINE' | 'BANK_TRANSFER';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
}

export interface StockMovementDTO {
  _id: string;
  productId: string;
  productName?: string;
  sku?: string;
  branchId?: string;
  movementType: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceType?: string;
  referenceId?: string;
  note?: string;
  createdBy?: string;
  createdAt: string;
}

// ============================================================================
// Dairy, Farm, Animal, Veterinary & Milk Modules
// ============================================================================

export interface FarmDTO {
  _id: string;
  organizationId: string;
  branchId?: string;
  regionId?: string;
  code: string;
  name: string;
  ownerName: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  capacity: number;
  totalAnimals?: number;
  isActive: boolean;
  createdAt: string;
}

export interface AnimalDTO {
  _id: string;
  farmId: string;
  farmName?: string;
  animalCode: string;
  earTag: string;
  rfidTag?: string;
  name: string;
  breed: string;
  category: AnimalCategory;
  gender: 'FEMALE' | 'MALE';
  dateOfBirth: string;
  weightKg: number;
  heightCm?: number;
  bodyConditionScore?: number;
  healthStatus: AnimalHealthStatus;
  lactationStage?: string;
  daysInLactation?: number;
  expectedDryDate?: string;
  avgDailyMilkLitres?: number;
  photoUrl?: string;
  isActive: boolean;
  createdAt: string;
}

export interface VeterinaryRecordDTO {
  _id: string;
  animalId: string;
  animalCode?: string;
  animalName?: string;
  farmId: string;
  veterinaryOfficerId?: string;
  caseType: 'CHECKUP' | 'DISEASE' | 'VACCINATION' | 'TREATMENT' | 'FOLLOW_UP';
  issue: string;
  severity: CaseSeverity;
  diagnosis?: string;
  treatmentGiven?: string;
  medicineId?: string;
  medicineName?: string;
  dosage?: string;
  notes?: string;
  visitDate: string;
  followUpDate?: string;
  status: 'IN_REVIEW' | 'UNDER_TREATMENT' | 'TREATMENT_STARTED' | 'ISOLATION' | 'RECOVERED' | 'CLOSED';
  createdAt: string;
}

export interface MedicineDTO {
  _id: string;
  name: string;
  code: string;
  manufacturer?: string;
  category: string;
  unit: string;
  stockQuantity: number;
  reorderLevel: number;
  expiryDate?: string;
  isActive: boolean;
}

export interface MilkCollectionDTO {
  _id: string;
  farmId?: string;
  farmName?: string;
  collectionCenterName?: string;
  sourceType: 'FARM' | 'CENTER';
  collectorId: string;
  collectorName?: string;
  collectionDate: string;
  shift: MilkShift;
  quantityLitres: number;
  fatPercent?: number;
  snfPercent?: number;
  proteinPercent?: number;
  clientRequestId?: string;
  status: 'RECORDED' | 'VERIFIED' | 'REJECTED';
  createdAt: string;
}

export interface MilkQualityRecordDTO {
  _id: string;
  milkCollectionId?: string;
  farmId: string;
  animalId?: string;
  animalCode?: string;
  fatPercent: number;
  snfPercent: number;
  proteinPercent: number;
  temperatureC?: number;
  adulterationFree: boolean;
  result: 'PASSED' | 'RETEST_REQUIRED' | 'FAILED';
  testedBy: string;
  testedAt: string;
}

// ============================================================================
// Sales CRM, Enquiries, CMS & Analytics
// ============================================================================

export interface LeadDTO {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  farmOrBusinessName?: string;
  city?: string;
  state?: string;
  source: 'WEBSITE' | 'FIELD_VISIT' | 'DEALER_REFERRAL' | 'PHONE' | 'ANDROID';
  stage: LeadStage;
  estimatedMonthlyOrderValue?: number;
  assignedToId?: string;
  assignedToName?: string;
  nextFollowUpDate?: string;
  notes?: string;
  createdAt: string;
}

export interface EnquiryDTO {
  _id: string;
  type: EnquiryType;
  name: string;
  email: string;
  phone: string;
  companyOrFarm?: string;
  city?: string;
  state?: string;
  message: string;
  status: 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
}

export interface CmsSectionDTO {
  _id: string;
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
  updatedAt: string;
}

export interface BannerDTO {
  _id: string;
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

export interface PromotionDTO {
  _id: string;
  code: string;
  title: string;
  description?: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  validFrom: string;
  validTo: string;
  usageLimit?: number;
  usedCount: number;
  singleUsePerCustomer: boolean;
  perCustomerLimit?: number;
  applicableProductIds?: string[];
  applicableCategoryIds?: string[];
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
  priority?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponValidationResultDTO {
  valid: boolean;
  code: string;
  message: string;
  discountAmount: number;
  promotion?: PromotionDTO;
}

export interface TestimonialDTO {
  _id: string;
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

export interface NotificationDTO {
  _id: string;
  title: string;
  message: string;
  category: 'ORDER' | 'PAYMENT' | 'FARM' | 'VETERINARY' | 'MILK' | 'SYSTEM';
  isRead: boolean;
  actionUrl?: string;
  createdAt: string;
}

export interface AdminDashboardMetricsDTO {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    pendingReviewOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockProducts: number;
    totalDealers: number;
    totalFarms: number;
    totalAnimals: number;
    healthyAnimalsPercent: number;
    todayMilkLitres: number;
    avgFatPercent: number;
    avgSnfPercent: number;
    pendingVetFollowUps: number;
    openLeads: number;
  };
  milkTrend: Array<{ date: string; litres: number; farmsLitres: number; centersLitres: number }>;
  animalDistribution: Array<{ category: string; count: number; percent: number }>;
  revenueTrend: Array<{ date: string; revenue: number; orders: number }>;
  recentAlerts: Array<{ id: string; title: string; severity: string; createdAt: string }>;
  recentOrders: OrderDTO[];
}
