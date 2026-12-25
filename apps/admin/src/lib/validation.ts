import type { CMS_SECTION_KEYS } from '@holstein/constants';
import {
  isValidAuthenticPhoneNumber,
  isValidVerifiedDomainEmail,
} from '@holstein/shared-validation';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;
export const PINCODE_REGEX = /^\d{6}$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const HSN_CODE_REGEX = /^[0-9A-Za-z]{4,12}$/;
export const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,40}$/;

export function stripHtml(html: string | undefined | null): string {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeIndianPhone(input: string): string {
  return input
    .replace(/[\s()-]/g, '')
    .replace(/^\+?91(?=\d{10}$)/, '')
    .replace(/^0(?=\d{10}$)/, '');
}

export function isValidEmail(input: string): boolean {
  return isValidVerifiedDomainEmail(input);
}

export function isValidIndianPhone(input: string): boolean {
  return isValidAuthenticPhoneNumber(input);
}

export function isValidHttpUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidUrlOrPath(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return trimmed.length >= 1 && !/\s/.test(trimmed);
  return isValidHttpUrl(trimmed);
}

export function assertOrThrow(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

// ============================================================================
// Products, Categories & Inventory
// ============================================================================

export const CLEAN_ID_PATTERN = /^[A-Za-z0-9]+$/;

export function validateProductForm(form: {
  sku: string;
  name: string;
  categoryId: string;
  description: string;
  imageUrl: string;
  packSize: number;
  unit: string;
  sellingPrice: number;
  mrp: number;
  gstPercent: number;
  hsnCode: string;
  stockQuantity: number;
}) {
  if (form.sku.trim()) {
    assertOrThrow(
      form.sku.trim().length >= 2 && CLEAN_ID_PATTERN.test(form.sku.trim()),
      'Product ID must start with letters and numbers only (no hyphens, underscores, or slashes, e.g. P018).',
    );
  }
  assertOrThrow(form.name.trim().length >= 2, 'Product Name is required (minimum 2 characters).');
  assertOrThrow(Boolean(form.categoryId?.trim()), 'Please select a Product Category.');
  assertOrThrow(Number(form.packSize) > 0, 'Pack Size must be greater than 0.');
  assertOrThrow(Boolean(form.unit?.trim()), 'Unit of measurement is required.');
  assertOrThrow(Number(form.sellingPrice) > 0, 'Selling Price must be greater than ₹0.');
  assertOrThrow(Number(form.mrp) >= Number(form.sellingPrice), 'MRP must be greater than or equal to Selling Price.');
  assertOrThrow(
    Number(form.gstPercent) >= 0 && Number(form.gstPercent) <= 28,
    'GST % must be between 0 and 28.',
  );
  assertOrThrow(
    HSN_CODE_REGEX.test(form.hsnCode.trim()),
    'HSN Code is required (4 to 12 alphanumeric characters).',
  );
  assertOrThrow(
    Number.isInteger(Number(form.stockQuantity)) && Number(form.stockQuantity) >= 0,
    'Stock Quantity must be a non-negative whole number.',
  );
  assertOrThrow(
    isValidHttpUrl(form.imageUrl),
    'Product Card Image URL is required (upload an image or enter a valid http/https URL).',
  );
  assertOrThrow(
    stripHtml(form.description).length >= 10,
    'Product Description is required (minimum 10 characters).',
  );
}

export function validateCategoryForm(catForm: {
  name: string;
  description: string;
  sortOrder: number;
}) {
  assertOrThrow(catForm.name.trim().length >= 2, 'Category Name is required (minimum 2 characters).');
  assertOrThrow(
    catForm.description.trim().length >= 5,
    'Category Description is required (minimum 5 characters).',
  );
  assertOrThrow(
    Number.isFinite(Number(catForm.sortOrder)) && Number(catForm.sortOrder) >= 0,
    'Sort Order must be 0 or greater.',
  );
}

export function validateStockAdjustment(deltaStr: string, currentStock: number): number {
  const delta = Number(deltaStr);
  assertOrThrow(
    Number.isInteger(delta) && delta !== 0,
    'Stock adjustment delta must be a non-zero whole number (e.g. 25 or -10).',
  );
  assertOrThrow(
    currentStock + delta >= 0,
    `Insufficient stock: adjustment would leave negative stock (${currentStock + delta}).`,
  );
  return delta;
}

// ============================================================================
// Offers & Popups
// ============================================================================

export function validateOfferForm(form: {
  code: string;
  title: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: string;
  validFrom: string;
  validTo: string;
  usageLimit: string;
  perCustomerLimit: string;
  singleUsePerCustomer: boolean;
  isPopup: boolean;
  popupTitle: string;
  popupDescription: string;
  popupImageUrl: string;
  popupCtaText: string;
  popupCtaLink: string;
}) {
  const cleanCode = form.code.trim().toUpperCase();
  assertOrThrow(
    COUPON_CODE_REGEX.test(cleanCode),
    'Coupon Code is required (3-40 uppercase letters, numbers, hyphens or underscores, no spaces).',
  );
  assertOrThrow(form.title.trim().length >= 3, 'Offer Headline is required (minimum 3 characters).');
  assertOrThrow(
    form.description.trim().length >= 5,
    'Offer Description is required (minimum 5 characters).',
  );
  assertOrThrow(Number(form.discountValue) > 0, 'Discount Value must be greater than 0.');
  if (form.discountType === 'PERCENT') {
    assertOrThrow(Number(form.discountValue) <= 100, 'Percentage discount cannot exceed 100%.');
  }
  assertOrThrow(Number(form.minOrderAmount) >= 0, 'Minimum Order Value cannot be negative.');
  if (form.maxDiscountAmount.trim()) {
    assertOrThrow(Number(form.maxDiscountAmount) > 0, 'Max Discount Cap must be greater than 0.');
  }
  if (form.usageLimit.trim()) {
    assertOrThrow(
      Number.isInteger(Number(form.usageLimit)) && Number(form.usageLimit) >= 1,
      'Global Usage Limit must be at least 1.',
    );
  }
  if (!form.singleUsePerCustomer && form.perCustomerLimit.trim()) {
    assertOrThrow(
      Number.isInteger(Number(form.perCustomerLimit)) && Number(form.perCustomerLimit) >= 1,
      'Per-Customer Usage Limit must be at least 1.',
    );
  }
  assertOrThrow(ISO_DATE_REGEX.test(form.validFrom), 'Valid From date is required.');
  assertOrThrow(ISO_DATE_REGEX.test(form.validTo), 'Valid Until date is required.');
  assertOrThrow(
    new Date(form.validTo) >= new Date(form.validFrom),
    'Valid Until date must be on or after Valid From date.',
  );

  if (form.isPopup) {
    assertOrThrow(
      (form.popupTitle.trim() || form.title.trim()).length >= 3,
      'Popup Heading is required (minimum 3 characters).',
    );
    assertOrThrow(
      (form.popupDescription.trim() || form.description.trim()).length >= 5,
      'Popup Description is required when promotional popup is enabled.',
    );
    assertOrThrow(
      isValidHttpUrl(form.popupImageUrl),
      'Popup Banner Image is required when promotional popup is enabled.',
    );
    assertOrThrow(form.popupCtaText.trim().length >= 2, 'Popup CTA Button Text is required.');
    assertOrThrow(
      isValidUrlOrPath(form.popupCtaLink),
      'Popup CTA Destination Link must start with / or http(s)://.',
    );
  }
}

// ============================================================================
// Website CMS (Page Sections & Testimonials)
// ============================================================================

type SectionKey = (typeof CMS_SECTION_KEYS)[number];

const EDITORIAL_BODY_SECTIONS = new Set<SectionKey>([
  'ABOUT_HOLSTEIN',
  'WHY_CHOOSE_HOLSTEIN',
  'BREEDING_EXCELLENCE',
  'ANIMAL_HEALTH',
  'DAIRY_INTELLIGENCE',
  'DEALERSHIP_ENQUIRY',
  'POLICIES',
]);

const CTA_REQUIRED_SECTIONS = new Set<SectionKey>([
  'HERO_BANNER',
  'ABOUT_HOLSTEIN',
  'FEATURED_PRODUCTS',
  'DEALERSHIP_ENQUIRY',
]);

const IMAGE_REQUIRED_SECTIONS = new Set<SectionKey>([
  'ABOUT_HOLSTEIN',
  'HOLSTEIN_DIFFERENCE',
  'PRODUCT_GALLERY',
  'BREEDING_EXCELLENCE',
  'ANIMAL_HEALTH',
  'DAIRY_INTELLIGENCE',
]);

export interface CmsCardRuleSpec {
  titleRequired: boolean;
  subtitleRequired: boolean;
  hrefRequired: boolean;
  imageRequired: boolean;
  descRequired: boolean;
}

export interface CmsCardFieldErrors {
  title?: string;
  subtitle?: string;
  href?: string;
  imageUrl?: string;
  desc?: string;
}

export function getCmsCardRuleSpec(sectionKey: SectionKey): CmsCardRuleSpec {
  switch (sectionKey) {
    case 'HERO_BANNER':
    case 'WHY_CHOOSE_HOLSTEIN':
      return {
        titleRequired: true,
        subtitleRequired: false,
        hrefRequired: true,
        imageRequired: true,
        descRequired: true,
      };
    case 'NUTRITIOUS_FEED':
      return {
        titleRequired: true,
        subtitleRequired: true,
        hrefRequired: true,
        imageRequired: true,
        descRequired: true,
      };
    case 'HOLSTEIN_DIFFERENCE':
    case 'PRODUCT_BENEFITS':
      return {
        titleRequired: true,
        subtitleRequired: false,
        hrefRequired: false,
        imageRequired: false,
        descRequired: true,
      };
    case 'COMPANY_STATISTICS':
      return {
        titleRequired: true,
        subtitleRequired: true,
        hrefRequired: false,
        imageRequired: false,
        descRequired: true,
      };
    case 'PARTNER_FARMS':
    case 'REGISTERED_ANIMALS':
    case 'PRODUCT_GALLERY':
      return {
        titleRequired: true,
        subtitleRequired: true,
        hrefRequired: false,
        imageRequired: true,
        descRequired: true,
      };
    default:
      return {
        titleRequired: true,
        subtitleRequired: false,
        hrefRequired: false,
        imageRequired: false,
        descRequired: true,
      };
  }
}

export function getCmsCardFieldErrors(
  sectionKey: SectionKey,
  item: {
    title?: string;
    subtitle?: string;
    value?: string;
    href?: string;
    imageUrl?: string;
    desc?: string;
  },
): CmsCardFieldErrors {
  const rules = getCmsCardRuleSpec(sectionKey);
  const errors: CmsCardFieldErrors = {};

  if (rules.titleRequired && (item.title || '').trim().length < 2) {
    errors.title =
      sectionKey === 'COMPANY_STATISTICS'
        ? 'Stat label is required (min 2 chars).'
        : 'Card title is required (min 2 chars).';
  }

  const subVal = (item.subtitle || item.value || '').trim();
  if (rules.subtitleRequired) {
    if (sectionKey === 'COMPANY_STATISTICS' && subVal.length < 1) {
      errors.subtitle = 'Stat value is required (e.g. 200+).';
    } else if (sectionKey !== 'COMPANY_STATISTICS' && subVal.length < 2) {
      errors.subtitle = 'Subtitle / value is required (min 2 chars).';
    }
  } else if (subVal && subVal.length < 2) {
    errors.subtitle = 'Must be at least 2 characters.';
  }

  const hrefVal = (item.href || '').trim();
  if (rules.hrefRequired) {
    if (!hrefVal) {
      errors.href = 'Destination link is required (e.g. /products).';
    } else if (!isValidUrlOrPath(hrefVal)) {
      errors.href = 'Link must start with / or http(s)://.';
    }
  } else if (hrefVal && !isValidUrlOrPath(hrefVal)) {
    errors.href = 'Link must start with / or http(s)://.';
  }

  const imgVal = (item.imageUrl || '').trim();
  if (rules.imageRequired) {
    if (!imgVal) {
      errors.imageUrl = 'Card image is required (upload or paste URL).';
    } else if (!isValidHttpUrl(imgVal)) {
      errors.imageUrl = 'Image must be a valid http(s) URL.';
    }
  } else if (imgVal && !isValidHttpUrl(imgVal)) {
    errors.imageUrl = 'Image must be a valid http(s) URL.';
  }

  if (rules.descRequired && (item.desc || '').trim().length < 8) {
    errors.desc = 'Card description is required (min 8 chars).';
  }

  return errors;
}

export function validateCmsSectionForm(params: {
  selectedKey: SectionKey;
  title: string;
  subtitle: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  images: string[];
  heroBannerUrl: string;
  missionImageUrl: string;
  visionImageUrl: string;
  futureImageUrl: string;
  badge: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  heroBanners: Array<{
    title: string;
    subtitle: string;
    description: string;
    imageUrl: string;
    mobileImageUrl: string;
    ctaText: string;
    ctaLink: string;
    isActive: boolean;
  }>;
  items: Array<{
    title: string;
    subtitle?: string;
    desc?: string;
    value?: string;
    imageUrl?: string;
    href?: string;
    isEnabled?: boolean;
  }>;
}) {
  const { selectedKey } = params;

  assertOrThrow(
    params.title.trim().length >= 2,
    'Main Section Heading is mandatory (minimum 2 characters).',
  );
  if (params.subtitle.trim()) {
    assertOrThrow(
      params.subtitle.trim().length >= 2,
      'Section Eyebrow Label / Subtitle must be at least 2 characters when provided.',
    );
  }
  if (selectedKey === 'SEO_SETTINGS') {
    assertOrThrow(
      params.subtitle.trim().length >= 10 || stripHtml(params.body).length >= 10,
      'SEO Meta Description / Body Copy is mandatory (minimum 10 characters).',
    );
  }

  // CTA validation
  if (CTA_REQUIRED_SECTIONS.has(selectedKey)) {
    assertOrThrow(params.ctaLabel.trim().length >= 2, 'CTA Button Text is mandatory for this section.');
    assertOrThrow(
      isValidUrlOrPath(params.ctaHref),
      'CTA Destination Link is mandatory (use /path or https://...).',
    );
  } else {
    if (params.ctaLabel.trim() || params.ctaHref.trim()) {
      assertOrThrow(
        params.ctaLabel.trim().length >= 2 && isValidUrlOrPath(params.ctaHref),
        'Both CTA Button Text and valid CTA Destination Link (/path or https://...) must be filled together.',
      );
    }
  }

  // Editorial rich text body validation
  if (EDITORIAL_BODY_SECTIONS.has(selectedKey)) {
    assertOrThrow(
      stripHtml(params.body).length >= 15,
      'Rich Text Body Copy is mandatory for this section (minimum 15 characters).',
    );
  }

  // Hero Banner slides validation
  if (selectedKey === 'HERO_BANNER') {
    assertOrThrow(params.badge.trim().length >= 2, 'Hero Eyebrow Badge is mandatory.');
    assertOrThrow(params.secondaryCtaLabel.trim().length >= 2, 'Secondary CTA Text is mandatory.');
    assertOrThrow(
      isValidUrlOrPath(params.secondaryCtaHref),
      'Secondary CTA Link must be a valid route (/path) or http(s) URL.',
    );

    const activeCount = params.heroBanners.filter((b) => b.isActive).length;
    assertOrThrow(activeCount >= 1, 'At least 1 Hero Banner slide must remain Active.');

    params.heroBanners.forEach((slide, idx) => {
      const n = idx + 1;
      assertOrThrow(
        slide.title.trim().length >= 2,
        `Hero Banner #${n}: Banner Heading is mandatory (minimum 2 characters).`,
      );
      assertOrThrow(
        isValidHttpUrl(slide.imageUrl),
        `Hero Banner #${n}: Desktop Banner Image is mandatory (upload or enter valid URL).`,
      );
      if (slide.isActive) {
        assertOrThrow(
          slide.subtitle.trim().length >= 2,
          `Hero Banner #${n}: Subtitle / Eyebrow Tag is mandatory for active banners.`,
        );
        assertOrThrow(
          slide.description.trim().length >= 10,
          `Hero Banner #${n}: Supporting Description is mandatory (minimum 10 characters).`,
        );
        assertOrThrow(
          slide.ctaText.trim().length >= 2,
          `Hero Banner #${n}: CTA Button Text is mandatory.`,
        );
        assertOrThrow(
          isValidUrlOrPath(slide.ctaLink),
          `Hero Banner #${n}: CTA Destination URL is mandatory (/path or https://...).`,
        );
      }
      if (slide.mobileImageUrl.trim()) {
        assertOrThrow(
          isValidHttpUrl(slide.mobileImageUrl),
          `Hero Banner #${n}: Mobile Banner Image URL must be a valid http(s) URL.`,
        );
      }
    });
  } else {
    if (IMAGE_REQUIRED_SECTIONS.has(selectedKey)) {
      const hasPrimary = isValidHttpUrl(params.imageUrl) || params.images.some(isValidHttpUrl);
      assertOrThrow(hasPrimary, 'Primary Section Image is mandatory for this section.');
    } else if (params.imageUrl.trim()) {
      assertOrThrow(
        isValidHttpUrl(params.imageUrl),
        'Primary Image URL must be a valid http(s) URL.',
      );
    }

    if (params.heroBannerUrl.trim()) {
      assertOrThrow(
        isValidHttpUrl(params.heroBannerUrl),
        'Subpage Top Header Banner URL must be a valid http(s) URL.',
      );
    }
  }

  if (selectedKey === 'ABOUT_HOLSTEIN') {
    assertOrThrow(isValidHttpUrl(params.missionImageUrl), 'Mission Card Image URL is mandatory.');
    assertOrThrow(isValidHttpUrl(params.visionImageUrl), 'Vision Card Image URL is mandatory.');
    assertOrThrow(isValidHttpUrl(params.futureImageUrl), 'Future of Dairy Image URL is mandatory.');
  }

  // Every gallery image URL must be valid
  params.images.forEach((url, idx) => {
    if (url.trim()) {
      assertOrThrow(isValidHttpUrl(url), `Gallery Image #${idx + 1} must be a valid http(s) URL.`);
    }
  });

  // Validate every added/existing dynamic Card item in the section using per-section rules
  params.items.forEach((item, idx) => {
    const n = idx + 1;
    const cardErrors = getCmsCardFieldErrors(selectedKey, item);
    const firstMsg =
      cardErrors.title ||
      cardErrors.subtitle ||
      cardErrors.href ||
      cardErrors.imageUrl ||
      cardErrors.desc;
    assertOrThrow(!firstMsg, `Card #${n}: ${firstMsg}`);
  });
}

export function validateTestimonialForm(form: {
  authorName: string;
  authorRole: string;
  location: string;
  rating: number;
  quote: string;
  videoUrl: string;
  avatarUrl: string;
  sortOrder: number;
}) {
  assertOrThrow(
    form.authorName.trim().length >= 2,
    'Video Title / Speaker Name is required (minimum 2 characters).',
  );
  assertOrThrow(form.authorRole.trim().length >= 2, 'Role is required (minimum 2 characters).');
  assertOrThrow(form.location.trim().length >= 2, 'Location is required (minimum 2 characters).');
  assertOrThrow(
    Number.isFinite(Number(form.rating)) && Number(form.rating) >= 1 && Number(form.rating) <= 5,
    'Rating must be between 1 and 5.',
  );
  assertOrThrow(
    isValidHttpUrl(form.videoUrl),
    'Valid YouTube or MP4 Video URL is required.',
  );
  assertOrThrow(
    isValidHttpUrl(form.avatarUrl),
    'Video Thumbnail Image is required (upload image or enter valid URL).',
  );
  assertOrThrow(
    form.quote.trim().length >= 10,
    'Video Description / Quote is required (minimum 10 characters).',
  );
}

// ============================================================================
// Dairy Operations (Farms, Animals, Veterinary, Milk Collection & Quality)
// ============================================================================

export function validateFarmForm(form: {
  code: string;
  name: string;
  ownerName: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  capacity: number;
}) {
  assertOrThrow(
    form.code.trim().length >= 2 && CLEAN_ID_PATTERN.test(form.code.trim()),
    'Farm ID must contain letters and numbers only (no hyphens, underscores, or slashes, e.g. F003).',
  );
  assertOrThrow(form.name.trim().length >= 2, 'Farm Name is required (minimum 2 characters).');
  assertOrThrow(form.ownerName.trim().length >= 2, 'Owner Name is required.');
  assertOrThrow(isValidIndianPhone(form.phone), 'Valid 10-digit Indian mobile number is required.');
  assertOrThrow(form.village.trim().length >= 2, 'Village is required.');
  assertOrThrow(form.district.trim().length >= 2, 'District is required.');
  assertOrThrow(form.state.trim().length >= 2, 'State is required.');
  assertOrThrow(
    Number.isInteger(Number(form.capacity)) && Number(form.capacity) >= 1,
    'Herd Capacity must be at least 1.',
  );
}

export function validateAnimalForm(form: {
  farmId: string;
  animalCode: string;
  earTag: string;
  name: string;
  breed: string;
  category: string;
  gender: string;
  dateOfBirth: string;
  weightKg: number;
}) {
  assertOrThrow(Boolean(form.farmId?.trim()), 'Please select a Farm.');
  assertOrThrow(
    form.animalCode.trim().length >= 2 && CLEAN_ID_PATTERN.test(form.animalCode.trim()),
    'Animal ID must contain letters and numbers only (no hyphens, underscores, or slashes, e.g. A008).',
  );
  assertOrThrow(form.earTag.trim().length >= 2, 'Ear Tag is required (minimum 2 characters).');
  assertOrThrow(form.name.trim().length >= 1, 'Animal Name is required.');
  assertOrThrow(form.breed.trim().length >= 2, 'Breed is required.');
  assertOrThrow(ISO_DATE_REGEX.test(form.dateOfBirth), 'Date of Birth is required.');
  assertOrThrow(
    new Date(form.dateOfBirth) <= new Date(),
    'Date of Birth cannot be in the future.',
  );
  assertOrThrow(
    Number(form.weightKg) > 0 && Number(form.weightKg) <= 2000,
    'Weight must be between 1 and 2000 kg.',
  );
}

export function validateVeterinaryForm(form: {
  animalId: string;
  farmId: string;
  issue: string;
  treatmentGiven: string;
}) {
  assertOrThrow(Boolean(form.animalId?.trim()), 'Please select an Animal.');
  assertOrThrow(Boolean(form.farmId?.trim()), 'Please select a Farm.');
  assertOrThrow(form.issue.trim().length >= 3, 'Health Issue is required (minimum 3 characters).');
  assertOrThrow(
    form.treatmentGiven.trim().length >= 3,
    'Treatment Given is required (minimum 3 characters).',
  );
}

export function validateMilkCollectionForm(form: {
  farmId: string;
  quantityLitres: string;
  fatPercent: string;
  snfPercent: string;
}) {
  assertOrThrow(Boolean(form.farmId?.trim()), 'Please select a Farm / Collection Center.');
  const qty = Number(form.quantityLitres);
  assertOrThrow(
    Number.isFinite(qty) && qty > 0 && qty <= 50000,
    'Quantity (Litres) is required and must be between 0.1 and 50,000 L.',
  );
  const fat = Number(form.fatPercent);
  assertOrThrow(Number.isFinite(fat) && fat >= 0 && fat <= 15, 'FAT % must be between 0 and 15.');
  const snf = Number(form.snfPercent);
  assertOrThrow(Number.isFinite(snf) && snf >= 0 && snf <= 15, 'SNF % must be between 0 and 15.');
}

export function validateMilkQualityForm(form: {
  farmId: string;
  fatPercent: string;
  snfPercent: string;
  proteinPercent: string;
}) {
  assertOrThrow(Boolean(form.farmId?.trim()), 'Please select a Farm.');
  const fat = Number(form.fatPercent);
  const snf = Number(form.snfPercent);
  const pro = Number(form.proteinPercent);
  assertOrThrow(Number.isFinite(fat) && fat > 0 && fat <= 15, 'FAT % is required (0.1 - 15%).');
  assertOrThrow(Number.isFinite(snf) && snf > 0 && snf <= 15, 'SNF % is required (0.1 - 15%).');
  assertOrThrow(
    Number.isFinite(pro) && pro > 0 && pro <= 10,
    'Protein % is required (0.1 - 10%).',
  );
}

// ============================================================================
// CRM & HRM Modules
// ============================================================================

export function validateLeadForm(form: {
  name: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  pincode?: string;
  city: string;
  state: string;
  region: string;
  estimatedBusinessValue?: string;
}) {
  assertOrThrow(form.name.trim().length >= 2, 'Lead Name is required (minimum 2 characters).');
  assertOrThrow(isValidIndianPhone(form.phone), 'Valid 10-digit Indian mobile number is required.');
  if (form.alternatePhone?.trim()) {
    assertOrThrow(
      isValidIndianPhone(form.alternatePhone),
      'Alternate Phone must be a valid 10-digit Indian mobile number.',
    );
  }
  if (form.email?.trim()) {
    assertOrThrow(isValidEmail(form.email), 'Enter a valid email address.');
  }
  assertOrThrow(form.city.trim().length >= 2, 'City is required.');
  assertOrThrow(form.state.trim().length >= 2, 'State is required.');
  assertOrThrow(form.region.trim().length >= 2, 'Region is required.');
  if (form.pincode?.trim()) {
    assertOrThrow(PINCODE_REGEX.test(form.pincode.trim()), 'Pincode must be a 6-digit number.');
  }
  if (form.estimatedBusinessValue?.trim()) {
    assertOrThrow(
      Number(form.estimatedBusinessValue) >= 0,
      'Estimated Business Value cannot be negative.',
    );
  }
}

export function validateCustomerForm(form: {
  name: string;
  phone: string;
  email: string;
  region: string;
  city: string;
}) {
  assertOrThrow(form.name.trim().length >= 2, 'Customer Name is required (minimum 2 characters).');
  assertOrThrow(isValidIndianPhone(form.phone), 'Valid 10-digit Indian mobile number is required.');
  assertOrThrow(isValidEmail(form.email), 'Valid Customer Email address is required.');
  assertOrThrow(form.region.trim().length >= 2, 'Region is required.');
  assertOrThrow(form.city.trim().length >= 2, 'Territory / City is required.');
}

export function validateCrmTaskForm(form: { title: string; dueDate: string }) {
  assertOrThrow(form.title.trim().length >= 2, 'Task Title is required (minimum 2 characters).');
  assertOrThrow(ISO_DATE_REGEX.test(form.dueDate), 'Task Due Date is required.');
}

export function validateSalesPlanForm(form: {
  title: string;
  planDate: string;
  targetName: string;
  location: string;
}) {
  assertOrThrow(form.title.trim().length >= 2, 'Sales Plan Title is required (minimum 2 characters).');
  assertOrThrow(ISO_DATE_REGEX.test(form.planDate), 'Plan Date is required.');
  assertOrThrow(form.targetName.trim().length >= 2, 'First Planned Stop / Farm is required.');
  assertOrThrow(form.location.trim().length >= 2, 'Territory / Village is required.');
}

export function validateSalesVisitForm(form: {
  customerName: string;
  location: string;
  purpose: string;
  outcome: string;
}) {
  assertOrThrow(form.customerName.trim().length >= 2, 'Customer / Farm / Dealer Name is required.');
  assertOrThrow(form.location.trim().length >= 2, 'Village / City / Territory is required.');
  assertOrThrow(form.purpose.trim().length >= 3, 'Visit Purpose is required.');
  assertOrThrow(form.outcome.trim().length >= 3, 'Outcome & Follow-up Remarks are required.');
}

export function validateSalesTargetForm(form: {
  salesOfficerId: string;
  region: string;
  periodLabel: string;
  targetRevenue: string;
  targetLeads: string;
  targetVisits: string;
}) {
  assertOrThrow(Boolean(form.salesOfficerId?.trim()), 'Please select a Salesman / Officer.');
  assertOrThrow(form.region.trim().length >= 2, 'Region is required.');
  assertOrThrow(form.periodLabel.trim().length >= 2, 'Period Label is required.');
  assertOrThrow(Number(form.targetRevenue) > 0, 'Target Revenue must be greater than ₹0.');
  assertOrThrow(Number(form.targetLeads) >= 0, 'Target Leads cannot be negative.');
  assertOrThrow(Number(form.targetVisits) >= 0, 'Target Visits cannot be negative.');
}

export function validateHrmEmployeeForm(form: {
  fullName: string;
  email: string;
  mobile: string;
  department: string;
  designation: string;
  password?: string;
}) {
  assertOrThrow(form.fullName.trim().length >= 2, 'Employee Full Name is required (min 2 chars).');
  assertOrThrow(isValidEmail(form.email), 'Valid employee Email address is required.');
  assertOrThrow(isValidIndianPhone(form.mobile), 'Valid 10-digit Indian mobile number is required.');
  assertOrThrow(form.department.trim().length >= 2, 'Department is required.');
  assertOrThrow(form.designation.trim().length >= 2, 'Designation is required.');
  if (form.password !== undefined && form.password.trim()) {
    assertOrThrow(form.password.trim().length >= 8, 'Password must be at least 8 characters.');
  }
}

export function validateLeaveForm(form: {
  leaveTypeCode: string;
  startDate: string;
  endDate: string;
  reason: string;
}) {
  assertOrThrow(Boolean(form.leaveTypeCode?.trim()), 'Leave Type is required.');
  assertOrThrow(ISO_DATE_REGEX.test(form.startDate), 'Leave Start Date is required.');
  assertOrThrow(ISO_DATE_REGEX.test(form.endDate), 'Leave End Date is required.');
  assertOrThrow(
    new Date(form.endDate) >= new Date(form.startDate),
    'Leave End Date must be on or after Start Date.',
  );
  assertOrThrow(form.reason.trim().length >= 5, 'Leave Reason is required (minimum 5 characters).');
}

export function validateHolidayForm(form: { name: string; date: string; holidayType: string }) {
  assertOrThrow(form.name.trim().length >= 2, 'Holiday Name is required (minimum 2 characters).');
  assertOrThrow(ISO_DATE_REGEX.test(form.date), 'Holiday Date (YYYY-MM-DD) is required.');
  assertOrThrow(Boolean(form.holidayType?.trim()), 'Holiday Type is required.');
}
