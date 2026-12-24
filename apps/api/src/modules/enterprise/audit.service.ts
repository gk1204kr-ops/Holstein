import type { Request } from 'express';
import mongoose from 'mongoose';
import { MODULES } from '@holstein/constants';
import {
  AuditLogModel,
  BannerModel,
  CategoryModel,
  CustomerModel,
  EmployeeModel,
  HolidayModel,
  LeadModel,
  OrderModel,
  ProductModel,
  PromotionModel,
  StockMovementModel,
  TestimonialModel,
  UserModel,
} from '../../models';
import { AppError } from '../../utils/AppError';
import { AUDIT_RETENTION_DAYS, recordAuditLog } from '../../middleware/audit';

export const DELETION_ACTION_REGEX = /(DELETE|ARCHIVE)/i;
const RETENTION_MS = AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export function getAuditRetentionCutoff(): Date {
  return new Date(Date.now() - RETENTION_MS);
}

function stripSystemRestoreFields(snapshot: Record<string, unknown>): Record<string, unknown> {
  const clone = { ...snapshot };
  delete clone._id;
  delete clone.__v;
  delete clone.createdAt;
  delete clone.updatedAt;
  return clone;
}

async function restoreSoftDeletedModel(
  Model: mongoose.Model<any>,
  entityId: string | undefined,
  previousState: Record<string, unknown> | undefined,
  extraPatch: Record<string, unknown> = {},
): Promise<unknown> {
  const targetId = entityId || (previousState?._id ? String(previousState._id) : undefined);
  if (!targetId) {
    throw new AppError('Missing entity identifier to restore record', 400, 'ENTITY_ID_MISSING');
  }

  const existing = await Model.findById(targetId);
  if (existing) {
    const restoreFlags: Record<string, unknown> = {
      isDeleted: false,
      ...extraPatch,
    };
    if (previousState && typeof previousState.isActive === 'boolean') {
      restoreFlags.isActive = previousState.isActive;
    } else if ('isActive' in existing) {
      restoreFlags.isActive = true;
    }
    const updated = await Model.findByIdAndUpdate(
      targetId,
      { $set: restoreFlags },
      { new: true },
    ).lean();
    return updated;
  }

  if (previousState) {
    const payload = stripSystemRestoreFields(previousState);
    const created = await Model.create({
      _id: new mongoose.Types.ObjectId(targetId),
      ...payload,
      isDeleted: false,
      ...extraPatch,
    });
    return created.toObject();
  }

  throw new AppError('Original record could not be located for restoration', 404, 'ENTITY_NOT_FOUND');
}

async function restoreHardDeletedModel(
  Model: mongoose.Model<any>,
  entityId: string | undefined,
  previousState: Record<string, unknown> | undefined,
): Promise<unknown> {
  const targetId = entityId || (previousState?._id ? String(previousState._id) : undefined);
  if (!previousState) {
    throw new AppError(
      'Cannot restore this deleted record because its pre-delete snapshot was not captured',
      400,
      'SNAPSHOT_UNAVAILABLE',
    );
  }
  if (targetId) {
    const existing = await Model.findById(targetId).lean();
    if (existing) return existing;
  }

  const payload = stripSystemRestoreFields(previousState);
  const created = await Model.create({
    ...(targetId && mongoose.isValidObjectId(targetId)
      ? { _id: new mongoose.Types.ObjectId(targetId) }
      : {}),
    ...payload,
  });
  return created.toObject();
}

async function restoreUpdatedFields(
  Model: mongoose.Model<any>,
  entityId: string | undefined,
  previousState: Record<string, unknown> | undefined,
): Promise<unknown> {
  if (!entityId || !previousState) {
    throw new AppError(
      'Cannot revert update because previous field snapshot is unavailable',
      400,
      'SNAPSHOT_UNAVAILABLE',
    );
  }
  const payload = stripSystemRestoreFields(previousState);
  const updated = await Model.findByIdAndUpdate(
    entityId,
    { $set: payload },
    { new: true },
  ).lean();
  if (!updated) throw new AppError('Target entity no longer exists', 404, 'ENTITY_NOT_FOUND');
  return updated;
}

export async function revertAuditTransaction(params: {
  req: Request;
  auditLogId: string;
  reason?: string;
}): Promise<{ auditLog: Record<string, unknown>; restoredEntity: unknown }> {
  const log = await AuditLogModel.findById(params.auditLogId);
  if (!log) {
    throw new AppError('Audit log entry not found', 404, 'AUDIT_LOG_NOT_FOUND');
  }
  if (log.reverted) {
    throw new AppError('This transaction has already been reverted', 409, 'ALREADY_REVERTED');
  }
  if (log.action === 'REVERT_TRANSACTION') {
    throw new AppError('A revert entry itself cannot be reverted', 400, 'CANNOT_REVERT_REVERT');
  }

  const cutoff = getAuditRetentionCutoff();
  const createdAt = new Date((log as unknown as { createdAt?: Date }).createdAt || Date.now());
  if (createdAt < cutoff) {
    throw new AppError(
      `This transaction is older than ${AUDIT_RETENTION_DAYS} days and can no longer be reverted`,
      400,
      'REVERT_WINDOW_EXPIRED',
    );
  }

  const action = log.action;
  const entityType = log.entityType;
  const prev = log.previousState;
  const entityId = log.entityId;
  let restoredEntity: unknown = null;

  if (action === 'ADJUST_STOCK' && entityId) {
    const product = await ProductModel.findOne({ _id: entityId, isDeleted: false });
    if (!product) {
      throw new AppError('Product not found or deleted; restore product first', 404, 'PRODUCT_NOT_FOUND');
    }
    const delta = Number(log.metadata?.quantityDelta || 0);
    const reverseDelta = -delta;
    const prevStock = Number(prev?.stockQuantity ?? product.stockQuantity);
    const targetStock = Number.isFinite(prev?.stockQuantity as number)
      ? Number(prev?.stockQuantity)
      : Math.max(0, product.stockQuantity + reverseDelta);

    const actualDelta = targetStock - product.stockQuantity;
    const beforeStock = product.stockQuantity;
    product.stockQuantity = targetStock;
    await product.save();

    await StockMovementModel.create({
      productId: product._id,
      movementType: actualDelta >= 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
      quantityDelta: actualDelta,
      previousStock: beforeStock,
      newStock: targetStock,
      referenceType: 'AuditRevert',
      referenceId: String(log._id),
      note: params.reason
        ? `Audit revert: ${params.reason}`
        : `Reverted stock adjustment (${delta >= 0 ? `+${delta}` : delta})`,
      createdBy: params.req.auth?.userId,
    });
    restoredEntity = product.toObject();
  } else if (action === 'UPDATE_ORDER_STATUS' && entityId) {
    const prevStatus = typeof prev?.orderStatus === 'string' ? prev.orderStatus : undefined;
    if (!prevStatus) {
      throw new AppError('Previous order status snapshot not found for this entry', 400, 'SNAPSHOT_UNAVAILABLE');
    }
    const order = await OrderModel.findByIdAndUpdate(
      entityId,
      { $set: { orderStatus: prevStatus } },
      { new: true },
    ).lean();
    if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    restoredEntity = order;
  } else if (entityType === 'Product' && DELETION_ACTION_REGEX.test(action)) {
    restoredEntity = await restoreSoftDeletedModel(ProductModel, entityId, prev);
  } else if (entityType === 'Category' && DELETION_ACTION_REGEX.test(action)) {
    restoredEntity = await restoreSoftDeletedModel(CategoryModel, entityId, prev);
  } else if (entityType === 'Promotion' && DELETION_ACTION_REGEX.test(action)) {
    restoredEntity = await restoreSoftDeletedModel(PromotionModel, entityId, prev);
  } else if (entityType === 'Customer' && DELETION_ACTION_REGEX.test(action)) {
    const prevCustomerStatus =
      typeof prev?.customerStatus === 'string' && prev.customerStatus !== 'INACTIVE'
        ? prev.customerStatus
        : 'ACTIVE';
    restoredEntity = await restoreSoftDeletedModel(CustomerModel, entityId, prev, {
      customerStatus: prevCustomerStatus,
      isActive: typeof prev?.isActive === 'boolean' ? prev.isActive : true,
    });
  } else if (entityType === 'User' && DELETION_ACTION_REGEX.test(action)) {
    const wasActive = typeof prev?.isActive === 'boolean' ? prev.isActive : true;
    restoredEntity = await restoreSoftDeletedModel(UserModel, entityId, prev, {
      isActive: wasActive,
    });
    if (entityId) {
      await EmployeeModel.findOneAndUpdate(
        { userId: entityId },
        {
          $set: {
            isActive: wasActive,
            employmentStatus: wasActive ? 'ACTIVE' : 'INACTIVE',
          },
        },
      );
    }
  } else if (entityType === 'Lead' && DELETION_ACTION_REGEX.test(action)) {
    restoredEntity = await restoreSoftDeletedModel(LeadModel, entityId, prev, {
      isArchived: false,
    });
  } else if (entityType === 'Banner' && DELETION_ACTION_REGEX.test(action)) {
    restoredEntity = await restoreHardDeletedModel(BannerModel, entityId, prev);
  } else if (entityType === 'Testimonial' && DELETION_ACTION_REGEX.test(action)) {
    restoredEntity = await restoreHardDeletedModel(TestimonialModel, entityId, prev);
  } else if (entityType === 'Holiday' && DELETION_ACTION_REGEX.test(action)) {
    restoredEntity = await restoreHardDeletedModel(HolidayModel, entityId, prev);
  } else if (action.startsWith('UPDATE_')) {
    const modelMap: Record<string, mongoose.Model<any>> = {
      Product: ProductModel,
      Category: CategoryModel,
      Promotion: PromotionModel,
      Customer: CustomerModel,
      User: UserModel,
      Banner: BannerModel,
      Testimonial: TestimonialModel,
      Lead: LeadModel,
    };
    const TargetModel = modelMap[entityType];
    if (!TargetModel) {
      throw new AppError(`Reverting ${action} on ${entityType} is not supported`, 400, 'REVERT_NOT_SUPPORTED');
    }
    restoredEntity = await restoreUpdatedFields(TargetModel, entityId, prev);
    if (entityType === 'User' && entityId && prev && typeof prev.isActive === 'boolean') {
      await EmployeeModel.findOneAndUpdate(
        { userId: entityId },
        {
          $set: {
            isActive: prev.isActive,
            employmentStatus: prev.isActive ? 'ACTIVE' : 'INACTIVE',
          },
        },
      );
    }
  } else {
    throw new AppError(
      `Action "${action}" (${entityType}) does not support automatic revert`,
      400,
      'REVERT_NOT_SUPPORTED',
    );
  }

  log.reverted = true;
  log.revertedAt = new Date();
  if (params.req.auth?.userId && mongoose.isValidObjectId(params.req.auth.userId)) {
    log.revertedById = new mongoose.Types.ObjectId(params.req.auth.userId);
  }
  log.revertedByName = params.req.auth?.name || 'Admin';
  log.revertReason = params.reason?.trim() || 'Restored via Audit Logs';
  await log.save();

  await recordAuditLog({
    req: params.req,
    action: 'REVERT_TRANSACTION',
    module: MODULES.AUDIT_LOGS,
    entityType: log.entityType,
    entityId: log.entityId,
    entityLabel: log.entityLabel || log.entityType,
    summary: `Reverted ${log.action} on ${log.entityLabel || log.entityType}`,
    reversible: false,
    metadata: {
      revertedAuditLogId: String(log._id),
      originalAction: log.action,
      originalActorName: log.actorName,
      reason: log.revertReason,
    },
  });

  return {
    auditLog: log.toObject() as unknown as Record<string, unknown>,
    restoredEntity,
  };
}
