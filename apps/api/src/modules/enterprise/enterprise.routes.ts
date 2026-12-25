import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS, ROLES } from '@holstein/constants';
import { createUserSchema } from '@holstein/shared-validation';
import {
  AnimalModel,
  AuditLogModel,
  BranchModel,
  CustomerModel,
  DealerModel,
  EmployeeModel,
  FarmModel,
  LeadModel,
  MilkCollectionModel,
  MilkQualityRecordModel,
  NotificationModel,
  OrderModel,
  OrganizationModel,
  ProductModel,
  RegionModel,
  RoleModel,
  UserModel,
  VeterinaryRecordModel,
} from '../../models';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { AUDIT_RETENTION_DAYS, recordAuditLog, sanitizeAuditSnapshot } from '../../middleware/audit';
import { DELETION_ACTION_REGEX, getAuditRetentionCutoff, revertAuditTransaction } from './audit.service';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { sendSuccess } from '../../utils/apiResponse';
import { generateNextSequenceCode } from '../crm/crm.service';

export const enterpriseRouter: Router = Router();

// ============================================================================
// Organizations, Regions & Branches
// ============================================================================
enterpriseRouter.get(
  '/organizations',
  authenticate,
  requirePermission(MODULES.ORGANIZATIONS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const orgs = await OrganizationModel.find({ isDeleted: false }).lean();
      return sendSuccess(res, orgs);
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.post(
  '/organizations',
  authenticate,
  requirePermission(MODULES.ORGANIZATIONS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const cleanCode = req.body.code?.trim()
        ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        : await generateNextSequenceCode('H', OrganizationModel, 'code');
      const created = await OrganizationModel.create({ ...req.body, code: cleanCode });
      return sendSuccess(res, created, 'Organization created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.get(
  '/regions',
  authenticate,
  requirePermission(MODULES.REGIONS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const regions = await RegionModel.find({ isDeleted: false }).lean();
      return sendSuccess(res, regions);
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.post(
  '/regions',
  authenticate,
  requirePermission(MODULES.REGIONS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const cleanCode = req.body.code?.trim()
        ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        : await generateNextSequenceCode('R', RegionModel, 'code');
      const created = await RegionModel.create({ ...req.body, code: cleanCode });
      return sendSuccess(res, created, 'Region created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.get(
  '/branches',
  authenticate,
  requirePermission(MODULES.BRANCHES, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const branches = await BranchModel.find({ isDeleted: false })
        .populate('regionId', 'name code')
        .lean();
      return sendSuccess(res, branches);
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.post(
  '/branches',
  authenticate,
  requirePermission(MODULES.BRANCHES, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const cleanCode = req.body.code?.trim()
        ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        : await generateNextSequenceCode('B', BranchModel, 'code');
      const created = await BranchModel.create({ ...req.body, code: cleanCode });
      return sendSuccess(res, created, 'Branch created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Roles & Permissions
// ============================================================================
enterpriseRouter.get(
  '/roles',
  authenticate,
  requirePermission(MODULES.ROLES, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const roles = await RoleModel.find().sort({ name: 1 }).lean();
      return sendSuccess(res, roles);
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.put(
  '/roles/:id/permissions',
  authenticate,
  requirePermission(MODULES.PERMISSIONS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const validModules = new Set<string>(Object.values(MODULES));
      const validActions = new Set<string>(Object.values(PERMISSION_ACTIONS));
      const rawPermissions = Array.isArray(req.body.permissions) ? req.body.permissions : [];

      const sanitized = rawPermissions
        .filter((entry: { module?: string; actions?: unknown }) => entry && validModules.has(String(entry.module)))
        .map((entry: { module: string; actions?: unknown }) => ({
          module: entry.module,
          actions: Array.isArray(entry.actions)
            ? Array.from(new Set(entry.actions.map(String).filter((a) => validActions.has(a))))
            : [],
        }))
        .filter((entry: { module: string; actions: string[] }) => entry.actions.length > 0);

      const updated = await RoleModel.findByIdAndUpdate(
        req.params.id,
        { permissions: sanitized },
        { new: true },
      );
      if (!updated) return next(new AppError('Role not found', 404, 'ROLE_NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'UPDATE_ROLE_PERMISSIONS',
        module: MODULES.PERMISSIONS,
        entityType: 'Role',
        entityId: String(updated._id),
      });
      return sendSuccess(res, updated, 'Role permissions updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Users
// ============================================================================
enterpriseRouter.get(
  '/users',
  authenticate,
  requirePermission(MODULES.USERS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = { isDeleted: false };
      if (req.query.roleCode) filter.roleCode = req.query.roleCode;
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
      }
      const [users, total] = await Promise.all([
        UserModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        UserModel.countDocuments(filter),
      ]);
      return sendSuccess(res, users, 'Users fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.post(
  '/users',
  authenticate,
  requirePermission(MODULES.USERS, PERMISSION_ACTIONS.CREATE),
  validateBody(createUserSchema),
  async (req, res, next) => {
    try {
      const existing = await UserModel.findOne({ email: req.body.email.toLowerCase(), isDeleted: false });
      if (existing) return next(new AppError('User with this email already exists', 409, 'EMAIL_EXISTS'));

      const [org, branch, region] = await Promise.all([
        req.body.organizationId
          ? Promise.resolve({ _id: req.body.organizationId })
          : OrganizationModel.findOne({ isDeleted: false }).select('_id').lean(),
        req.body.branchId
          ? Promise.resolve({ _id: req.body.branchId })
          : BranchModel.findOne({ isDeleted: false }).select('_id').lean(),
        req.body.regionId
          ? Promise.resolve({ _id: req.body.regionId })
          : RegionModel.findOne({ isDeleted: false }).select('_id').lean(),
      ]);

      const passwordHash = await bcrypt.hash(req.body.password || 'Password@123', 12);
      const created = await UserModel.create({
        ...req.body,
        email: req.body.email.toLowerCase(),
        passwordHash,
        organizationId: org?._id,
        branchId: branch?._id,
        regionId: region?._id,
      });

      if (created.roleCode !== ROLES.DEALER && created.roleCode !== ROLES.CUSTOMER) {
        const salesRoles = new Set<string>([
          ROLES.SALESMAN,
          ROLES.SALES_OFFICER,
          ROLES.SALES_MANAGER,
          ROLES.AREA_MANAGER,
          ROLES.TERRITORY_MANAGER,
          ROLES.CRM_MANAGER,
          ROLES.NATIONAL_SALES_MANAGER,
          ROLES.REGIONAL_MANAGER,
        ]);
        const isSales = salesRoles.has(created.roleCode);
        const empCode = await generateNextSequenceCode('E', EmployeeModel, 'employeeCode');
        await EmployeeModel.findOneAndUpdate(
          { userId: created._id },
          {
            userId: created._id,
            employeeCode: empCode,
            fullName: created.name,
            email: created.email,
            mobile: created.phone,
            department: created.roleCode.includes('HR')
              ? 'Human Resources'
              : isSales
                ? 'Sales'
                : 'Operations',
            designation: created.roleCode.replace(/_/g, ' '),
            assignedRoleCode: created.roleCode,
            employmentStatus: 'ACTIVE',
            employmentType: 'FULL_TIME',
            isSalesman: isSales,
            crmAssignmentEligible: isSales && created.isActive,
            organizationId: org?._id,
            branchId: branch?._id,
            regionId: region?._id,
            isActive: created.isActive,
          },
          { upsert: true },
        );
      }

      await recordAuditLog({
        req,
        action: 'CREATE_USER',
        module: MODULES.USERS,
        entityType: 'User',
        entityId: String(created._id),
      });
      const safe = created.toObject();
      delete (safe as { passwordHash?: string }).passwordHash;
      return sendSuccess(res, safe, 'User created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.patch(
  '/users/:id',
  authenticate,
  requirePermission(MODULES.USERS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const existing = await UserModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));

      const updates: Record<string, unknown> = {};
      if (req.body.name) updates.name = String(req.body.name).trim();
      if (req.body.phone) updates.phone = String(req.body.phone).trim();
      if (req.body.roleCode) updates.roleCode = String(req.body.roleCode);
      if (typeof req.body.isActive === 'boolean') updates.isActive = req.body.isActive;

      const updated = await UserModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        updates,
        { new: true },
      ).lean();
      if (!updated) return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
      const empSync: Record<string, unknown> = {};
      if (updates.name) empSync.fullName = updates.name;
      if (updates.phone) empSync.mobile = updates.phone;
      if (updates.roleCode) empSync.assignedRoleCode = updates.roleCode;
      if (typeof updates.isActive === 'boolean') {
        empSync.isActive = updates.isActive;
        empSync.employmentStatus = updates.isActive ? 'ACTIVE' : 'INACTIVE';
        if (!updates.isActive) empSync.crmAssignmentEligible = false;
      }
      if (Object.keys(empSync).length > 0) {
        await EmployeeModel.findOneAndUpdate({ userId: updated._id }, empSync);
      }
      const prevFields: Record<string, unknown> = {};
      for (const k of Object.keys(updates)) {
        prevFields[k] = (existing as Record<string, unknown>)[k];
      }
      await recordAuditLog({
        req,
        action: 'UPDATE_USER',
        module: MODULES.USERS,
        entityType: 'User',
        entityId: String(updated._id),
        entityLabel: `${updated.name} (${updated.email})`,
        summary: `Updated user ${updated.name}`,
        previousState: prevFields,
        nextState: updates,
      });
      return sendSuccess(res, updated, 'User updated');
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.delete(
  '/users/:id',
  authenticate,
  requirePermission(MODULES.USERS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      if (String(req.params.id) === String(req.auth?.userId)) {
        return next(new AppError('You cannot delete your own active account', 400, 'CANNOT_DELETE_SELF'));
      }
      const existing = await UserModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));

      await UserModel.updateOne(
        { _id: existing._id },
        { $set: { isDeleted: true, isActive: false } },
      );
      await EmployeeModel.findOneAndUpdate(
        { userId: existing._id },
        { $set: { isActive: false, employmentStatus: 'INACTIVE', crmAssignmentEligible: false } },
      );

      await recordAuditLog({
        req,
        action: 'DELETE_USER',
        module: MODULES.USERS,
        entityType: 'User',
        entityId: String(existing._id),
        entityLabel: `${existing.name} (${existing.email})`,
        summary: `Deleted user ${existing.name} (${existing.roleCode})`,
        reversible: true,
        previousState: sanitizeAuditSnapshot(existing),
      });

      return sendSuccess(res, null, 'User deleted');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Notifications & Audit Logs
// ============================================================================
enterpriseRouter.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const notifications = await NotificationModel.find({
      $or: [{ recipientId: req.auth!.userId }, { recipientRole: req.auth!.roleCode }],
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return sendSuccess(res, notifications);
  } catch (err) {
    return next(err);
  }
});

enterpriseRouter.patch('/notifications/:id/read', authenticate, async (req, res, next) => {
  try {
    const updated = await NotificationModel.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true },
    );
    return sendSuccess(res, updated, 'Notification marked read');
  } catch (err) {
    return next(err);
  }
});

const RECOVERABLE_WITHOUT_SNAPSHOT_ACTIONS = new Set<string>([
  'SOFT_DELETE_PRODUCT',
  'DELETE_PRODUCT',
  'DELETE_CATEGORY',
  'DELETE_PROMOTION',
  'DELETE_CUSTOMER',
  'DELETE_USER',
  'DELETE_LEAD',
  'ARCHIVE_LEAD',
  'ADJUST_STOCK',
]);

enterpriseRouter.get(
  '/audit-logs',
  authenticate,
  requirePermission(MODULES.AUDIT_LOGS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = {};

      const daysParam = String(req.query.days ?? String(AUDIT_RETENTION_DAYS)).toLowerCase();
      if (daysParam !== 'all' && !req.query.startDate) {
        const parsedDays = Math.max(1, Math.min(365, Number(daysParam) || AUDIT_RETENTION_DAYS));
        filter.createdAt = { $gte: new Date(Date.now() - parsedDays * 24 * 60 * 60 * 1000) };
      }

      if (req.query.startDate || req.query.endDate) {
        const dateFilter: Record<string, Date> = {};
        if (req.query.startDate) dateFilter.$gte = new Date(String(req.query.startDate));
        if (req.query.endDate) {
          const end = new Date(String(req.query.endDate));
          end.setHours(23, 59, 59, 999);
          dateFilter.$lte = end;
        }
        filter.createdAt = dateFilter;
      }

      if (req.query.module) filter.module = String(req.query.module);
      if (req.query.entityType) filter.entityType = String(req.query.entityType);
      if (req.query.action) filter.action = String(req.query.action);
      if (req.query.onlyDeletions === 'true') {
        filter.action = DELETION_ACTION_REGEX;
      }
      if (req.query.onlyReversible === 'true') {
        filter.$or = [
          { reversible: true },
          {
            entityId: { $exists: true, $ne: null },
            action: { $in: Array.from(RECOVERABLE_WITHOUT_SNAPSHOT_ACTIONS) },
          },
        ];
      }
      if (req.query.reverted === 'true') {
        filter.reverted = true;
      } else if (req.query.reverted === 'false') {
        filter.reverted = { $ne: true };
      }

      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        const searchClause = {
          $or: [
            { actorName: rx },
            { actorRole: rx },
            { action: rx },
            { module: rx },
            { entityType: rx },
            { entityLabel: rx },
            { entityId: rx },
            { summary: rx },
          ],
        };
        if (filter.$or) {
          filter.$and = [{ $or: filter.$or }, searchClause];
          delete filter.$or;
        } else {
          Object.assign(filter, searchClause);
        }
      }

      const [logs, total] = await Promise.all([
        AuditLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        AuditLogModel.countDocuments(filter),
      ]);

      // Resolve human-readable labels for historical audit logs created before entityLabel existed
      const productIds: string[] = [];
      const customerIds: string[] = [];
      const userIds: string[] = [];
      const leadIds: string[] = [];

      for (const l of logs) {
        if (!l.entityLabel && l.entityId && /^[0-9a-fA-F]{24}$/.test(l.entityId)) {
          if (l.entityType === 'Product') productIds.push(l.entityId);
          else if (l.entityType === 'Customer') customerIds.push(l.entityId);
          else if (l.entityType === 'User') userIds.push(l.entityId);
          else if (l.entityType === 'Lead') leadIds.push(l.entityId);
        }
      }

      const [prodDocs, custDocs, userDocs, leadDocs] = await Promise.all([
        productIds.length > 0
          ? ProductModel.find({ _id: { $in: productIds } }).select('name sku').lean()
          : Promise.resolve([]),
        customerIds.length > 0
          ? CustomerModel.find({ _id: { $in: customerIds } }).select('name phone customerCode').lean()
          : Promise.resolve([]),
        userIds.length > 0
          ? UserModel.find({ _id: { $in: userIds } }).select('name email').lean()
          : Promise.resolve([]),
        leadIds.length > 0
          ? LeadModel.find({ _id: { $in: leadIds } }).select('name leadNumber phone').lean()
          : Promise.resolve([]),
      ]);

      const labelMap = new Map<string, string>();
      for (const p of prodDocs) labelMap.set(String(p._id), `${p.name} (${p.sku})`);
      for (const c of custDocs) labelMap.set(String(c._id), `${c.name} (${c.customerCode || c.phone})`);
      for (const u of userDocs) labelMap.set(String(u._id), `${u.name} (${u.email})`);
      for (const ld of leadDocs) labelMap.set(String(ld._id), `${ld.name} (${ld.leadNumber || ld.phone})`);

      const enriched = logs.map((l) => {
        const resolvedLabel = l.entityLabel || (l.entityId ? labelMap.get(l.entityId) : undefined);
        const effectiveReversible =
          l.action !== 'REVERT_TRANSACTION' &&
          (Boolean(l.reversible) ||
            (Boolean(l.entityId) && RECOVERABLE_WITHOUT_SNAPSHOT_ACTIONS.has(l.action)));

        return {
          ...l,
          entityLabel: resolvedLabel,
          reversible: effectiveReversible,
        };
      });

      return sendSuccess(res, enriched, 'Audit logs fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.get(
  '/audit-logs/summary',
  authenticate,
  requirePermission(MODULES.AUDIT_LOGS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const cutoff = getAuditRetentionCutoff();
      const [totalLast30Days, deletionsLast30Days, recoverableDeletions, revertedCount] =
        await Promise.all([
          AuditLogModel.countDocuments({ createdAt: { $gte: cutoff } }),
          AuditLogModel.countDocuments({
            createdAt: { $gte: cutoff },
            action: DELETION_ACTION_REGEX,
          }),
          AuditLogModel.countDocuments({
            createdAt: { $gte: cutoff },
            action: DELETION_ACTION_REGEX,
            reverted: { $ne: true },
            $or: [
              { reversible: true },
              {
                entityId: { $exists: true, $ne: null },
                action: { $in: Array.from(RECOVERABLE_WITHOUT_SNAPSHOT_ACTIONS) },
              },
            ],
          }),
          AuditLogModel.countDocuments({
            createdAt: { $gte: cutoff },
            reverted: true,
          }),
        ]);

      return sendSuccess(res, {
        totalLast30Days,
        deletionsLast30Days,
        recoverableDeletions,
        revertedCount,
      });
    } catch (err) {
      return next(err);
    }
  },
);

enterpriseRouter.post(
  '/audit-logs/:id/revert',
  authenticate,
  requirePermission(MODULES.AUDIT_LOGS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const result = await revertAuditTransaction({
        req,
        auditLogId: req.params.id,
        reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      });
      return sendSuccess(res, result, 'Transaction reverted and record restored');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Live Database-Driven Dashboard Analytics
// ============================================================================
enterpriseRouter.get(
  '/reports/dashboard',
  authenticate,
  requirePermission(MODULES.DASHBOARD, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const [
        revenueAgg,
        totalOrders,
        pendingReviewOrders,
        totalCustomers,
        totalProducts,
        lowStockProducts,
        totalDealers,
        totalFarms,
        totalAnimals,
        healthyAnimals,
        todayMilkAgg,
        qualityAgg,
        pendingVetFollowUps,
        openLeads,
        milkTrendAgg,
        animalDistAgg,
        revenueTrendAgg,
        recentOrders,
        recentVetAlerts,
      ] = await Promise.all([
        OrderModel.aggregate([
          { $match: { isDeleted: false, orderStatus: { $nin: ['CANCELLED', 'REJECTED'] } } },
          { $group: { _id: null, total: { $sum: '$grandTotal' } } },
        ]),
        OrderModel.countDocuments({ isDeleted: false }),
        OrderModel.countDocuments({ isDeleted: false, orderStatus: 'PENDING_REVIEW' }),
        CustomerModel.countDocuments({ isDeleted: false }),
        ProductModel.countDocuments({ isDeleted: false }),
        ProductModel.countDocuments({
          isDeleted: false,
          $expr: { $lte: ['$stockQuantity', '$reorderLevel'] },
        }),
        DealerModel.countDocuments({ isDeleted: false }),
        FarmModel.countDocuments({ isDeleted: false }),
        AnimalModel.countDocuments({ isDeleted: false }),
        AnimalModel.countDocuments({ isDeleted: false, healthStatus: 'HEALTHY' }),
        MilkCollectionModel.aggregate([
          { $match: { collectionDate: { $gte: startOfToday } } },
          { $group: { _id: null, totalLitres: { $sum: '$quantityLitres' } } },
        ]),
        MilkQualityRecordModel.aggregate([
          {
            $group: {
              _id: null,
              avgFat: { $avg: '$fatPercent' },
              avgSnf: { $avg: '$snfPercent' },
            },
          },
        ]),
        VeterinaryRecordModel.countDocuments({
          status: { $in: ['IN_REVIEW', 'UNDER_TREATMENT', 'TREATMENT_STARTED', 'ISOLATION'] },
        }),
        LeadModel.countDocuments({ isDeleted: false, stage: { $nin: ['WON', 'LOST'] } }),
        MilkCollectionModel.aggregate([
          { $match: { collectionDate: { $gte: sevenDaysAgo } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$collectionDate' } },
              litres: { $sum: '$quantityLitres' },
              farmsLitres: {
                $sum: { $cond: [{ $eq: ['$sourceType', 'FARM'] }, '$quantityLitres', 0] },
              },
              centersLitres: {
                $sum: { $cond: [{ $eq: ['$sourceType', 'CENTER'] }, '$quantityLitres', 0] },
              },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        AnimalModel.aggregate([
          { $match: { isDeleted: false } },
          { $group: { _id: '$category', count: { $sum: 1 } } },
        ]),
        OrderModel.aggregate([
          { $match: { isDeleted: false, createdAt: { $gte: sevenDaysAgo } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              revenue: { $sum: '$grandTotal' },
              orders: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        OrderModel.find({ isDeleted: false }).sort({ createdAt: -1 }).limit(5).lean(),
        VeterinaryRecordModel.find()
          .populate('animalId', 'animalCode name')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
      ]);

      const healthyAnimalsPercent =
        totalAnimals > 0 ? Math.round((healthyAnimals / totalAnimals) * 1000) / 10 : 100;

      return sendSuccess(res, {
        kpis: {
          totalRevenue: revenueAgg[0]?.total || 0,
          totalOrders,
          pendingReviewOrders,
          totalCustomers,
          totalProducts,
          lowStockProducts,
          totalDealers,
          totalFarms,
          totalAnimals,
          healthyAnimalsPercent,
          todayMilkLitres: todayMilkAgg[0]?.totalLitres || 0,
          avgFatPercent: Math.round((qualityAgg[0]?.avgFat || 0) * 10) / 10,
          avgSnfPercent: Math.round((qualityAgg[0]?.avgSnf || 0) * 10) / 10,
          pendingVetFollowUps,
          openLeads,
        },
        milkTrend: milkTrendAgg.map((m) => ({
          date: m._id,
          litres: m.litres,
          farmsLitres: m.farmsLitres,
          centersLitres: m.centersLitres,
        })),
        animalDistribution: animalDistAgg.map((d) => ({
          category: d._id,
          count: d.count,
          percent: totalAnimals > 0 ? Math.round((d.count / totalAnimals) * 1000) / 10 : 0,
        })),
        revenueTrend: revenueTrendAgg.map((r) => ({
          date: r._id,
          revenue: r.revenue,
          orders: r.orders,
        })),
        recentAlerts: recentVetAlerts.map((v) => ({
          id: String(v._id),
          title: `${
            typeof v.animalId === 'object' && v.animalId && 'animalCode' in v.animalId
              ? (v.animalId as { animalCode: string }).animalCode
              : 'Animal'
          } — ${v.issue}`,
          severity: v.severity,
          createdAt: v.createdAt,
        })),
        recentOrders,
      });
    } catch (err) {
      return next(err);
    }
  },
);
