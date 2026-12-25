import type {
  AnimalCategory,
  AnimalHealthStatus,
  AttendanceStatus,
  CaseSeverity,
  CmsSectionKey,
  CrmTaskStatus,
  CrmTaskType,
  EmploymentStatus,
  EmploymentType,
  EnquiryType,
  HolidayType,
  LeadPriority,
  LeadSource,
  LeadStage,
  LeaveStatus,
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
  customerCode?: string;
  name: string;
  username?: string;
  companyName?: string;
  contactPerson?: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  address?: string;
  state?: string;
  city?: string;
  pincode?: string;
  region?: string;
  area?: string;
  territory?: string;
  customerCategory?: string;
  customerType?: 'DIRECT_FARM' | 'DEALER' | 'DISTRIBUTOR' | 'RETAIL' | 'INSTITUTIONAL' | 'ECOMMERCE';
  sourceLeadId?: string;
  assignedSalesmanId?: string;
  assignedSalesmanName?: string;
  accountManagerId?: string;
  accountManagerName?: string;
  customerStatus?: 'ACTIVE' | 'INACTIVE' | 'PROSPECT' | 'VIP' | 'CHURNED';
  lastContactDate?: string;
  nextFollowUpDate?: string;
  notes?: string;
  notesList?: Array<{ text: string; authorName?: string; createdAt: string }>;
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
  code?: string;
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

export interface FarmerDTO {
  _id: string;
  farmerCode: string;
  name: string;
  phone: string;
  email?: string;
  village?: string;
  city: string;
  district: string;
  state: string;
  status: 'ACTIVE' | 'INACTIVE';
  assignedUserIds?: string[];
  assignedUsers?: Array<{ _id: string; name: string; roleCode: string }>;
  totalFarms?: number;
  totalAnimals?: number;
  createdAt: string;
}

export interface CollectionCenterDTO {
  _id: string;
  code: string;
  name: string;
  village?: string;
  city: string;
  district?: string;
  state: string;
  phone?: string;
  inchargeUserId?: string;
  inchargeUserName?: string;
  assignedUserIds?: string[];
  capacityLitres: number;
  isActive: boolean;
  createdAt: string;
}

export interface FarmDTO {
  _id: string;
  organizationId: string;
  branchId?: string;
  regionId?: string;
  farmerId?: string;
  assignedUserIds?: string[];
  assignedUsers?: Array<{ _id: string; name: string; roleCode: string }>;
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
  farmName?: string;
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
  notes?: string;
}

// ============================================================================
// Sales CRM, Enquiries, CMS & Analytics
// ============================================================================

export interface LeadHistoryEntry {
  fromStage?: string;
  toStage?: string;
  changedById?: string;
  changedByName?: string;
  note?: string;
  timestamp: string;
}

export interface LeadAssignmentHistoryEntry {
  fromUserId?: string;
  fromUserName?: string;
  toUserId: string;
  toUserName: string;
  method: 'ROUND_ROBIN' | 'MANUAL' | 'BULK' | 'SELF';
  assignedById?: string;
  assignedByName?: string;
  reason?: string;
  timestamp: string;
}

export interface LeadNoteEntry {
  _id?: string;
  text: string;
  authorId?: string;
  authorName?: string;
  createdAt: string;
}

export interface LeadCallLogEntry {
  _id?: string;
  direction: 'OUTGOING' | 'INCOMING';
  outcome: string;
  durationSec?: number;
  notes?: string;
  loggedById?: string;
  loggedByName?: string;
  loggedAt: string;
}

export interface LeadDTO {
  _id: string;
  leadNumber?: string;
  name: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  companyName?: string;
  farmOrBusinessName?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  region?: string;
  area?: string;
  territory?: string;
  source: LeadSource | string;
  medium?: 'WEBSITE_MANUAL' | 'BULK_IMPORT' | 'THIRD_PARTY' | string;
  integrationProvider?: string;
  externalRefId?: string;
  leadCategory?: string;
  productInterest?: string;
  businessRequirement?: string;
  stage: LeadStage | string;
  priority?: LeadPriority;
  estimatedBusinessValue?: number;
  estimatedMonthlyOrderValue?: number;
  assignedToId?: string;
  assignedToName?: string;
  ownerId?: string;
  ownerName?: string;
  telecallerId?: string;
  telecallerName?: string;
  fieldSalesId?: string;
  fieldSalesName?: string;
  salesManagerId?: string;
  salesManagerName?: string;
  transferredToSales?: boolean;
  transferredToSalesAt?: string;
  confirmedAt?: string;
  successDate?: string;
  failureDate?: string;
  uniqueTaskId?: string;
  uniqueTaskNumber?: string;
  assignedManagerId?: string;
  assignedManagerName?: string;
  createdById?: string;
  createdByName?: string;
  nextFollowUpDate?: string;
  expectedConversionDate?: string;
  convertedCustomerId?: string;
  convertedAt?: string;
  notes?: string;
  statusHistory?: LeadHistoryEntry[];
  assignmentHistory?: LeadAssignmentHistoryEntry[];
  notesList?: LeadNoteEntry[];
  callLogs?: LeadCallLogEntry[];
  customFields?: Record<string, string>;
  isArchived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmTaskDTO {
  _id: string;
  taskNumber: string;
  title: string;
  description?: string;
  taskType: CrmTaskType;
  relatedType: 'LEAD' | 'CUSTOMER' | 'GENERAL';
  leadId?: string;
  leadName?: string;
  leadNumber?: string;
  customerId?: string;
  customerName?: string;
  planId?: string;
  assignedToId: string;
  assignedToName?: string;
  assignedById?: string;
  assignedByName?: string;
  createdById?: string;
  createdByName?: string;
  priority: LeadPriority;
  startDate?: string;
  dueDate: string;
  dueTime?: string;
  status: CrmTaskStatus;
  stageAtCreation?: string;
  followUpRequired?: boolean;
  totalCalls?: number;
  outgoingCalls?: number;
  startedAt?: string;
  completedAt?: string;
  remarks?: string;
  isRecurring?: boolean;
  recurrenceRule?: string;
  history?: Array<{
    action: string;
    fromStatus?: string;
    toStatus?: string;
    note?: string;
    byName?: string;
    at: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface SalesPlanDTO {
  _id: string;
  planNumber: string;
  title: string;
  planType: 'DAILY' | 'WEEKLY';
  planDate: string;
  endDate?: string;
  salesmanId: string;
  salesmanName?: string;
  managerId?: string;
  region?: string;
  area?: string;
  territory?: string;
  plannedVisitsCount: number;
  completedVisitsCount: number;
  plannedFollowUpsCount: number;
  completedFollowUpsCount: number;
  status: 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  notes?: string;
  items?: Array<{
    kind: 'CUSTOMER_VISIT' | 'LEAD_FOLLOWUP' | 'TASK';
    leadId?: string;
    customerId?: string;
    targetName: string;
    scheduledTime?: string;
    location?: string;
    completed: boolean;
    outcome?: string;
  }>;
  createdAt: string;
}

export interface SalesVisitDTO {
  _id: string;
  salesOfficerId: string;
  salesOfficerName?: string;
  leadId?: string;
  customerId?: string;
  dealerId?: string;
  planId?: string;
  customerName: string;
  location: string;
  visitDate: string;
  purpose: string;
  outcome: string;
  status: 'PLANNED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';
  remarks?: string;
  nextFollowUpDate?: string;
  geoLocation?: { lat: number; lng: number; accuracy?: number };
  createdAt: string;
}

export interface SalesTargetDTO {
  _id: string;
  salesOfficerId: string;
  salesOfficerName?: string;
  hierarchyLevel: 'NATIONAL' | 'REGIONAL' | 'AREA' | 'TERRITORY' | 'SALESMAN';
  region?: string;
  area?: string;
  territory?: string;
  periodLabel: string;
  targetRevenue: number;
  achievedRevenue: number;
  targetNewDealers: number;
  achievedNewDealers: number;
  targetLeads: number;
  achievedLeads: number;
  targetVisits: number;
  achievedVisits: number;
  createdAt: string;
}

export interface CrmPipelineStageDTO {
  key: string;
  label: string;
  color: string;
  order: number;
  isDefault?: boolean;
  isWonStage?: boolean;
  isLostStage?: boolean;
  isActive: boolean;
}

export interface RoundRobinRuleDTO {
  _id: string;
  name: string;
  isEnabled: boolean;
  isPaused: boolean;
  autoAssignOnLeadCreate: boolean;
  onlyPresentEmployees: boolean;
  respectRegion: boolean;
  respectArea: boolean;
  respectTerritory: boolean;
  region?: string;
  area?: string;
  territory?: string;
  teamName?: string;
  eligibleUserIds: string[];
  currentCursorIndex: number;
  totalAssignedCount: number;
  preventDuplicateByPhone: boolean;
  preventDuplicateByEmail: boolean;
  pipelineStages: CrmPipelineStageDTO[];
  customLeadFields?: Array<{ key: string; label: string; required?: boolean }>;
  updatedAt: string;
}

export interface RoundRobinDistributionLogDTO {
  _id: string;
  mode: 'ROUND_ROBIN' | 'MANUAL' | 'BULK';
  leadIds: string[];
  leadCount: number;
  employeeBreakdown: Array<{ userId: string; name: string; email: string; count: number }>;
  triggeredById?: string;
  triggeredByName?: string;
  ruleName?: string;
  createdAt: string;
}

export interface SalesmanDTO {
  userId: string;
  employeeId?: string;
  employeeCode?: string;
  name: string;
  email: string;
  phone: string;
  roleCode: RoleCode;
  department?: string;
  designation?: string;
  managerId?: string;
  managerName?: string;
  teamName?: string;
  region?: string;
  area?: string;
  territory?: string;
  employmentStatus: EmploymentStatus;
  isActive: boolean;
  crmAssignmentEligible: boolean;
  assignedLeadsCount: number;
  convertedLeadsCount: number;
  pendingTasksCount: number;
  completedTasksCount: number;
  isPresentToday?: boolean;
  teamCategory?: 'TELECALLER' | 'FIELD_SALES' | 'MANAGEMENT';
}

export interface CrmDashboardMetricsDTO {
  summary: {
    totalLeads: number;
    newLeads: number;
    assignedLeads: number;
    unassignedLeads: number;
    activeLeads: number;
    convertedLeads: number;
    lostLeads: number;
    totalCustomers: number;
    activeCustomers: number;
    todaysTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    completedTasks: number;
    todaysVisits: number;
    upcomingFollowUps: number;
    salesTarget: number;
    salesAchievement: number;
  };
  leadStatusBreakdown: Array<{ stage: string; label: string; count: number; value: number }>;
  leadSourceBreakdown: Array<{ source: string; count: number }>;
  monthlyLeadStats?: Array<{
    month: string;
    label: string;
    total: number;
    confirmed: number;
    unassigned: number;
  }>;
  stateBreakdown?: Array<{ state: string; count: number; confirmed: number }>;
  telecallerTaskBreakdown?: Array<{
    userId: string;
    name: string;
    stage: string;
    pending: number;
    overdue: number;
    inProgress: number;
    completed: number;
    total: number;
  }>;
  salesmanPerformance: Array<{
    userId: string;
    name: string;
    totalLeads: number;
    convertedLeads: number;
    conversionRate: number;
    completedTasks: number;
    overdueTasks: number;
    visitsCount: number;
    targetRevenue: number;
    achievedRevenue: number;
  }>;
  regionPerformance: Array<{ region: string; leads: number; converted: number; customers: number }>;
  recentAssignments: RoundRobinDistributionLogDTO[];
  upcomingFollowUpsList: LeadDTO[];
  recentActivities: Array<{ id: string; kind: string; title: string; actor?: string; createdAt: string }>;
}

// ============================================================================
// Enterprise HRM Module DTOs
// ============================================================================

export interface EmployeeDTO {
  _id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  mobile: string;
  alternateContact?: string;
  profilePhoto?: string;
  dateOfBirth?: string;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  joiningDate: string;
  employmentStatus: EmploymentStatus;
  employmentType: EmploymentType;
  department: string;
  designation: string;
  reportingManagerId?: string;
  reportingManagerName?: string;
  teamName?: string;
  region?: string;
  area?: string;
  territory?: string;
  workLocation?: string;
  assignedRoleCode: RoleCode;
  address?: string;
  emergencyContact?: { name?: string; phone?: string; relation?: string };
  documents?: Array<{ name: string; category: string; url: string; uploadedAt: string }>;
  history?: Array<{ action: string; detail: string; byName?: string; at: string }>;
  notes?: string;
  shiftId?: string;
  shiftName?: string;
  leaveBalances?: Record<string, { total: number; used: number; available: number }>;
  isSalesman: boolean;
  crmAssignmentEligible: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface DepartmentDTO {
  _id: string;
  name: string;
  code: string;
  description?: string;
  headEmployeeId?: string;
  isActive: boolean;
}

export interface DesignationDTO {
  _id: string;
  name: string;
  code: string;
  department?: string;
  level: number;
  isActive: boolean;
}

export interface TeamDTO {
  _id: string;
  name: string;
  code: string;
  department?: string;
  teamLeadId?: string;
  teamLeadName?: string;
  region?: string;
  area?: string;
  territory?: string;
  memberCount?: number;
  isActive: boolean;
}

export interface WorkShiftDTO {
  _id: string;
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  halfDayMinutes: number;
  weeklyOffDays: number[];
  timezone: string;
  isDefault: boolean;
}

export interface AttendanceRecordDTO {
  _id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  department?: string;
  teamName?: string;
  userId: string;
  date: string;
  displayDate?: string;
  checkInTime?: string;
  checkOutTime?: string;
  inFormatted?: string;
  outFormatted?: string;
  inSource: string;
  outSource?: string;
  durationSeconds: number;
  durationFormatted: string;
  timezone: string;
  status: AttendanceStatus;
  isLate: boolean;
  isEarlyCheckout: boolean;
  notes?: string;
  sessions?: Array<{
    checkInTime: string;
    checkOutTime?: string;
    inSource: string;
    outSource?: string;
    durationSeconds: number;
  }>;
  correctionRequest?: {
    requestedIn?: string;
    requestedOut?: string;
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewedByName?: string;
    reviewedAt?: string;
    remarks?: string;
  };
  createdAt: string;
}

export interface LeaveTypeDTO {
  _id: string;
  name: string;
  code: string;
  annualQuota: number;
  isPaid: boolean;
  carryForward: boolean;
  isActive: boolean;
}

export interface LeaveRequestDTO {
  _id: string;
  leaveNumber: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  department?: string;
  userId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  dayMode: 'FULL_DAY' | 'FIRST_HALF' | 'SECOND_HALF';
  reason: string;
  documentUrl?: string;
  status: LeaveStatus;
  approverId?: string;
  approverName?: string;
  approvalRemarks?: string;
  createdAt: string;
}

export interface HolidayDTO {
  _id: string;
  name: string;
  date: string;
  holidayType: HolidayType;
  description?: string;
  applicableRegion?: string;
  applicableDepartment?: string;
  isMandatory: boolean;
  isActive: boolean;
}

export interface HrmDashboardMetricsDTO {
  summary: {
    totalEmployees: number;
    activeEmployees: number;
    inactiveEmployees: number;
    presentToday: number;
    absentToday: number;
    onLeaveToday: number;
    lateArrivalsToday: number;
    earlyCheckoutsToday: number;
    pendingLeaveRequests: number;
    pendingRegularizations: number;
    attendancePercentage: number;
  };
  attendanceTrend: Array<{
    date: string;
    label: string;
    present: number;
    absent: number;
    late: number;
    onLeave: number;
    hoursWorked: number;
  }>;
  departmentBreakdown: Array<{ department: string; count: number; presentToday: number }>;
  upcomingHolidays: HolidayDTO[];
  upcomingBirthdays: Array<{ employeeId: string; fullName: string; dateOfBirth: string; dayLabel: string }>;
  workAnniversaries: Array<{ employeeId: string; fullName: string; joiningDate: string; years: number }>;
  myTodayAttendance?: AttendanceRecordDTO | null;
  myLeaveSummary?: {
    available: number;
    taken: number;
    totalLeaves: number;
    pending: number;
    rejected: number;
    byType: Array<{ code: string; name: string; total: number; used: number; available: number }>;
  };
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
  category: 'ORDER' | 'PAYMENT' | 'FARM' | 'VETERINARY' | 'MILK' | 'CRM' | 'HRM' | 'SYSTEM';
  isRead: boolean;
  actionUrl?: string;
  createdAt: string;
}

export interface AuditLogDTO {
  _id: string;
  actorId?: string;
  actorName?: string;
  actorRole?: string;
  action: string;
  module: string;
  entityType: string;
  entityId?: string;
  entityLabel?: string;
  summary?: string;
  reversible?: boolean;
  previousState?: Record<string, unknown>;
  nextState?: Record<string, unknown>;
  reverted?: boolean;
  revertedAt?: string;
  revertedById?: string;
  revertedByName?: string;
  revertReason?: string;
  expiresAt?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogSummaryDTO {
  totalLast30Days: number;
  deletionsLast30Days: number;
  recoverableDeletions: number;
  revertedCount: number;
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
