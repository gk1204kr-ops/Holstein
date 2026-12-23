import {
  COMPANY_DEFAULTS,
  ModuleCode,
  PermissionAction,
  ROLES,
  RoleCode,
} from '@holstein/constants';
import type { AuthUserDTO } from '@holstein/shared-types';

export function formatCurrency(amount: number, currency = COMPANY_DEFAULTS.CURRENCY): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDate(date: string | Date, includeTime = false): string {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit', hour12: true } : {}),
  }).format(parsed);
}

export function calculateGstBreakdown(unitPriceExclusive: number, quantity: number, gstPercent: number) {
  const lineSubtotal = roundMoney(unitPriceExclusive * quantity);
  const lineTax = roundMoney((lineSubtotal * gstPercent) / 100);
  const lineTotal = roundMoney(lineSubtotal + lineTax);
  return { lineSubtotal, lineTax, lineTotal };
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function generateIdempotencyKey(prefix = 'holstein'): string {
  const random = Math.random().toString(36).substring(2, 10);
  return `${prefix}_${Date.now()}_${random}`;
}

export function hasPermission(
  user: Pick<AuthUserDTO, 'roleCode' | 'permissions'> | null | undefined,
  module: ModuleCode,
  action: PermissionAction,
): boolean {
  if (!user) return false;
  if (user.roleCode === ROLES.SUPER_ADMIN) return true;
  const actions = user.permissions?.[module];
  if (!actions || actions.length === 0) return false;
  return actions.includes('MANAGE') || actions.includes(action);
}

export function isEmployeeRole(roleCode: RoleCode): boolean {
  return roleCode !== ROLES.CUSTOMER && roleCode !== ROLES.DEALER;
}

export function buildQueryString(params: Record<string, unknown>): string {
  const pairs: string[] = [];
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    }
  });
  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

export class ClientApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly isNetworkError: boolean;
  public readonly details?: Array<{ field?: string; message: string }>;

  constructor(params: {
    message: string;
    status?: number;
    code?: string;
    isNetworkError?: boolean;
    details?: Array<{ field?: string; message: string }>;
  }) {
    const detailSummary =
      params.details && params.details.length > 0 && params.message === 'Validation failed'
        ? params.details
            .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
            .join(' • ')
        : '';
    super(detailSummary || params.message);
    this.name = 'ClientApiError';
    this.status = params.status ?? 500;
    this.code = params.code ?? 'API_ERROR';
    this.isNetworkError = params.isNetworkError ?? false;
    this.details = params.details;
  }
}

export function normalizeErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof ClientApiError) return error.message;
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return fallback;
}
