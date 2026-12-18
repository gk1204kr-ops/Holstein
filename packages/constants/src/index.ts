export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  BRANCH_MANAGER: 'BRANCH_MANAGER',
  REGIONAL_MANAGER: 'REGIONAL_MANAGER',
  FARM_OWNER: 'FARM_OWNER',
  FARM_MANAGER: 'FARM_MANAGER',
  VETERINARY_OFFICER: 'VETERINARY_OFFICER',
  MILK_COLLECTOR: 'MILK_COLLECTOR',
  SALES_OFFICER: 'SALES_OFFICER',
  DEALER: 'DEALER',
  CUSTOMER: 'CUSTOMER',
} as const;

export type RoleCode = (typeof ROLES)[keyof typeof ROLES];

export const EMPLOYEE_ROLES: RoleCode[] = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.BRANCH_MANAGER,
  ROLES.REGIONAL_MANAGER,
  ROLES.FARM_OWNER,
  ROLES.FARM_MANAGER,
  ROLES.VETERINARY_OFFICER,
  ROLES.MILK_COLLECTOR,
  ROLES.SALES_OFFICER,
];

export const PERMISSION_ACTIONS = {
  VIEW: 'VIEW',
  CREATE: 'CREATE',
  UPDATE: 'UPDATE',
  DELETE: 'DELETE',
  APPROVE: 'APPROVE',
  EXPORT: 'EXPORT',
  MANAGE: 'MANAGE',
} as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[keyof typeof PERMISSION_ACTIONS];

export const MODULES = {
  DASHBOARD: 'DASHBOARD',
  USERS: 'USERS',
  ROLES: 'ROLES',
  PERMISSIONS: 'PERMISSIONS',
  ORGANIZATIONS: 'ORGANIZATIONS',
  BRANCHES: 'BRANCHES',
  REGIONS: 'REGIONS',
  CUSTOMERS: 'CUSTOMERS',
  DEALERS: 'DEALERS',
  EMPLOYEES: 'EMPLOYEES',
  PRODUCTS: 'PRODUCTS',
  CATEGORIES: 'CATEGORIES',
  ORDERS: 'ORDERS',
  PAYMENTS: 'PAYMENTS',
  REFUNDS: 'REFUNDS',
  INVOICES: 'INVOICES',
  INVENTORY: 'INVENTORY',
  STOCK_MOVEMENTS: 'STOCK_MOVEMENTS',
  FARMS: 'FARMS',
  ANIMALS: 'ANIMALS',
  PEDIGREE: 'PEDIGREE',
  BREEDING: 'BREEDING',
  VETERINARY: 'VETERINARY',
  MEDICINES: 'MEDICINES',
  MILK_COLLECTION: 'MILK_COLLECTION',
  MILK_QUALITY: 'MILK_QUALITY',
  SALES_CRM: 'SALES_CRM',
  LEADS: 'LEADS',
  SALES_TARGETS: 'SALES_TARGETS',
  SALES_VISITS: 'SALES_VISITS',
  ENQUIRIES: 'ENQUIRIES',
  CMS: 'CMS',
  TESTIMONIALS: 'TESTIMONIALS',
  BANNERS: 'BANNERS',
  PROMOTIONS: 'PROMOTIONS',
  NOTIFICATIONS: 'NOTIFICATIONS',
  REPORTS: 'REPORTS',
  AUDIT_LOGS: 'AUDIT_LOGS',
  SETTINGS: 'SETTINGS',
  // Future extension placeholders
  HRMS: 'HRMS',
  ADVANCED_CRM: 'ADVANCED_CRM',
} as const;

export type ModuleCode = (typeof MODULES)[keyof typeof MODULES];

const ALL_ACTIONS: PermissionAction[] = Object.values(PERMISSION_ACTIONS);

export const DEFAULT_ROLE_PERMISSIONS: Record<RoleCode, Partial<Record<ModuleCode, PermissionAction[]>>> = {
  SUPER_ADMIN: Object.fromEntries(
    Object.values(MODULES).map((mod) => [mod, ALL_ACTIONS]),
  ) as Record<ModuleCode, PermissionAction[]>,
  ADMIN: Object.fromEntries(
    Object.values(MODULES).map((mod) => [
      mod,
      mod === MODULES.PERMISSIONS || mod === MODULES.SETTINGS
        ? [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE]
        : ALL_ACTIONS,
    ]),
  ) as Record<ModuleCode, PermissionAction[]>,
  BRANCH_MANAGER: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    USERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    BRANCHES: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE],
    CUSTOMERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE, PERMISSION_ACTIONS.EXPORT],
    DEALERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE, PERMISSION_ACTIONS.APPROVE],
    PRODUCTS: [PERMISSION_ACTIONS.VIEW],
    ORDERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE, PERMISSION_ACTIONS.APPROVE, PERMISSION_ACTIONS.EXPORT],
    PAYMENTS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    INVOICES: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    INVENTORY: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    STOCK_MOVEMENTS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    FARMS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    ANIMALS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    MILK_COLLECTION: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE, PERMISSION_ACTIONS.APPROVE],
    MILK_QUALITY: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    SALES_CRM: [PERMISSION_ACTIONS.VIEW],
    LEADS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    SALES_TARGETS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    SALES_VISITS: [PERMISSION_ACTIONS.VIEW],
    ENQUIRIES: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE],
    REPORTS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  REGIONAL_MANAGER: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    REGIONS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE],
    BRANCHES: [PERMISSION_ACTIONS.VIEW],
    CUSTOMERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    DEALERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.APPROVE, PERMISSION_ACTIONS.EXPORT],
    ORDERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.APPROVE, PERMISSION_ACTIONS.EXPORT],
    INVENTORY: [PERMISSION_ACTIONS.VIEW],
    FARMS: [PERMISSION_ACTIONS.VIEW],
    MILK_COLLECTION: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    MILK_QUALITY: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    SALES_CRM: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    LEADS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    SALES_TARGETS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE, PERMISSION_ACTIONS.APPROVE],
    SALES_VISITS: [PERMISSION_ACTIONS.VIEW],
    ENQUIRIES: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE],
    REPORTS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  FARM_OWNER: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    FARMS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE],
    ANIMALS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    PEDIGREE: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    BREEDING: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    VETERINARY: [PERMISSION_ACTIONS.VIEW],
    MILK_COLLECTION: [PERMISSION_ACTIONS.VIEW],
    MILK_QUALITY: [PERMISSION_ACTIONS.VIEW],
    PRODUCTS: [PERMISSION_ACTIONS.VIEW],
    ORDERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  FARM_MANAGER: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    FARMS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE],
    ANIMALS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    PEDIGREE: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    BREEDING: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    VETERINARY: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    MEDICINES: [PERMISSION_ACTIONS.VIEW],
    MILK_COLLECTION: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    MILK_QUALITY: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    REPORTS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.EXPORT],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  VETERINARY_OFFICER: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    FARMS: [PERMISSION_ACTIONS.VIEW],
    ANIMALS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.UPDATE],
    PEDIGREE: [PERMISSION_ACTIONS.VIEW],
    BREEDING: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    VETERINARY: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    MEDICINES: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    MILK_QUALITY: [PERMISSION_ACTIONS.VIEW],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  MILK_COLLECTOR: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    FARMS: [PERMISSION_ACTIONS.VIEW],
    MILK_COLLECTION: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    MILK_QUALITY: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  SALES_OFFICER: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    PRODUCTS: [PERMISSION_ACTIONS.VIEW],
    CUSTOMERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    DEALERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    ORDERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    SALES_CRM: [PERMISSION_ACTIONS.VIEW],
    LEADS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    SALES_TARGETS: [PERMISSION_ACTIONS.VIEW],
    SALES_VISITS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    ENQUIRIES: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE, PERMISSION_ACTIONS.UPDATE],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  DEALER: {
    DASHBOARD: [PERMISSION_ACTIONS.VIEW],
    PRODUCTS: [PERMISSION_ACTIONS.VIEW],
    ORDERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    INVOICES: [PERMISSION_ACTIONS.VIEW],
    ENQUIRIES: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
  CUSTOMER: {
    PRODUCTS: [PERMISSION_ACTIONS.VIEW],
    ORDERS: [PERMISSION_ACTIONS.VIEW, PERMISSION_ACTIONS.CREATE],
    INVOICES: [PERMISSION_ACTIONS.VIEW],
    ENQUIRIES: [PERMISSION_ACTIONS.CREATE],
    NOTIFICATIONS: [PERMISSION_ACTIONS.VIEW],
  },
};

export const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PENDING_REVIEW',
  'CONFIRMED',
  'PROCESSING',
  'READY_FOR_DISPATCH',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
  'RETURN_REQUESTED',
  'RETURNED',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = [
  'PENDING',
  'INITIATED',
  'AUTHORIZED',
  'PAID',
  'FAILED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const MILK_SHIFTS = ['MORNING', 'EVENING'] as const;
export type MilkShift = (typeof MILK_SHIFTS)[number];

export const ANIMAL_CATEGORIES = [
  'LACTATING_COW',
  'DRY_COW',
  'HEIFER',
  'CALF',
  'BULL',
  'BUFFALO',
] as const;
export type AnimalCategory = (typeof ANIMAL_CATEGORIES)[number];

export const ANIMAL_HEALTH_STATUSES = [
  'HEALTHY',
  'UNDER_TREATMENT',
  'ATTENTION_REQUIRED',
  'ISOLATION',
  'RECOVERED',
] as const;
export type AnimalHealthStatus = (typeof ANIMAL_HEALTH_STATUSES)[number];

export const CASE_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type CaseSeverity = (typeof CASE_SEVERITIES)[number];

export const STOCK_MOVEMENT_TYPES = [
  'OPENING',
  'PURCHASE',
  'RESERVE',
  'RELEASE',
  'SALE_DEDUCTION',
  'RETURN_RESTOCK',
  'ADJUSTMENT_IN',
  'ADJUSTMENT_OUT',
  'DAMAGE',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const ENQUIRY_TYPES = ['GENERAL', 'DEALERSHIP', 'PRODUCT_SUPPORT', 'BULK_ORDER'] as const;
export type EnquiryType = (typeof ENQUIRY_TYPES)[number];

export const LEAD_STAGES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'PROPOSAL_SENT',
  'NEGOTIATION',
  'WON',
  'LOST',
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const UNITS = ['KG', 'GM', 'LITRE', 'ML', 'BAG', 'PACK', 'BOTTLE', 'UNIT'] as const;
export type UnitType = (typeof UNITS)[number];

export const GST_SLABS = [0, 5, 12, 18, 28] as const;

export const CMS_SECTION_KEYS = [
  'HERO_BANNER',
  'WHY_CHOOSE_HOLSTEIN',
  'ABOUT_HOLSTEIN',
  'ANIMAL_HEALTH',
  'BREEDING_EXCELLENCE',
  'DAIRY_INTELLIGENCE',
  'NUTRITIOUS_FEED',
  'PRODUCT_GALLERY',
  'HOLSTEIN_DIFFERENCE',
  'FEATURED_PRODUCTS',
  'PRODUCT_BENEFITS',
  'PARTNER_FARMS',
  'REGISTERED_ANIMALS',
  'COMPANY_STATISTICS',
  'DEALERSHIP_ENQUIRY',
  'TESTIMONIALS',
  'CONTACT_AND_FOOTER',
  'NAVIGATION',
  'SEO_SETTINGS',
  'POLICIES',
] as const;

export type CmsSectionKey = (typeof CMS_SECTION_KEYS)[number];

export const POPUP_FREQUENCIES = [
  'ONCE_PER_SESSION',
  'ONCE_PER_DAY',
  'ALWAYS_ON_VISIT',
  'AFTER_LOGIN_ONLY',
  'DISABLED',
] as const;

export type PopupFrequency = (typeof POPUP_FREQUENCIES)[number];

export const IMAGE_DISPLAY_MODES = ['COVER', 'CONTAIN'] as const;
export type ImageDisplayMode = (typeof IMAGE_DISPLAY_MODES)[number];

export const IMAGE_FOCAL_POSITIONS = ['center', 'top', 'bottom', 'left', 'right'] as const;
export type ImageFocalPosition = (typeof IMAGE_FOCAL_POSITIONS)[number];

export interface ImageUploadGuideSpec {
  label: string;
  layoutType: string;
  recommendedDimensions: string;
  aspectRatio: string;
  expectedRatio: number;
  formats: string;
  maxFileSize: string;
  maxBytes: number;
  defaultFit: ImageDisplayMode;
  croppingNote: string;
  guidance: string;
}

export const CMS_IMAGE_GUIDES: Record<string, ImageUploadGuideSpec> = {
  HERO_BANNER: {
    label: 'Homepage Hero Banner',
    layoutType: 'Full-width landscape banner',
    recommendedDimensions: '1920 × 700 px',
    aspectRatio: '2.74:1',
    expectedRatio: 1920 / 700,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'CONTAIN',
    croppingNote: 'No cropping in Contain mode (default); full banner artwork remains visible.',
    guidance:
      'Wide homepage banner. Keep important text, logos, faces, products, and key visual elements away from the extreme edges.',
  },
  HOLSTEIN_DIFFERENCE: {
    label: 'Holstein Difference Banner',
    layoutType: 'Side-by-side landscape graphic',
    recommendedDimensions: '1200 × 800 px',
    aspectRatio: '3:2',
    expectedRatio: 1.5,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'CONTAIN',
    croppingNote: 'No cropping in Contain mode so embedded breed labels stay readable.',
    guidance:
      'Desktop displays beside the Difference cards; tablet and mobile render full-width. Use Contain when displaying infographic labels.',
  },
  SECTION_WIDE_BANNER: {
    label: 'Section Wide Banner',
    layoutType: 'Full-width section/subpage header',
    recommendedDimensions: '1920 × 600 px',
    aspectRatio: '3.2:1',
    expectedRatio: 1920 / 600,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'CONTAIN',
    croppingNote: 'Contain preserves the full image across desktop and mobile without slicing top/bottom edges.',
    guidance:
      'Spans full width across subpage headers and section headers. Frame important subjects inside the central 80% safe zone.',
  },
  PRODUCT_CARD: {
    label: 'Product Card Image',
    layoutType: 'Square e-commerce product card',
    recommendedDimensions: '800 × 800 px',
    aspectRatio: '1:1',
    expectedRatio: 1,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'CONTAIN',
    croppingNote: 'Contain prevents slicing off feed bag corners or packaging labels.',
    guidance:
      'Square 1:1 canvas ensures feed bags align evenly across desktop, tablet, and mobile product grids.',
  },
  PRODUCT_GALLERY: {
    label: 'Product Gallery Image',
    layoutType: 'Landscape gallery card',
    recommendedDimensions: '1200 × 900 px',
    aspectRatio: '4:3',
    expectedRatio: 4 / 3,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'CONTAIN',
    croppingNote: 'Minimal or no cropping in Contain mode.',
    guidance:
      'Displayed in responsive multi-column showcase grids. Keep product packaging centered.',
  },
  NUTRITIOUS_FEED: {
    label: 'Nutritious Feed Carousel',
    layoutType: 'Landscape carousel card',
    recommendedDimensions: '1000 × 750 px',
    aspectRatio: '4:3',
    expectedRatio: 4 / 3,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'COVER',
    croppingNote: 'Minor edge cropping may occur in Cover mode on narrower mobile screens.',
    guidance:
      'Scrolls horizontally on mobile and tablet. Center cattle and ration imagery for clean framing.',
  },
  TESTIMONIAL_THUMBNAIL: {
    label: 'Testimonial Video Thumbnail',
    layoutType: 'Widescreen 16:9 video card thumbnail',
    recommendedDimensions: '1280 × 720 px',
    aspectRatio: '16:9',
    expectedRatio: 16 / 9,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '3 MB',
    maxBytes: 3 * 1024 * 1024,
    defaultFit: 'COVER',
    croppingNote: 'Minor cropping may occur in Cover mode; keep speakers centered.',
    guidance:
      'Video thumbnail matching the 16:9 player and thumbnail strip across desktop, tablet, and mobile.',
  },
  PARTNER_FARM: {
    label: 'Partner Farm Image',
    layoutType: 'Landscape card image',
    recommendedDimensions: '1000 × 750 px',
    aspectRatio: '4:3',
    expectedRatio: 4 / 3,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'COVER',
    croppingNote: 'Minor side cropping may occur on narrower viewports.',
    guidance:
      'Displayed inside uniform 4:3 cards across partner farm & cattle highlights.',
  },
  POPUP_BANNER: {
    label: 'Promotional Popup Banner',
    layoutType: 'Portrait / modal promotional banner',
    recommendedDimensions: '1000 × 1200 px',
    aspectRatio: '5:6',
    expectedRatio: 5 / 6,
    formats: 'JPG, PNG, WebP',
    maxFileSize: '5 MB',
    maxBytes: 5 * 1024 * 1024,
    defaultFit: 'CONTAIN',
    croppingNote: 'Contain preserves offer text & discount badges inside the popup modal.',
    guidance:
      'Shown in the interactive offer popup header on mobile & desktop. Keep offer typography centered.',
  },
};

export const COMPANY_DEFAULTS = {
  NAME: 'Holstein Nutrition Private Limited',
  SHORT_NAME: 'Holstein',
  APP_NAME: 'Holstein',
  ANDROID_PACKAGE: 'com.holsteinnutrition.app',
  CURRENCY: 'INR',
  CURRENCY_SYMBOL: '₹',
  COUNTRY: 'India',
  SUPPORT_EMAIL: 'support@holstein.in',
  TOLL_FREE: '1800-296-5555',
  HEAD_OFFICE: '1803, 18th Floor, Omaxe India Trade Tower, New Chandigarh (Mohali), Punjab, India',
} as const;
