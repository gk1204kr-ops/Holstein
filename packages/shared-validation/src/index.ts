import { z } from 'zod';
import {
  ANIMAL_CATEGORIES,
  ANIMAL_HEALTH_STATUSES,
  CASE_SEVERITIES,
  CMS_SECTION_KEYS,
  CRM_TASK_STATUSES,
  CRM_TASK_TYPES,
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  ENQUIRY_TYPES,
  HOLIDAY_TYPES,
  IMAGE_DISPLAY_MODES,
  IMAGE_FOCAL_POSITIONS,
  LEAD_MEDIUMS,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STAGES,
  LEAVE_STATUSES,
  MILK_SHIFTS,
  ORDER_STATUSES,
  POPUP_FREQUENCIES,
  ROLES,
  STOCK_MOVEMENT_TYPES,
  UNITS,
} from '@holstein/constants';

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// ============================================================================
// Authentication & Verified Email Domain Validation
// ============================================================================

export const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const BLOCKED_FAKE_OR_DISPOSABLE_DOMAINS = new Set([
  'a.com',
  'b.com',
  'c.com',
  'x.com',
  'y.com',
  'z.com',
  'aa.com',
  'ab.com',
  'abc.com',
  'xyz.com',
  'asdf.com',
  'qwerty.com',
  'test.com',
  'testing.com',
  'example.com',
  'example.org',
  'example.net',
  'demo.com',
  'sample.com',
  'fake.com',
  'dummy.com',
  'invalid.com',
  'none.com',
  'noemail.com',
  'localhost.com',
  'mailinator.com',
  'yopmail.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'trashmail.com',
  'sharklasers.com',
  'dispostable.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'getnada.com',
  'maildrop.cc',
  'tempmailo.com',
  'emailondeck.com',
  'burnermail.io',
  'mohmal.com',
  'yopmail.fr',
  'yopmail.net',
  'mintemail.com',
  'mytemp.email',
  'tempail.com',
  'spamgourmet.com',
  'mailcatch.com',
  'nada.ltd',
  'moakt.com',
  'guerrillamail.org',
  'guerrillamail.net',
  'dropmail.me',
  'test.in',
  'fake.in',
  'demo.in',
  'sample.in',
  'example.in',
  'dummy.in',
  'testmail.com',
  'fakemail.com',
  'notreal.com',
  'asdfgh.com',
  'qwertyuiop.com',
  '123.com',
  '1234.com',
  'testing123.com',
  'none.in',
  'na.com',
  // Common consumer domain typos
  'gamil.com',
  'gmial.com',
  'gmal.com',
  'gnail.com',
  'gmail.co',
  'gmail.cm',
  'gmail.om',
  'gmail.con',
  'yaho.com',
  'yahooo.com',
  'yhoo.com',
  'yahoo.co',
  'outlok.com',
  'outllok.com',
  'hotmal.com',
  'hotmial.com',
  'icloud.co',
]);

const BLOCKED_PLACEHOLDER_DOMAINS_PREFIX = /^(test|fake|dummy|sample|demo|invalid|temp|asdf|qwerty)\d*\./i;

export const EMAIL_DOMAIN_ERROR_MESSAGE =
  'Enter a valid, authentic email address from a real domain (e.g. name@gmail.com or your company domain).';

export const PHONE_VALIDATION_ERROR_MESSAGE =
  'Enter a real 10-digit Indian mobile number starting with 6–9 (fake or sequential numbers are not allowed).';

const BLOCKED_FAKE_PHONE_NUMBERS = new Set([
  '9876543210',
  '8765432109',
  '7654321098',
  '6543210987',
  '6789012345',
  '7890123456',
  '8901234567',
  '9012345678',
  '9123456789',
  '9999900000',
  '9999988888',
  '9876598765',
  '9090909090',
  '9898989898',
  '9191919191',
  '8080808080',
  '7070707070',
  '6060606060',
]);

export function normalizeIndianPhoneDigits(rawPhone: string): string {
  return String(rawPhone || '')
    .trim()
    .replace(/[\s().-]/g, '')
    .replace(/^\+?91(?=\d{10}$)/, '')
    .replace(/^0(?=\d{10}$)/, '');
}

export function isValidAuthenticPhoneNumber(rawPhone: string): boolean {
  const digits = normalizeIndianPhoneDigits(rawPhone);
  if (!/^[6-9]\d{9}$/.test(digits)) return false;
  if (BLOCKED_FAKE_PHONE_NUMBERS.has(digits)) return false;
  // Reject all identical digits or 7+ consecutive identical digits (e.g. 9999999999, 9000000000)
  if (/^(\d)\1{9}$/.test(digits)) return false;
  if (/(\d)\1{6,}/.test(digits)) return false;
  // Reject repetitive 2-digit spam patterns like 9090909090 or 9889988998
  if (new Set(digits).size < 3) return false;
  return true;
}

export const verifiedIndianPhoneSchema = z.preprocess(
  (v) => (typeof v === 'string' ? normalizeIndianPhoneDigits(v) : v),
  z
    .string()
    .regex(/^[6-9]\d{9}$/, PHONE_VALIDATION_ERROR_MESSAGE)
    .refine(isValidAuthenticPhoneNumber, { message: PHONE_VALIDATION_ERROR_MESSAGE }),
);

export function isValidVerifiedDomainEmail(rawEmail: string): boolean {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email || email.length > 254) return false;
  if (!BASIC_EMAIL_REGEX.test(email) || email.includes('..')) return false;

  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const [localPart, domain] = parts;

  if (!localPart || localPart.length > 64) return false;
  if (localPart.startsWith('.') || localPart.endsWith('.')) return false;

  // Always allow official Holstein domain
  if (domain === 'holstein.in') return true;

  if (BLOCKED_FAKE_OR_DISPOSABLE_DOMAINS.has(domain)) return false;
  if (BLOCKED_PLACEHOLDER_DOMAINS_PREFIX.test(domain)) return false;

  const labels = domain.split('.');
  if (labels.length < 2) return false;

  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,12}$/.test(tld)) return false;
  // Reject nonsensical repeated-character TLDs like .aa or .zz
  if (/^(.)\1+$/.test(tld)) return false;

  for (const label of labels) {
    if (!/^[a-z0-9-]+$/.test(label)) return false;
    if (label.startsWith('-') || label.endsWith('-')) return false;
  }

  // Registrable label (domain name before TLD, or before .co.in/.org.in/.com.au etc.)
  const secondLevel = labels[labels.length - 2];
  const isTwoPartPublicSuffix =
    labels.length >= 3 &&
    ['co', 'com', 'org', 'net', 'edu', 'gov', 'ac'].includes(secondLevel);
  const mainDomainLabel = isTwoPartPublicSuffix ? labels[labels.length - 3] : secondLevel;

  // Reject single-char domains (a@a.com, x@b.in), all-numeric domains (12345.com), or repetitive chars (aa.com, xxx.com)
  if (!mainDomainLabel || mainDomainLabel.length < 2) return false;
  if (/^\d+$/.test(mainDomainLabel)) return false;
  if (/^(.)\1+$/.test(mainDomainLabel)) return false;

  // Reject obvious dummy placeholder combinations where localPart equals domain stem (e.g. abc@abc.com)
  if (localPart === mainDomainLabel && mainDomainLabel.length <= 4) return false;

  // Require at least 2 characters in the username/local-part when combined with short domains
  if (localPart.length < 2 && mainDomainLabel.length < 4) return false;

  return true;
}

export const verifiedEmailSchema = z
  .string()
  .trim()
  .email(EMAIL_DOMAIN_ERROR_MESSAGE)
  .toLowerCase()
  .refine(isValidVerifiedDomainEmail, {
    message: EMAIL_DOMAIN_ERROR_MESSAGE,
  });

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must include letters')
  .regex(/\d/, 'Password must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

export const usernameSchema = z
  .string()
  .trim()
  .min(6, 'Username must be at least 6 characters')
  .max(40, 'Username must be under 40 characters')
  .regex(/^[a-zA-Z0-9._-]+$/, 'Username can contain letters, numbers, dots, hyphens, and underscores');

export const customerRegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(6, 'Full name / farm name must be at least 6 characters')
    .max(120, 'Full name / farm name must be under 120 characters'),
  username: usernameSchema.optional(),
  email: verifiedEmailSchema,
  phone: verifiedIndianPhoneSchema,
  password: strongPasswordSchema,
});

export const websiteCustomerRegisterSchema = customerRegisterSchema.extend({
  username: usernameSchema,
});

export const loginSchema = z.object({
  email: verifiedEmailSchema,
  password: z.string().min(1, 'Password is required'),
  portal: z.enum(['CUSTOMER', 'EMPLOYEE', 'DEALER']).optional(),
  fcmToken: z.string().trim().optional(),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required'),
});

export const forgotPasswordSchema = z.object({
  email: verifiedEmailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: strongPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: strongPasswordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10, 'Verification token is required'),
});

// ============================================================================
// Addresses & E-commerce
// ============================================================================

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  recipientName: z.string().trim().min(2).max(100),
  phone: verifiedIndianPhoneSchema,
  line1: z.string().trim().min(5, 'Address line 1 is required').max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Valid 6-digit Indian pincode required'),
  country: z.string().trim().default('India'),
  isDefault: z.boolean().default(false),
});

export const CLEAN_ID_REGEX = /^[A-Za-z0-9]+$/;

export const productSchema = z.object({
  sku: z
    .string()
    .trim()
    .max(40)
    .toUpperCase()
    .regex(CLEAN_ID_REGEX, 'Product ID can only contain letters and numbers (no hyphens, underscores, or slashes)')
    .optional()
    .or(z.literal('')),
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(200).optional(),
  categoryId: objectIdSchema,
  shortDescription: z.string().trim().max(400).optional(),
  description: z.string().trim().min(10),
  images: z.array(z.string().url()).default([]),
  packSize: z.coerce.number().positive(),
  unit: z.enum(UNITS),
  sellingPrice: z.coerce.number().nonnegative(),
  mrp: z.coerce.number().nonnegative(),
  dealerPrice: z.coerce.number().nonnegative().optional(),
  gstPercent: z.coerce.number().min(0).max(28).default(0),
  hsnCode: z.string().trim().min(4).max(12).default('23099090'),
  nutritionInfo: z
    .array(z.object({ nutrient: z.string().trim().min(1), value: z.string().trim().min(1) }))
    .default([]),
  feedingInstructions: z.array(z.string().trim().min(1)).default([]),
  animalTypes: z.array(z.string().trim().min(1)).default([]),
  benefits: z.array(z.string().trim().min(1)).default([]),
  stockQuantity: z.coerce.number().int().nonnegative().default(0),
  reorderLevel: z.coerce.number().int().nonnegative().default(20),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const categorySchema = z.object({
  code: z
    .string()
    .trim()
    .max(20)
    .toUpperCase()
    .regex(CLEAN_ID_REGEX, 'Category ID can only contain letters and numbers (no hyphens, underscores, or slashes)')
    .optional()
    .or(z.literal('')),
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  parentId: objectIdSchema.optional().nullable(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const cartItemUpdateSchema = z.object({
  productId: objectIdSchema,
  quantity: z.coerce.number().int().min(1).max(500),
});

export const applyCouponSchema = z.object({
  code: z.string().trim().min(2).max(40).toUpperCase(),
});

export const createQuotationSchema = z.object({
  addressId: objectIdSchema.optional(),
  couponCode: z.string().trim().toUpperCase().optional(),
});

export const createOrderSchema = z.object({
  addressId: objectIdSchema,
  couponCode: z.string().trim().toUpperCase().optional(),
  idempotencyKey: z.string().trim().min(8).max(120),
  orderSource: z.enum(['WEBSITE', 'ANDROID', 'ADMIN', 'DEALER']).default('WEBSITE'),
  paymentMethod: z.enum(['RAZORPAY', 'OFFLINE', 'CREDIT']).default('RAZORPAY'),
  notes: z.string().trim().max(500).optional(),
});

export const verifyRazorpayPaymentSchema = z.object({
  orderId: objectIdSchema,
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().min(4),
  razorpaySignature: z.string().min(10),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const stockAdjustmentSchema = z.object({
  productId: objectIdSchema,
  movementType: z.enum(STOCK_MOVEMENT_TYPES),
  quantityDelta: z.coerce.number().int().refine((n) => n !== 0, 'Quantity delta cannot be zero'),
  note: z.string().trim().max(300).optional(),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
});

// ============================================================================
// Dairy, Farm, Animal, Veterinary & Milk
// ============================================================================

export const farmSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .toUpperCase()
    .regex(CLEAN_ID_REGEX, 'Farm ID can only contain letters and numbers (no hyphens, underscores, or slashes)'),
  name: z.string().trim().min(2).max(140),
  ownerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Valid 10-digit mobile number required'),
  village: z.string().trim().min(2).max(100),
  district: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  capacity: z.coerce.number().int().positive().default(100),
  regionId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  isActive: z.boolean().default(true),
});

export const animalSchema = z.object({
  farmId: objectIdSchema,
  animalCode: z
    .string()
    .trim()
    .min(2)
    .max(30)
    .toUpperCase()
    .regex(CLEAN_ID_REGEX, 'Animal ID can only contain letters and numbers (no hyphens, underscores, or slashes)'),
  earTag: z.string().trim().min(2).max(40),
  rfidTag: z.string().trim().max(64).optional(),
  name: z.string().trim().min(1).max(80),
  breed: z.string().trim().min(2).max(80),
  category: z.enum(ANIMAL_CATEGORIES),
  gender: z.enum(['FEMALE', 'MALE']),
  dateOfBirth: z.coerce.date(),
  weightKg: z.coerce.number().positive().max(2000),
  heightCm: z.coerce.number().positive().max(300).optional(),
  bodyConditionScore: z.coerce.number().min(1).max(5).optional(),
  healthStatus: z.enum(ANIMAL_HEALTH_STATUSES).default('HEALTHY'),
  lactationStage: z.string().trim().max(60).optional(),
  daysInLactation: z.coerce.number().int().nonnegative().optional(),
  expectedDryDate: z.coerce.date().optional(),
  avgDailyMilkLitres: z.coerce.number().nonnegative().optional(),
  photoUrl: z.string().url().optional().or(z.literal('')),
});

export const veterinaryRecordSchema = z.object({
  animalId: objectIdSchema,
  farmId: objectIdSchema,
  caseType: z.enum(['CHECKUP', 'DISEASE', 'VACCINATION', 'TREATMENT', 'FOLLOW_UP']),
  issue: z.string().trim().min(2).max(200),
  severity: z.enum(CASE_SEVERITIES).default('MEDIUM'),
  diagnosis: z.string().trim().max(500).optional(),
  treatmentGiven: z.string().trim().max(500).optional(),
  medicineId: objectIdSchema.optional(),
  dosage: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  visitDate: z.coerce.date().default(() => new Date()),
  followUpDate: z.coerce.date().optional(),
  status: z
    .enum(['IN_REVIEW', 'UNDER_TREATMENT', 'TREATMENT_STARTED', 'ISOLATION', 'RECOVERED', 'CLOSED'])
    .default('UNDER_TREATMENT'),
});

export const milkCollectionSchema = z.object({
  farmId: objectIdSchema.optional(),
  collectionCenterName: z.string().trim().max(140).optional(),
  sourceType: z.enum(['FARM', 'CENTER']).default('FARM'),
  collectionDate: z.coerce.date().default(() => new Date()),
  shift: z.enum(MILK_SHIFTS),
  quantityLitres: z.coerce.number().positive().max(50000),
  fatPercent: z.coerce.number().min(0).max(15).optional(),
  snfPercent: z.coerce.number().min(0).max(15).optional(),
  proteinPercent: z.coerce.number().min(0).max(10).optional(),
  clientRequestId: z.string().trim().min(6).max(120).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const milkQualitySchema = z.object({
  milkCollectionId: objectIdSchema.optional(),
  farmId: objectIdSchema,
  animalId: objectIdSchema.optional(),
  fatPercent: z.coerce.number().min(0).max(15),
  snfPercent: z.coerce.number().min(0).max(15),
  proteinPercent: z.coerce.number().min(0).max(10),
  temperatureC: z.coerce.number().min(-5).max(50).optional(),
  adulterationFree: z.boolean().default(true),
  result: z.enum(['PASSED', 'RETEST_REQUIRED', 'FAILED']).default('PASSED'),
  notes: z.string().trim().max(300).optional(),
});

// ============================================================================
// CRM, Enquiries, Users & CMS
// ============================================================================

export const enquirySchema = z.object({
  type: z.enum(ENQUIRY_TYPES).default('GENERAL'),
  name: z.string().trim().min(2).max(120),
  email: verifiedEmailSchema,
  phone: verifiedIndianPhoneSchema,
  companyOrFarm: z.string().trim().max(160).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  message: z.string().trim().min(10).max(2000),
});

export const leadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  alternatePhone: z.string().trim().max(20).optional().or(z.literal('')),
  email: z.string().trim().email().optional().or(z.literal('')),
  companyName: z.string().trim().max(160).optional(),
  farmOrBusinessName: z.string().trim().max(160).optional(),
  address: z.string().trim().max(300).optional(),
  city: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  pincode: z.string().trim().max(20).optional(),
  region: z.string().trim().max(80).optional(),
  area: z.string().trim().max(80).optional(),
  territory: z.string().trim().max(80).optional(),
  source: z.enum(LEAD_SOURCES).default('MANUAL'),
  medium: z.enum(LEAD_MEDIUMS).optional(),
  integrationProvider: z.string().trim().max(80).optional(),
  externalRefId: z.string().trim().max(120).optional(),
  leadCategory: z.string().trim().max(80).optional(),
  productInterest: z.string().trim().max(160).optional(),
  businessRequirement: z.string().trim().max(1000).optional(),
  stage: z.enum(LEAD_STAGES).default('NEW'),
  priority: z.enum(LEAD_PRIORITIES).default('MEDIUM'),
  estimatedBusinessValue: z.coerce.number().nonnegative().optional(),
  estimatedMonthlyOrderValue: z.coerce.number().nonnegative().optional(),
  assignedToId: objectIdSchema.optional().or(z.literal('')),
  assignedManagerId: objectIdSchema.optional().or(z.literal('')),
  nextFollowUpDate: z.coerce.date().optional().nullable(),
  expectedConversionDate: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(2000).optional(),
  useAutoAssign: z.boolean().optional(),
});

export const crmCustomerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  companyName: z.string().trim().max(160).optional(),
  contactPerson: z.string().trim().max(120).optional(),
  phone: z.string().trim().min(7).max(20),
  alternatePhone: z.string().trim().max(20).optional().or(z.literal('')),
  email: z.string().trim().email().toLowerCase(),
  address: z.string().trim().max(300).optional(),
  state: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  pincode: z.string().trim().max(20).optional(),
  region: z.string().trim().max(80).optional(),
  area: z.string().trim().max(80).optional(),
  territory: z.string().trim().max(80).optional(),
  customerCategory: z.string().trim().max(80).optional(),
  customerType: z
    .enum(['DIRECT_FARM', 'DEALER', 'DISTRIBUTOR', 'RETAIL', 'INSTITUTIONAL', 'ECOMMERCE'])
    .default('DIRECT_FARM'),
  assignedSalesmanId: objectIdSchema.optional().or(z.literal('')),
  accountManagerId: objectIdSchema.optional().or(z.literal('')),
  customerStatus: z.enum(['ACTIVE', 'INACTIVE', 'PROSPECT', 'VIP', 'CHURNED']).default('ACTIVE'),
  nextFollowUpDate: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(2000).optional(),
});

export const crmTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  taskType: z.enum(CRM_TASK_TYPES).default('FOLLOW_UP'),
  relatedType: z.enum(['LEAD', 'CUSTOMER', 'GENERAL']).default('LEAD'),
  leadId: objectIdSchema.optional().or(z.literal('')),
  customerId: objectIdSchema.optional().or(z.literal('')),
  planId: objectIdSchema.optional().or(z.literal('')),
  assignedToId: objectIdSchema.optional(),
  priority: z.enum(LEAD_PRIORITIES).default('MEDIUM'),
  startDate: z.coerce.date().optional(),
  dueDate: z.coerce.date(),
  dueTime: z.string().trim().max(20).optional(),
  status: z.enum(CRM_TASK_STATUSES).default('PENDING'),
  followUpRequired: z.boolean().default(true),
  remarks: z.string().trim().max(1000).optional(),
  isRecurring: z.boolean().default(false),
  recurrenceRule: z.string().trim().max(80).optional(),
});

export const salesPlanSchema = z.object({
  title: z.string().trim().min(2).max(160),
  planType: z.enum(['DAILY', 'WEEKLY']).default('DAILY'),
  planDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  salesmanId: objectIdSchema.optional(),
  region: z.string().trim().max(80).optional(),
  area: z.string().trim().max(80).optional(),
  territory: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
  items: z
    .array(
      z.object({
        kind: z.enum(['CUSTOMER_VISIT', 'LEAD_FOLLOWUP', 'TASK']),
        leadId: objectIdSchema.optional(),
        customerId: objectIdSchema.optional(),
        targetName: z.string().trim().min(1).max(160),
        scheduledTime: z.string().trim().max(30).optional(),
        location: z.string().trim().max(200).optional(),
        completed: z.boolean().default(false),
        outcome: z.string().trim().max(500).optional(),
      }),
    )
    .default([]),
});

export const salesmanSchema = z.object({
  existingEmployeeId: objectIdSchema.optional(),
  existingUserId: objectIdSchema.optional(),
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  password: z.string().min(8).max(128).optional(),
  roleCode: z.enum(Object.values(ROLES) as [string, ...string[]]).default('SALESMAN'),
  managerId: objectIdSchema.optional().or(z.literal('')),
  teamName: z.string().trim().max(80).optional(),
  region: z.string().trim().max(80).optional(),
  area: z.string().trim().max(80).optional(),
  territory: z.string().trim().max(80).optional(),
  designation: z.string().trim().max(80).optional(),
  crmAssignmentEligible: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const hrmEmployeeSchema = z.object({
  existingUserId: objectIdSchema.optional(),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  mobile: z.string().trim().min(7).max(20),
  alternateContact: z.string().trim().max(20).optional().or(z.literal('')),
  password: z.string().min(8).max(128).optional(),
  dateOfBirth: z.coerce.date().optional().nullable(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
  joiningDate: z.coerce.date().default(() => new Date()),
  employmentStatus: z.enum(EMPLOYMENT_STATUSES).default('ACTIVE'),
  employmentType: z.enum(EMPLOYMENT_TYPES).default('FULL_TIME'),
  department: z.string().trim().min(2).max(80),
  designation: z.string().trim().min(2).max(80),
  reportingManagerId: objectIdSchema.optional().or(z.literal('')),
  teamName: z.string().trim().max(80).optional(),
  region: z.string().trim().max(80).optional(),
  area: z.string().trim().max(80).optional(),
  territory: z.string().trim().max(80).optional(),
  workLocation: z.string().trim().max(120).optional(),
  assignedRoleCode: z.enum(Object.values(ROLES) as [string, ...string[]]).default('EMPLOYEE'),
  address: z.string().trim().max(300).optional(),
  emergencyContact: z
    .object({
      name: z.string().trim().max(100).optional(),
      phone: z.string().trim().max(20).optional(),
      relation: z.string().trim().max(60).optional(),
    })
    .optional(),
  shiftId: objectIdSchema.optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional(),
  isSalesman: z.boolean().default(false),
  crmAssignmentEligible: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const leaveRequestSchema = z.object({
  employeeId: objectIdSchema.optional(),
  leaveTypeCode: z.string().trim().min(1).max(30).toUpperCase(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  dayMode: z.enum(['FULL_DAY', 'FIRST_HALF', 'SECOND_HALF']).default('FULL_DAY'),
  reason: z.string().trim().min(3).max(1000),
  documentUrl: z.string().url().optional().or(z.literal('')),
});

export const holidaySchema = z.object({
  name: z.string().trim().min(2).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  holidayType: z.enum(HOLIDAY_TYPES).default('COMPANY'),
  description: z.string().trim().max(500).optional(),
  applicableRegion: z.string().trim().max(80).optional(),
  applicableDepartment: z.string().trim().max(80).optional(),
  isMandatory: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: verifiedEmailSchema,
  phone: verifiedIndianPhoneSchema,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128).default('Password@123'),
  roleCode: z.enum(Object.values(ROLES) as [string, ...string[]]),
  organizationId: objectIdSchema.optional(),
  branchId: objectIdSchema.optional(),
  regionId: objectIdSchema.optional(),
  assignedFarmIds: z.array(objectIdSchema).default([]),
  isActive: z.boolean().default(true),
});

export const cmsSectionUpdateSchema = z.object({
  sectionKey: z.enum(CMS_SECTION_KEYS),
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().trim().max(500).optional(),
  body: z.string().trim().max(30000).optional(),
  ctaLabel: z.string().trim().max(80).optional(),
  ctaHref: z.string().trim().max(240).optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  images: z.array(z.string().url()).optional(),
  items: z.array(z.record(z.unknown())).optional(),
  metadata: z.record(z.unknown()).optional(),
  isPublished: z.boolean().default(true),
});

export const bannerSchema = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(300).optional(),
  description: z.string().trim().max(1000).optional(),
  imageUrl: z.string().url(),
  mobileImageUrl: z.string().url().optional().or(z.literal('')),
  imageFit: z.enum(IMAGE_DISPLAY_MODES).default('COVER'),
  imagePosition: z.enum(IMAGE_FOCAL_POSITIONS).default('center'),
  ctaText: z.string().trim().max(60).optional(),
  ctaLink: z.string().trim().max(240).optional(),
  placement: z.enum(['HERO', 'PROMO', 'MOBILE_HOME']).default('HERO'),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const promotionSchema = z.object({
  code: z.string().trim().min(2, 'Coupon code must be at least 2 characters').max(40).toUpperCase(),
  title: z.string().trim().min(2, 'Offer title is required').max(160),
  description: z.string().trim().max(2000).optional(),
  discountType: z.enum(['PERCENT', 'FLAT']),
  discountValue: z.coerce.number().positive('Discount value must be greater than 0'),
  minOrderAmount: z.coerce.number().nonnegative().default(0),
  maxDiscountAmount: z.coerce.number().nonnegative().optional().nullable(),
  validFrom: z.coerce.date(),
  validTo: z.coerce.date(),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  singleUsePerCustomer: z.boolean().default(false),
  perCustomerLimit: z.coerce.number().int().positive().optional().nullable(),
  applicableProductIds: z.array(objectIdSchema).default([]),
  applicableCategoryIds: z.array(objectIdSchema).default([]),
  isPopup: z.boolean().default(false),
  popupTitle: z.string().trim().max(200).optional(),
  popupSubtitle: z.string().trim().max(240).optional(),
  popupDescription: z.string().trim().max(2000).optional(),
  popupImageUrl: z.string().url().optional().or(z.literal('')),
  popupImageFit: z.enum(IMAGE_DISPLAY_MODES).default('CONTAIN'),
  popupImagePosition: z.enum(IMAGE_FOCAL_POSITIONS).default('center'),
  popupCtaText: z.string().trim().max(60).optional(),
  popupCtaLink: z.string().trim().max(240).optional(),
  popupFrequency: z.enum(POPUP_FREQUENCIES).default('ONCE_PER_SESSION'),
  showAfterLogin: z.boolean().default(true),
  priority: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const testimonialSchema = z.object({
  authorName: z.string().trim().min(2).max(100),
  authorRole: z.string().trim().min(2).max(120),
  location: z.string().trim().max(100).optional(),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  quote: z.string().trim().max(1000).optional().or(z.literal('')),
  videoUrl: z.string().url().optional().or(z.literal('')),
  avatarUrl: z.string().url().optional().or(z.literal('')),
  sortOrder: z.coerce.number().int().default(0),
  isFeatured: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

export const farmerSchema = z.object({
  farmerCode: z.string().trim().min(2).max(30).toUpperCase().optional(),
  name: z.string().trim().min(2, 'Farmer name is required').max(140),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Valid 10-digit mobile number required'),
  email: z.string().trim().email('Valid email required').optional().or(z.literal('')),
  village: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2, 'City is required').max(100),
  district: z.string().trim().min(2, 'District is required').max(100),
  state: z.string().trim().min(2, 'State is required').max(100),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  assignedUserIds: z.array(objectIdSchema).optional(),
});

export const collectionCenterSchema = z.object({
  code: z.string().trim().min(2).max(30).toUpperCase().optional(),
  name: z.string().trim().min(2, 'Center name is required').max(140),
  village: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2).max(100),
  district: z.string().trim().max(100).optional(),
  state: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(20).optional(),
  inchargeUserId: objectIdSchema.optional(),
  assignedUserIds: z.array(objectIdSchema).optional(),
  capacityLitres: z.coerce.number().positive().default(1000),
  isActive: z.boolean().default(true),
});

export const crmCreateOrderSchema = z.object({
  customerId: objectIdSchema,
  items: z
    .array(
      z.object({
        productId: objectIdSchema,
        quantity: z.coerce.number().int().min(1).max(1000),
      }),
    )
    .min(1, 'At least one order item is required'),
  paymentMethod: z.enum(['RAZORPAY', 'OFFLINE', 'CREDIT']).default('OFFLINE'),
  notes: z.string().trim().max(500).optional(),
});
