import type { Request } from 'express';
import { AuditLogModel } from '../models';

export const AUDIT_RETENTION_DAYS = 30;
const RETENTION_MS = AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const REVERSIBLE_ACTIONS = new Set<string>([
  'SOFT_DELETE_PRODUCT',
  'DELETE_PRODUCT',
  'DELETE_CATEGORY',
  'DELETE_PROMOTION',
  'DELETE_CUSTOMER',
  'DELETE_USER',
  'DELETE_LEAD',
  'ARCHIVE_LEAD',
  'DELETE_BANNER',
  'DELETE_TESTIMONIAL',
  'DELETE_HOLIDAY',
  'ADJUST_STOCK',
  'UPDATE_ORDER_STATUS',
  'UPDATE_PRODUCT',
  'UPDATE_CATEGORY',
  'UPDATE_PROMOTION',
  'UPDATE_CUSTOMER',
  'UPDATE_USER',
  'UPDATE_BANNER',
  'UPDATE_TESTIMONIAL',
  'UPDATE_LEAD',
]);

export function sanitizeAuditSnapshot(doc: unknown): Record<string, unknown> | undefined {
  if (!doc || typeof doc !== 'object') return undefined;
  const plain =
    typeof (doc as { toObject?: () => Record<string, unknown> }).toObject === 'function'
      ? (doc as { toObject: () => Record<string, unknown> }).toObject()
      : { ...(doc as Record<string, unknown>) };
  delete plain.passwordHash;
  delete plain.emailVerificationTokenHash;
  delete plain.passwordResetTokenHash;
  delete plain.passwordResetExpiresAt;
  delete plain.__v;
  return plain;
}

export async function recordAuditLog(params: {
  req?: Request;
  action: string;
  module: string;
  entityType: string;
  entityId?: string;
  entityLabel?: string;
  summary?: string;
  reversible?: boolean;
  previousState?: Record<string, unknown>;
  nextState?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const isReversible =
      typeof params.reversible === 'boolean'
        ? params.reversible
        : REVERSIBLE_ACTIONS.has(params.action) || Boolean(params.previousState);

    const createdAt = new Date();
    const expiresAt = isReversible ? new Date(createdAt.getTime() + RETENTION_MS) : undefined;

    await AuditLogModel.create({
      actorId: params.req?.auth?.userId,
      actorName: params.req?.auth?.name,
      actorRole: params.req?.auth?.roleCode,
      action: params.action,
      module: params.module,
      entityType: params.entityType,
      entityId: params.entityId,
      entityLabel: params.entityLabel,
      summary: params.summary,
      reversible: isReversible,
      previousState: params.previousState ? sanitizeAuditSnapshot(params.previousState) : undefined,
      nextState: params.nextState ? sanitizeAuditSnapshot(params.nextState) : undefined,
      reverted: false,
      expiresAt,
      metadata: params.metadata,
      ipAddress: params.req?.ip,
    });
  } catch {
    // Non-blocking audit persistence safeguard
  }
}
