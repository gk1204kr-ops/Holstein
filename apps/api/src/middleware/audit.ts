import type { Request } from 'express';
import { AuditLogModel } from '../models';

export async function recordAuditLog(params: {
  req?: Request;
  action: string;
  module: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AuditLogModel.create({
      actorId: params.req?.auth?.userId,
      actorName: params.req?.auth?.name,
      actorRole: params.req?.auth?.roleCode,
      action: params.action,
      module: params.module,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata,
      ipAddress: params.req?.ip,
    });
  } catch {
    // Non-blocking audit persistence safeguard
  }
}
