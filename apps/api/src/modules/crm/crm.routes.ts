import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS } from '@holstein/constants';
import { enquirySchema, leadSchema } from '@holstein/shared-validation';
import {
  CustomerModel,
  DealerModel,
  EnquiryModel,
  LeadModel,
  NotificationModel,
  OrderModel,
  OrganizationModel,
  SalesTargetModel,
  SalesVisitModel,
} from '../../models';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog } from '../../middleware/audit';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { sendSuccess } from '../../utils/apiResponse';

export const crmRouter: Router = Router();

// ============================================================================
// Customers
// ============================================================================
crmRouter.get(
  '/customers',
  authenticate,
  requirePermission(MODULES.CUSTOMERS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = { isDeleted: false };
      if (req.query.status === 'ACTIVE') filter.isActive = true;
      if (req.query.status === 'INACTIVE') filter.isActive = false;
      if (req.query.status === 'VERIFIED') filter.emailVerified = true;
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
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ name: rx }, { username: rx }, { email: rx }, { phone: rx }];
      }
      const [customers, total] = await Promise.all([
        CustomerModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        CustomerModel.countDocuments(filter),
      ]);

      const customerIds = customers.map((c) => c._id);
      const orderStats = await OrderModel.aggregate([
        { $match: { customerId: { $in: customerIds }, isDeleted: false } },
        {
          $group: {
            _id: '$customerId',
            totalOrders: { $sum: 1 },
            totalSpent: { $sum: '$grandTotal' },
          },
        },
      ]);
      const statMap = new Map(orderStats.map((s) => [String(s._id), s]));

      const enriched = customers.map((c) => {
        const st = statMap.get(String(c._id));
        return {
          ...c,
          totalOrders: st?.totalOrders || 0,
          totalSpent: st?.totalSpent || 0,
        };
      });

      return sendSuccess(res, enriched, 'Customers fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Dealers
// ============================================================================
crmRouter.get(
  '/dealers',
  authenticate,
  requirePermission(MODULES.DEALERS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = { isDeleted: false };
      if (req.query.status) filter.status = req.query.status;
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ businessName: rx }, { contactPerson: rx }, { city: rx }, { email: rx }];
      }
      const [dealers, total] = await Promise.all([
        DealerModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        DealerModel.countDocuments(filter),
      ]);
      return sendSuccess(res, dealers, 'Dealers fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/dealers',
  authenticate,
  requirePermission(MODULES.DEALERS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      let organizationId = req.auth!.organizationId;
      if (!organizationId) {
        const org = await OrganizationModel.findOne({ isDeleted: false }).lean();
        organizationId = org ? String(org._id) : undefined;
      }
      const created = await DealerModel.create({ ...req.body, organizationId });
      return sendSuccess(res, created, 'Dealer created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/dealers/:id/status',
  authenticate,
  requirePermission(MODULES.DEALERS, PERMISSION_ACTIONS.APPROVE),
  async (req, res, next) => {
    try {
      const updated = await DealerModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        { status: req.body.status },
        { new: true },
      );
      if (!updated) return next(new AppError('Dealer not found', 404, 'DEALER_NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'UPDATE_DEALER_STATUS',
        module: MODULES.DEALERS,
        entityType: 'Dealer',
        entityId: String(updated._id),
        metadata: { status: req.body.status },
      });
      return sendSuccess(res, updated, 'Dealer status updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Leads, Sales Targets & Sales Visits
// ============================================================================
crmRouter.get(
  '/leads',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = { isDeleted: false };
      if (req.query.stage) filter.stage = req.query.stage;
      const [leads, total] = await Promise.all([
        LeadModel.find(filter)
          .populate('assignedToId', 'name')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        LeadModel.countDocuments(filter),
      ]);
      const mapped = leads.map((l) => ({
        ...l,
        assignedToName:
          typeof l.assignedToId === 'object' && l.assignedToId && 'name' in l.assignedToId
            ? (l.assignedToId as { name: string }).name
            : undefined,
      }));
      return sendSuccess(res, mapped, 'Leads fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/leads',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.CREATE),
  validateBody(leadSchema),
  async (req, res, next) => {
    try {
      const created = await LeadModel.create({
        ...req.body,
        assignedToId: req.body.assignedToId || req.auth!.userId,
      });
      return sendSuccess(res, created, 'Lead created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/leads/:id',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await LeadModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      return sendSuccess(res, updated, 'Lead updated');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/sales-targets',
  authenticate,
  requirePermission(MODULES.SALES_TARGETS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const targets = await SalesTargetModel.find().populate('salesOfficerId', 'name email').lean();
      return sendSuccess(res, targets);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/sales-targets',
  authenticate,
  requirePermission(MODULES.SALES_TARGETS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await SalesTargetModel.create(req.body);
      return sendSuccess(res, created, 'Sales target created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/sales-visits',
  authenticate,
  requirePermission(MODULES.SALES_VISITS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const visits = await SalesVisitModel.find()
        .populate('salesOfficerId', 'name')
        .sort({ visitDate: -1 })
        .lean();
      return sendSuccess(res, visits);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/sales-visits',
  authenticate,
  requirePermission(MODULES.SALES_VISITS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await SalesVisitModel.create({
        ...req.body,
        salesOfficerId: req.auth!.userId,
      });
      return sendSuccess(res, created, 'Sales visit logged', 201);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Enquiries (Public submit + Admin view/update)
// ============================================================================
crmRouter.post('/enquiries', validateBody(enquirySchema), async (req, res, next) => {
  try {
    const created = await EnquiryModel.create(req.body);
    await NotificationModel.create({
      recipientRole: 'ADMIN',
      title: `New ${req.body.type} Enquiry`,
      message: `${req.body.name} submitted an enquiry.`,
      category: 'SYSTEM',
      actionUrl: '/enquiries',
    });
    return sendSuccess(res, created, 'Enquiry submitted successfully', 201);
  } catch (err) {
    return next(err);
  }
});

crmRouter.get(
  '/enquiries',
  authenticate,
  requirePermission(MODULES.ENQUIRIES, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = {};
      if (req.query.type) filter.type = req.query.type;
      if (req.query.status) filter.status = req.query.status;
      const [items, total] = await Promise.all([
        EnquiryModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        EnquiryModel.countDocuments(filter),
      ]);
      return sendSuccess(res, items, 'Enquiries fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/enquiries/:id',
  authenticate,
  requirePermission(MODULES.ENQUIRIES, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await EnquiryModel.findByIdAndUpdate(
        req.params.id,
        { status: req.body.status, assignedToId: req.body.assignedToId },
        { new: true },
      );
      if (!updated) return next(new AppError('Enquiry not found', 404, 'ENQUIRY_NOT_FOUND'));
      return sendSuccess(res, updated, 'Enquiry updated');
    } catch (err) {
      return next(err);
    }
  },
);
