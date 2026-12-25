const ACRONYMS = new Set([
  'CRM',
  'HRM',
  'HR',
  'SKU',
  'MRP',
  'GST',
  'HSN',
  'FAT',
  'SNF',
  'CSV',
  'VIP',
  'ID',
  'API',
  'PDF',
  'AI',
  'QR',
  'COD',
  'UPI',
  'KPI',
  'SLA',
  'SMS',
  'OTP',
  'UI',
  'URL',
  'RBAC',
  'CMS',
]);

const EXACT_LABEL_MAP: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  CRM_MANAGER: 'CRM Manager',
  HR_MANAGER: 'HR Manager',
  SALES_MANAGER: 'Sales Manager',
  SALES_OFFICER: 'Sales Officer',
  SALESMAN: 'Salesman',
  TELECALLER: 'Telecaller',
  FARM_MANAGER: 'Farm Manager',
  MILK_COLLECTOR: 'Milk Collector',
  VETERINARY_OFFICER: 'Veterinary Officer',
  DEALER: 'Dealer',
  DISTRIBUTOR: 'Distributor',
  CUSTOMER: 'Customer',

  // Lead Mediums
  WEBSITE_MANUAL: 'Website & Manual',
  THIRD_PARTY: 'Third-Party Integration',

  // Attendance & Leave statuses
  PRESENT: 'Present',
  ABSENT: 'Absent',
  HALF_DAY: 'Half Day',
  LATE: 'Late',
  ON_LEAVE: 'On Leave',
  HOLIDAY: 'Holiday',
  WEEK_OFF: 'Week Off',
  REGULARIZATION_PENDING: 'Correction Pending',
  REGULARIZED: 'Corrected',
  NOT_MARKED: 'Not Marked',

  // CRM stages / priorities / sources / modes
  UNASSIGNED: 'Unassigned',
  NEW: 'New',
  ASSIGNED: 'Assigned',
  CUSTOMER_DID_NOT_RESPOND: 'Customer Did Not Respond',
  FOLLOW_UP_1: 'Follow Up 1',
  FOLLOW_UP_1_DID_NOT_RESPOND: 'Follow Up 1 No Response',
  FOLLOW_UP_REQUIRED: 'Follow Up Required',
  VISIT_SCHEDULED: 'Visit Scheduled',
  CONTACTED: 'Contacted',
  INTERESTED: 'Interested',
  QUALIFIED: 'Qualified',
  CONFIRMED: 'Confirmed (Ready for Sales)',
  TRANSFERRED_TO_SALES: 'Assigned to Sales Team',
  PROPOSAL_SENT: 'Proposal Sent',
  NEGOTIATION: 'Negotiation',
  FOLLOW_UP: 'Follow-Up',
  WON: 'Won',
  NOT_MATURED: 'Lead Not Matured',
  CONVERTED: 'Converted',
  LOST: 'Lost',
  FIELD_VISIT: 'Field Visit',
  PHONE_CALL: 'Phone Call',
  WHATSAPP: 'WhatsApp',
  WEBSITE: 'Website',
  MANUAL: 'Manual',
  BULK_IMPORT: 'Bulk Import',
  INDIAMART: 'IndiaMART',
  TRADEINDIA: 'TradeIndia',
  JUSTDIAL: 'JustDial',
  META_ADS: 'Facebook / Meta Ads',
  GOOGLE_ADS: 'Google Ads',
  THIRD_PARTY_API: 'Partner Webhook API',
  DEALER_REFERRAL: 'Dealer Referral',
  REFERRAL: 'Referral',
  WALK_IN: 'Walk-In',
  TRADE_FAIR: 'Trade Fair',
  DIRECT: 'Direct',
  ROUND_ROBIN: 'Auto-Assign',
  AUTO_ROUND_ROBIN: 'Auto-Assign',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
  URGENT: 'Urgent',

  // Audit actions & modules
  SOFT_DELETE_PRODUCT: 'Product Archived',
  DELETE_PRODUCT: 'Product Deleted',
  REVERT_TRANSACTION: 'Restored Item',
  RESTORE_ITEM: 'Restored Item',
  CREATE_USER: 'User Created',
  UPDATE_USER: 'User Updated',
  DELETE_USER: 'User Deleted',
  CREATE_PRODUCT: 'Product Created',
  UPDATE_PRODUCT: 'Product Updated',
  CREATE_OFFER: 'Offer Created',
  UPDATE_OFFER: 'Offer Updated',
  DELETE_OFFER: 'Offer Deleted',
  CREATE_CMS: 'Page Content Created',
  UPDATE_CMS: 'Page Content Updated',
  DELETE_CUSTOMER: 'Customer Deleted',

  // Offers & Popup frequency
  ONCE_PER_SESSION: 'Once Per Visit',
  ONCE_PER_DAY: 'Once Per Day',
  ALWAYS: 'Every Page Load',
  PERCENTAGE: 'Percentage Off',
  FLAT: 'Flat Amount Off',
  FIXED_AMOUNT: 'Fixed Amount Off',
};

function capitalizeToken(token: string): string {
  if (!token) return '';
  const upper = token.toUpperCase();
  if (ACRONYMS.has(upper)) return upper;
  if (/^\d+$/.test(token)) return token;
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

/**
 * Converts technical enum/code strings like `SUPER_ADMIN` or `HALF_DAY`
 * into clear, non-technical human-readable labels with zero underscores.
 */
export function formatLabel(value?: string | null, fallback = '—'): string {
  if (!value) return fallback;
  const trimmed = String(value).trim();
  if (!trimmed) return fallback;

  const exact = EXACT_LABEL_MAP[trimmed.toUpperCase()];
  if (exact) return exact;

  return trimmed
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) =>
      word.includes('-')
        ? word.split('-').map(capitalizeToken).join('-')
        : capitalizeToken(word),
    )
    .join(' ');
}

/**
 * Formats identifier codes such as `EMP-CRM_MANAGER` or `EMP-SALES_OFFICER`
 * so no underscores appear in the admin UI.
 */
export function formatCodeLabel(code?: string | null, fallback = '—'): string {
  if (!code) return fallback;
  const trimmed = String(code).trim();
  if (!trimmed) return fallback;
  if (!trimmed.includes('_')) return trimmed;

  return trimmed
    .split('-')
    .map((segment) => {
      const exact = EXACT_LABEL_MAP[segment.toUpperCase()];
      if (exact) return exact;
      return segment
        .split('_')
        .map(capitalizeToken)
        .join(' ');
    })
    .join(' - ');
}
