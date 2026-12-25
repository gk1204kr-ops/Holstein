import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS, ROLES } from '@holstein/constants';
import {
  crmCreateOrderSchema,
  crmCustomerSchema,
  crmTaskSchema,
  enquirySchema,
  leadSchema,
  salesmanSchema,
  salesPlanSchema,
} from '@holstein/shared-validation';
import { calculateGstBreakdown, roundMoney } from '@holstein/shared-utils';
import {
  AddressModel,
  AttendanceModel,
  CustomerModel,
  CrmTaskModel,
  DealerModel,
  EmployeeModel,
  EnquiryModel,
  LeadModel,
  NotificationModel,
  OrderItemModel,
  OrderModel,
  OrganizationModel,
  PaymentModel,
  ProductModel,
  RoundRobinDistributionLogModel,
  RoundRobinRuleModel,
  SalesPlanModel,
  SalesTargetModel,
  SalesVisitModel,
  UserModel,
} from '../../models';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog, sanitizeAuditSnapshot } from '../../middleware/audit';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { sendSuccess } from '../../utils/apiResponse';
import {
  checkDuplicateLead,
  ensureDefaultRoundRobinRule,
  ensureUniqueTaskForLead,
  findEligibleSalesmen,
  generateNextSequenceCode,
  getCrmHierarchyUserIds,
  getTodayDateIso,
  MANAGER_CRM_ROLES,
  pickNextRoundRobinSalesman,
  resolveLeadMedium,
} from './crm.service';

export const crmRouter: Router = Router();

function buildDateWindow(range?: string, startDate?: string, endDate?: string) {
  const now = new Date();
  if (startDate || endDate) {
    const out: Record<string, Date> = {};
    if (startDate) out.$gte = new Date(startDate);
    if (endDate) {
      const e = new Date(endDate);
      e.setHours(23, 59, 59, 999);
      out.$lte = e;
    }
    return out;
  }
  if (range === 'TODAY') {
    const s = new Date(now);
    s.setHours(0, 0, 0, 0);
    return { $gte: s };
  }
  if (range === 'WEEK') {
    const s = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { $gte: s };
  }
  if (range === 'MONTH') {
    const s = new Date(now.getFullYear(), now.getMonth(), 1);
    return { $gte: s };
  }
  return null;
}

// ============================================================================
// Advanced CRM Dashboard & Analytics
// ============================================================================
crmRouter.get(
  '/crm/dashboard',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const scopedUserIds = await getCrmHierarchyUserIds(req.auth!);
      const rangeWindow = buildDateWindow(
        req.query.range ? String(req.query.range) : undefined,
        req.query.startDate ? String(req.query.startDate) : undefined,
        req.query.endDate ? String(req.query.endDate) : undefined,
      );

      const leadFilter: Record<string, unknown> = { isDeleted: false, isArchived: { $ne: true } };
      const taskFilter: Record<string, unknown> = { isDeleted: false };
      const visitFilter: Record<string, unknown> = {};
      const customerFilter: Record<string, unknown> = { isDeleted: false };
      const targetFilter: Record<string, unknown> = {};

      if (scopedUserIds) {
        leadFilter.$or = [{ assignedToId: { $in: scopedUserIds } }, { createdById: { $in: scopedUserIds } }];
        taskFilter.assignedToId = { $in: scopedUserIds };
        visitFilter.salesOfficerId = { $in: scopedUserIds };
        customerFilter.$or = [
          { assignedSalesmanId: { $in: scopedUserIds } },
          { customerType: 'ECOMMERCE' },
        ];
        targetFilter.salesOfficerId = { $in: scopedUserIds };
      }

      if (rangeWindow) {
        leadFilter.createdAt = rangeWindow;
        taskFilter.dueDate = rangeWindow;
        visitFilter.visitDate = rangeWindow;
      }

      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const endOfToday = new Date();
      endOfToday.setHours(23, 59, 59, 999);
      const inSevenDays = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      // Sync overdue status on open past-due tasks cleanly
      await CrmTaskModel.updateMany(
        {
          isDeleted: false,
          status: { $in: ['NEW', 'PENDING', 'IN_PROGRESS'] },
          dueDate: { $lt: startOfToday },
        },
        { $set: { status: 'OVERDUE' } },
      );

      const [
        rule,
        leads,
        customers,
        tasks,
        visits,
        targets,
        recentAssignments,
        salesUsers,
      ] = await Promise.all([
        ensureDefaultRoundRobinRule(),
        LeadModel.find(leadFilter).populate('assignedToId', 'name email').sort({ createdAt: -1 }).lean(),
        CustomerModel.find(customerFilter).lean(),
        CrmTaskModel.find(taskFilter).populate('assignedToId', 'name').lean(),
        SalesVisitModel.find(visitFilter).populate('salesOfficerId', 'name').sort({ visitDate: -1 }).lean(),
        SalesTargetModel.find(targetFilter).populate('salesOfficerId', 'name').lean(),
        RoundRobinDistributionLogModel.find().sort({ createdAt: -1 }).limit(10).lean(),
        UserModel.find({
          isDeleted: false,
          isActive: true,
          roleCode: {
            $in: [
              ROLES.TELECALLER,
              ROLES.SALESMAN,
              ROLES.SALES_OFFICER,
              ROLES.SALES_MANAGER,
              ROLES.AREA_MANAGER,
              ROLES.TERRITORY_MANAGER,
              ROLES.CRM_MANAGER,
              ROLES.REGIONAL_MANAGER,
            ],
          },
        })
          .select('name email region roleCode')
          .lean(),
      ]);

      const totalLeads = leads.length;
      const newLeads = leads.filter((l) => l.stage === 'NEW').length;
      const assignedLeads = leads.filter((l) => Boolean(l.assignedToId)).length;
      const unassignedLeads = leads.filter((l) => !l.assignedToId || l.stage === 'UNASSIGNED').length;
      const convertedLeads = leads.filter((l) => l.stage === 'WON').length;
      const lostLeads = leads.filter((l) => l.stage === 'LOST').length;
      const activeLeads = leads.filter((l) => !['WON', 'LOST'].includes(String(l.stage))).length;

      const totalCustomers = customers.length;
      const activeCustomers = customers.filter((c) => c.customerStatus !== 'INACTIVE' && c.isActive).length;

      const todaysTasks = tasks.filter((t) => {
        const d = new Date(t.dueDate);
        return d >= startOfToday && d <= endOfToday;
      }).length;
      const pendingTasks = tasks.filter((t) => ['NEW', 'PENDING', 'IN_PROGRESS'].includes(t.status)).length;
      const overdueTasks = tasks.filter((t) => t.status === 'OVERDUE').length;
      const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;

      const todaysVisits = visits.filter((v) => {
        const d = new Date(v.visitDate);
        return d >= startOfToday && d <= endOfToday;
      }).length;

      const upcomingFollowUpsList = leads
        .filter(
          (l) =>
            l.nextFollowUpDate &&
            new Date(l.nextFollowUpDate) >= startOfToday &&
            new Date(l.nextFollowUpDate) <= inSevenDays &&
            !['WON', 'LOST'].includes(String(l.stage)),
        )
        .slice(0, 8)
        .map((l) => ({
          ...l,
          assignedToName:
            typeof l.assignedToId === 'object' && l.assignedToId && 'name' in l.assignedToId
              ? (l.assignedToId as { name: string }).name
              : undefined,
        }));

      const salesTarget = targets.reduce((sum, t) => sum + (t.targetRevenue || 0), 0);
      const salesAchievement = targets.reduce((sum, t) => sum + (t.achievedRevenue || 0), 0);

      const stageOrder: Array<{ key: string; label: string; isActive?: boolean }> = rule.pipelineStages?.length
        ? rule.pipelineStages
        : [{ key: 'NEW', label: 'NEW' }, { key: 'WON', label: 'WON' }, { key: 'LOST', label: 'LOST' }];

      const leadStatusBreakdown = stageOrder
        .filter((s) => s.isActive !== false)
        .map((st) => {
          const matched = leads.filter((l) => l.stage === st.key);
          const value = matched.reduce(
            (sum, l) => sum + (l.estimatedBusinessValue || l.estimatedMonthlyOrderValue || 0),
            0,
          );
          return { stage: st.key, label: st.label, count: matched.length, value };
        });

      const sourceMap = new Map<string, number>();
      for (const l of leads) {
        sourceMap.set(String(l.source || 'OTHER'), (sourceMap.get(String(l.source || 'OTHER')) || 0) + 1);
      }
      const leadSourceBreakdown = Array.from(sourceMap.entries()).map(([source, count]) => ({
        source,
        count,
      }));

      const salesmanPerformance = salesUsers
        .filter((u) => !scopedUserIds || scopedUserIds.includes(String(u._id)))
        .map((u) => {
          const uid = String(u._id);
          const uLeads = leads.filter((l) => {
            const aid =
              typeof l.assignedToId === 'object' && l.assignedToId && '_id' in l.assignedToId
                ? String((l.assignedToId as { _id: unknown })._id)
                : l.assignedToId
                  ? String(l.assignedToId)
                  : '';
            return aid === uid;
          });
          const uConverted = uLeads.filter((l) => l.stage === 'WON').length;
          const uTasks = tasks.filter((t) => {
            const aid =
              typeof t.assignedToId === 'object' && t.assignedToId && '_id' in t.assignedToId
                ? String((t.assignedToId as { _id: unknown })._id)
                : String(t.assignedToId || '');
            return aid === uid;
          });
          const uVisits = visits.filter((v) => {
            const aid =
              typeof v.salesOfficerId === 'object' && v.salesOfficerId && '_id' in v.salesOfficerId
                ? String((v.salesOfficerId as { _id: unknown })._id)
                : String(v.salesOfficerId || '');
            return aid === uid;
          });
          const uTargets = targets.filter((t) => {
            const aid =
              typeof t.salesOfficerId === 'object' && t.salesOfficerId && '_id' in t.salesOfficerId
                ? String((t.salesOfficerId as { _id: unknown })._id)
                : String(t.salesOfficerId || '');
            return aid === uid;
          });

          return {
            userId: uid,
            name: u.name,
            totalLeads: uLeads.length,
            convertedLeads: uConverted,
            conversionRate: uLeads.length > 0 ? Math.round((uConverted / uLeads.length) * 100) : 0,
            completedTasks: uTasks.filter((t) => t.status === 'COMPLETED').length,
            overdueTasks: uTasks.filter((t) => t.status === 'OVERDUE').length,
            visitsCount: uVisits.length,
            targetRevenue: uTargets.reduce((s, t) => s + (t.targetRevenue || 0), 0),
            achievedRevenue: uTargets.reduce((s, t) => s + (t.achievedRevenue || 0), 0),
          };
        });

      const regionMap = new Map<string, { leads: number; converted: number; customers: number }>();
      for (const l of leads) {
        const reg = l.region || l.state || 'Unassigned Region';
        const cur = regionMap.get(reg) || { leads: 0, converted: 0, customers: 0 };
        cur.leads += 1;
        if (l.stage === 'WON') cur.converted += 1;
        regionMap.set(reg, cur);
      }
      for (const c of customers) {
        const reg = c.region || c.state || 'Direct / Online';
        const cur = regionMap.get(reg) || { leads: 0, converted: 0, customers: 0 };
        cur.customers += 1;
        regionMap.set(reg, cur);
      }
      const regionPerformance = Array.from(regionMap.entries()).map(([region, stats]) => ({
        region,
        ...stats,
      }));

      const recentActivities = [
        ...leads.slice(0, 4).map((l) => ({
          id: `lead-${l._id}`,
          kind: 'LEAD',
          title: `Lead ${l.leadNumber || ''} (${l.name}) — ${l.stage}`,
          actor:
            typeof l.assignedToId === 'object' && l.assignedToId && 'name' in l.assignedToId
              ? (l.assignedToId as { name: string }).name
              : 'Unassigned',
          createdAt: (l as { updatedAt?: string; createdAt?: string }).updatedAt || (l as { createdAt?: string }).createdAt,
        })),
        ...visits.slice(0, 4).map((v) => ({
          id: `visit-${v._id}`,
          kind: 'VISIT',
          title: `Visit: ${v.customerName} (${v.status})`,
          actor:
            typeof v.salesOfficerId === 'object' && v.salesOfficerId && 'name' in v.salesOfficerId
              ? (v.salesOfficerId as { name: string }).name
              : undefined,
          createdAt: v.visitDate,
        })),
      ]
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 8);

      // Monthly lead generation stats (trailing 12 months)
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthBuckets = new Map<string, { month: string; label: string; total: number; confirmed: number; unassigned: number }>();
      const refNow = new Date();
      for (let i = 11; i >= 0; i -= 1) {
        const dt = new Date(refNow.getFullYear(), refNow.getMonth() - i, 1);
        const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        monthBuckets.set(ym, {
          month: ym,
          label: `${monthNames[dt.getMonth()]} ${String(dt.getFullYear()).slice(-2)}`,
          total: 0,
          confirmed: 0,
          unassigned: 0,
        });
      }
      const stateBuckets = new Map<string, { state: string; count: number; confirmed: number }>();
      const telecallerTaskMap = new Map<
        string,
        { userId: string; name: string; stage: string; pending: number; overdue: number; inProgress: number; completed: number; total: number }
      >();

      const leadStageById = new Map(leads.map((l) => [String(l._id), String(l.stage || 'NEW')]));

      for (const l of leads) {
        const cd = new Date((l as { createdAt?: string | Date }).createdAt || Date.now());
        const ym = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, '0')}`;
        const mb = monthBuckets.get(ym);
        if (mb) {
          mb.total += 1;
          if (['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage))) mb.confirmed += 1;
          if (!l.assignedToId) mb.unassigned += 1;
        }
        const stName = (l.state || l.region || 'Unspecified').trim();
        const sb = stateBuckets.get(stName) || { state: stName, count: 0, confirmed: 0 };
        sb.count += 1;
        if (['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage))) sb.confirmed += 1;
        stateBuckets.set(stName, sb);
      }

      for (const t of tasks) {
        const assigneeObj = t.assignedToId as unknown as { _id?: unknown; name?: string } | null;
        const uid = assigneeObj && '_id' in assigneeObj ? String(assigneeObj._id) : String(t.assignedToId || 'unassigned');
        const uname = assigneeObj?.name || 'Unassigned';
        const lStage = t.leadId ? leadStageById.get(String(t.leadId)) || t.stageAtCreation || 'ASSIGNED' : t.stageAtCreation || 'GENERAL';
        const key = `${uid}__${lStage}`;
        const row = telecallerTaskMap.get(key) || {
          userId: uid,
          name: uname,
          stage: lStage,
          pending: 0,
          overdue: 0,
          inProgress: 0,
          completed: 0,
          total: 0,
        };
        if (t.status === 'OVERDUE') row.overdue += 1;
        else if (t.status === 'IN_PROGRESS') row.inProgress += 1;
        else if (t.status === 'COMPLETED') row.completed += 1;
        else row.pending += 1;
        row.total += 1;
        telecallerTaskMap.set(key, row);
      }

      return sendSuccess(res, {
        summary: {
          totalLeads,
          newLeads,
          assignedLeads,
          unassignedLeads,
          activeLeads,
          convertedLeads,
          lostLeads,
          totalCustomers,
          activeCustomers,
          todaysTasks,
          pendingTasks,
          overdueTasks,
          completedTasks,
          todaysVisits,
          upcomingFollowUps: upcomingFollowUpsList.length,
          salesTarget,
          salesAchievement,
        },
        leadStatusBreakdown,
        leadSourceBreakdown,
        monthlyLeadStats: Array.from(monthBuckets.values()),
        stateBreakdown: Array.from(stateBuckets.values()).sort((a, b) => b.count - a.count),
        telecallerTaskBreakdown: Array.from(telecallerTaskMap.values()).sort((a, b) => b.total - a.total),
        salesmanPerformance,
        regionPerformance,
        recentAssignments,
        upcomingFollowUpsList,
        recentActivities,
      });
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Customers (Unified E-Commerce + CRM Customers)
// ============================================================================
crmRouter.get(
  '/customers',
  authenticate,
  requirePermission(MODULES.CUSTOMERS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = { isDeleted: false };
      const scopedUserIds = await getCrmHierarchyUserIds(req.auth!);
      if (scopedUserIds) {
        filter.$or = [
          { assignedSalesmanId: { $in: scopedUserIds } },
          { customerType: 'ECOMMERCE' },
        ];
      }
      if (req.query.status === 'ACTIVE') filter.isActive = true;
      if (req.query.status === 'INACTIVE') filter.isActive = false;
      if (req.query.status === 'VERIFIED') filter.emailVerified = true;
      if (req.query.customerType) filter.customerType = req.query.customerType;
      if (req.query.customerStatus) filter.customerStatus = req.query.customerStatus;
      if (req.query.region) filter.region = new RegExp(String(req.query.region), 'i');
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
        filter.$and = [
          ...(Array.isArray(filter.$and) ? (filter.$and as Record<string, unknown>[]) : []),
          { $or: [{ name: rx }, { companyName: rx }, { customerCode: rx }, { username: rx }, { email: rx }, { phone: rx }] },
        ];
      }
      const [customers, total] = await Promise.all([
        CustomerModel.find(filter)
          .populate('assignedSalesmanId', 'name')
          .populate('accountManagerId', 'name')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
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
        const salesman = c.assignedSalesmanId as unknown as { _id?: unknown; name?: string } | null;
        const accMgr = c.accountManagerId as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...c,
          assignedSalesmanId: salesman && '_id' in salesman ? String(salesman._id) : c.assignedSalesmanId,
          assignedSalesmanName: salesman && 'name' in salesman ? salesman.name : undefined,
          accountManagerId: accMgr && '_id' in accMgr ? String(accMgr._id) : c.accountManagerId,
          accountManagerName: accMgr && 'name' in accMgr ? accMgr.name : undefined,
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

crmRouter.get(
  '/crm/customers/:id',
  authenticate,
  requirePermission(MODULES.CUSTOMERS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const customer = await CustomerModel.findOne({ _id: req.params.id, isDeleted: false })
        .populate('assignedSalesmanId', 'name email')
        .populate('accountManagerId', 'name email')
        .lean();
      if (!customer) return next(new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND'));

      const [sourceLead, tasks, visits, orders] = await Promise.all([
        customer.sourceLeadId ? LeadModel.findById(customer.sourceLeadId).lean() : Promise.resolve(null),
        CrmTaskModel.find({ customerId: customer._id, isDeleted: false }).populate('assignedToId', 'name').sort({ dueDate: 1 }).lean(),
        SalesVisitModel.find({ customerId: customer._id }).populate('salesOfficerId', 'name').sort({ visitDate: -1 }).lean(),
        OrderModel.find({ customerId: customer._id, isDeleted: false }).sort({ createdAt: -1 }).limit(20).lean(),
      ]);

      return sendSuccess(res, { customer, sourceLead, tasks, visits, orders });
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/customers',
  authenticate,
  requirePermission(MODULES.CUSTOMERS, PERMISSION_ACTIONS.CREATE),
  validateBody(crmCustomerSchema),
  async (req, res, next) => {
    try {
      const existing = await CustomerModel.findOne({
        isDeleted: false,
        $or: [{ email: req.body.email.toLowerCase() }, { phone: req.body.phone.trim() }],
      }).lean();
      if (existing) {
        return next(new AppError('A customer with this email or mobile number already exists', 409, 'DUPLICATE_CUSTOMER'));
      }
      const customerCode = await generateNextSequenceCode('CUS', CustomerModel, 'customerCode');
      const created = await CustomerModel.create({
        ...req.body,
        customerCode,
        email: req.body.email.toLowerCase(),
        assignedSalesmanId: req.body.assignedSalesmanId || req.auth!.userId,
        accountManagerId: req.body.accountManagerId || undefined,
      });
      await recordAuditLog({
        req,
        action: 'CREATE_CRM_CUSTOMER',
        module: MODULES.CUSTOMERS,
        entityType: 'Customer',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Customer created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/crm/customers/:id',
  authenticate,
  requirePermission(MODULES.CUSTOMERS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const existing = await CustomerModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND'));

      const updated = await CustomerModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        req.body,
        { new: true },
      ).lean();
      if (!updated) return next(new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND'));

      const prevFields: Record<string, unknown> = {};
      for (const k of Object.keys(req.body || {})) {
        prevFields[k] = (existing as Record<string, unknown>)[k];
      }
      await recordAuditLog({
        req,
        action: 'UPDATE_CUSTOMER',
        module: MODULES.CUSTOMERS,
        entityType: 'Customer',
        entityId: String(updated._id),
        entityLabel: `${updated.name}${updated.customerCode ? ` (${updated.customerCode})` : ''}`,
        summary: `Updated customer ${updated.name}`,
        previousState: prevFields,
        nextState: req.body,
      });
      return sendSuccess(res, updated, 'Customer updated');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.delete(
  '/crm/customers/:id',
  authenticate,
  requirePermission(MODULES.CUSTOMERS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const existing = await CustomerModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND'));

      await CustomerModel.updateOne(
        { _id: existing._id },
        { $set: { isDeleted: true, isActive: false, customerStatus: 'INACTIVE' } },
      );

      await recordAuditLog({
        req,
        action: 'DELETE_CUSTOMER',
        module: MODULES.CUSTOMERS,
        entityType: 'Customer',
        entityId: String(existing._id),
        entityLabel: `${existing.name}${existing.customerCode ? ` (${existing.customerCode})` : ` (${existing.phone})`}`,
        summary: `Deleted customer ${existing.name} (${existing.email})`,
        reversible: true,
        previousState: sanitizeAuditSnapshot(existing),
      });

      return sendSuccess(res, null, 'Customer deleted');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/customers/:id/notes',
  authenticate,
  requirePermission(MODULES.CUSTOMERS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const text = String(req.body.text || '').trim();
      if (!text) return next(new AppError('Note text is required', 400, 'NOTE_REQUIRED'));
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const updated = await CustomerModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        {
          $push: { notesList: { text, authorId: req.auth!.userId, authorName: actor?.name || 'Admin', createdAt: new Date() } },
          $set: { lastContactDate: new Date() },
        },
        { new: true },
      ).lean();
      if (!updated) return next(new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND'));
      return sendSuccess(res, updated, 'Customer note added');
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
// Leads: CRUD, Bulk Operations, Round-Robin Auto-Assign, Conversion & History
// ============================================================================
crmRouter.get(
  '/leads',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = {
        isDeleted: false,
        isArchived: req.query.archived === 'true' ? true : { $ne: true },
      };

      const scopedUserIds = await getCrmHierarchyUserIds(req.auth!);
      if (scopedUserIds) {
        if (req.auth!.roleCode === ROLES.TELECALLER) {
          filter.$or = [
            { assignedToId: { $in: scopedUserIds } },
            { telecallerId: { $in: scopedUserIds } },
            { ownerId: { $in: scopedUserIds } },
            { createdById: { $in: scopedUserIds } },
            { assignedToId: { $exists: false } },
            { assignedToId: null },
          ];
        } else if (MANAGER_CRM_ROLES.has(req.auth!.roleCode)) {
          filter.$or = [
            { assignedToId: { $in: scopedUserIds } },
            { createdById: { $in: scopedUserIds } },
            { fieldSalesId: { $in: scopedUserIds } },
            { transferredToSales: true },
            { stage: { $in: ['CONFIRMED', 'WON', 'TRANSFERRED_TO_SALES'] } },
          ];
        } else {
          filter.$or = [
            { assignedToId: { $in: scopedUserIds } },
            { fieldSalesId: { $in: scopedUserIds } },
            { createdById: { $in: scopedUserIds } },
          ];
        }
      }

      if (req.query.stage) filter.stage = req.query.stage;
      if (req.query.priority) filter.priority = req.query.priority;
      if (req.query.source) filter.source = req.query.source;
      if (req.query.medium) filter.medium = req.query.medium;
      if (req.query.telecallerId) filter.telecallerId = req.query.telecallerId;
      if (req.query.fieldSalesId) filter.fieldSalesId = req.query.fieldSalesId;
      if (req.query.region) filter.region = new RegExp(String(req.query.region), 'i');
      if (req.query.city) filter.city = new RegExp(String(req.query.city), 'i');
      if (req.query.state) filter.state = new RegExp(String(req.query.state), 'i');
      if (req.query.territory) filter.territory = new RegExp(String(req.query.territory), 'i');
      if (req.query.productInterest) filter.productInterest = new RegExp(String(req.query.productInterest), 'i');
      if (req.query.salesQueue === 'true') {
        filter.$and = [
          ...(Array.isArray(filter.$and) ? (filter.$and as Record<string, unknown>[]) : []),
          {
            $or: [
              { transferredToSales: true },
              { stage: { $in: ['CONFIRMED', 'WON', 'TRANSFERRED_TO_SALES'] } },
            ],
          },
        ];
      }
      if (req.query.startDate || req.query.endDate) {
        const range: Record<string, Date> = {};
        if (req.query.startDate) range.$gte = new Date(String(req.query.startDate));
        if (req.query.endDate) {
          const end = new Date(String(req.query.endDate));
          end.setHours(23, 59, 59, 999);
          range.$lte = end;
        }
        filter.createdAt = range;
      }
      if (req.query.unassigned === 'true') {
        filter.$and = [
          ...(Array.isArray(filter.$and) ? (filter.$and as Record<string, unknown>[]) : []),
          { $or: [{ assignedToId: { $exists: false } }, { assignedToId: null }, { stage: { $in: ['NEW', 'UNASSIGNED'] } }] },
        ];
      } else if (req.query.assignedToId) {
        filter.assignedToId = req.query.assignedToId;
      }
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$and = [
          ...(Array.isArray(filter.$and) ? (filter.$and as Record<string, unknown>[]) : []),
          {
            $or: [
              { leadNumber: rx },
              { name: rx },
              { companyName: rx },
              { farmOrBusinessName: rx },
              { phone: rx },
              { email: rx },
              { city: rx },
              { state: rx },
              { territory: rx },
              { productInterest: rx },
            ],
          },
        ];
      }

      const [leads, total] = await Promise.all([
        LeadModel.find(filter)
          .populate('assignedToId', 'name email roleCode')
          .populate('ownerId', 'name email')
          .populate('telecallerId', 'name email')
          .populate('fieldSalesId', 'name email')
          .populate('salesManagerId', 'name')
          .populate('assignedManagerId', 'name')
          .populate('createdById', 'name')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        LeadModel.countDocuments(filter),
      ]);

      const leadIds = leads.map((l) => l._id);
      const uniqueTasks = await CrmTaskModel.find({ leadId: { $in: leadIds }, isDeleted: false })
        .select('_id taskNumber leadId')
        .lean();
      const taskByLeadId = new Map(uniqueTasks.map((t) => [String(t.leadId), t]));

      const mapped = leads.map((l) => {
        const assignee = l.assignedToId as unknown as { _id?: unknown; name?: string } | null;
        const owner = l.ownerId as unknown as { _id?: unknown; name?: string } | null;
        const tele = l.telecallerId as unknown as { _id?: unknown; name?: string } | null;
        const fsales = l.fieldSalesId as unknown as { _id?: unknown; name?: string } | null;
        const smgr = l.salesManagerId as unknown as { _id?: unknown; name?: string } | null;
        const mgr = l.assignedManagerId as unknown as { _id?: unknown; name?: string } | null;
        const creator = l.createdById as unknown as { _id?: unknown; name?: string } | null;
        const tDoc = taskByLeadId.get(String(l._id));
        return {
          ...l,
          medium: l.medium || resolveLeadMedium(l.source),
          assignedToId: assignee && '_id' in assignee ? String(assignee._id) : l.assignedToId,
          assignedToName: assignee && 'name' in assignee ? assignee.name : undefined,
          ownerId: owner && '_id' in owner ? String(owner._id) : l.ownerId || l.createdById,
          ownerName: owner?.name || creator?.name || 'CRM Manager',
          telecallerId: tele && '_id' in tele ? String(tele._id) : l.telecallerId,
          telecallerName: tele && 'name' in tele ? tele.name : undefined,
          fieldSalesId: fsales && '_id' in fsales ? String(fsales._id) : l.fieldSalesId,
          fieldSalesName: fsales && 'name' in fsales ? fsales.name : undefined,
          salesManagerId: smgr && '_id' in smgr ? String(smgr._id) : l.salesManagerId,
          salesManagerName: smgr && 'name' in smgr ? smgr.name : undefined,
          assignedManagerId: mgr && '_id' in mgr ? String(mgr._id) : l.assignedManagerId,
          assignedManagerName: mgr && 'name' in mgr ? mgr.name : undefined,
          createdByName: creator && 'name' in creator ? creator.name : undefined,
          uniqueTaskId: tDoc ? String(tDoc._id) : undefined,
          uniqueTaskNumber: tDoc?.taskNumber,
        };
      });
      return sendSuccess(res, mapped, 'Leads fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/leads/:id',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const lead = await LeadModel.findOne({ _id: req.params.id, isDeleted: false })
        .populate('assignedToId', 'name email phone')
        .populate('telecallerId', 'name email')
        .populate('fieldSalesId', 'name email')
        .populate('salesManagerId', 'name')
        .populate('assignedManagerId', 'name')
        .populate('createdById', 'name')
        .lean();
      if (!lead) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      const uniqueTask = await CrmTaskModel.findOne({ leadId: lead._id, isDeleted: false })
        .select('_id taskNumber status')
        .lean();
      const assignee = lead.assignedToId as unknown as { _id?: unknown; name?: string } | null;
      const tele = lead.telecallerId as unknown as { _id?: unknown; name?: string } | null;
      const fsales = lead.fieldSalesId as unknown as { _id?: unknown; name?: string } | null;
      const smgr = lead.salesManagerId as unknown as { _id?: unknown; name?: string } | null;
      return sendSuccess(res, {
        ...lead,
        medium: lead.medium || resolveLeadMedium(lead.source),
        assignedToId: assignee && '_id' in assignee ? String(assignee._id) : lead.assignedToId,
        assignedToName: assignee && 'name' in assignee ? assignee.name : undefined,
        telecallerId: tele && '_id' in tele ? String(tele._id) : lead.telecallerId,
        telecallerName: tele && 'name' in tele ? tele.name : undefined,
        fieldSalesId: fsales && '_id' in fsales ? String(fsales._id) : lead.fieldSalesId,
        fieldSalesName: fsales && 'name' in fsales ? fsales.name : undefined,
        salesManagerId: smgr && '_id' in smgr ? String(smgr._id) : lead.salesManagerId,
        salesManagerName: smgr && 'name' in smgr ? smgr.name : undefined,
        uniqueTaskId: uniqueTask ? String(uniqueTask._id) : undefined,
        uniqueTaskNumber: uniqueTask?.taskNumber,
      });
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
      const rule = await ensureDefaultRoundRobinRule();
      const dup = await checkDuplicateLead({
        phone: req.body.phone,
        email: req.body.email,
        preventByPhone: rule.preventDuplicateByPhone,
        preventByEmail: rule.preventDuplicateByEmail,
      });
      if (dup) {
        return next(
          new AppError(
            `Duplicate lead exists (${dup.leadNumber || dup.name} — ${dup.phone})`,
            409,
            'DUPLICATE_LEAD',
          ),
        );
      }

      const actor = await UserModel.findById(req.auth!.userId).select('name roleCode managerId').lean();
      const leadNumber = await generateNextSequenceCode('LD', LeadModel, 'leadNumber');
      const resolvedMedium = resolveLeadMedium(req.body.source, req.body.medium);

      let assignedToId: string | undefined = req.body.assignedToId || undefined;
      let assignedMethod: 'ROUND_ROBIN' | 'MANUAL' | 'SELF' = 'MANUAL';
      let assignedToName: string | undefined;
      let targetRoleCode: string | undefined;

      if (!assignedToId) {
        const shouldAutoAssign = req.body.useAutoAssign === true;

        if (shouldAutoAssign) {
          const candidates = await findEligibleSalesmen({
            rule,
            leadLocation: {
              region: req.body.region,
              area: req.body.area,
              territory: req.body.territory,
            },
            teamScope: 'TELECALLER',
          });
          const picked = await pickNextRoundRobinSalesman(String(rule._id), candidates);
          if (picked) {
            assignedToId = picked.userId;
            assignedToName = picked.name;
            assignedMethod = 'ROUND_ROBIN';
            targetRoleCode = ROLES.TELECALLER;
          }
        } else if (actor?.roleCode === ROLES.TELECALLER) {
          assignedToId = req.auth!.userId;
          assignedToName = actor.name;
          assignedMethod = 'SELF';
          targetRoleCode = ROLES.TELECALLER;
        }
      } else {
        const target = await UserModel.findById(assignedToId).select('name roleCode').lean();
        assignedToName = target?.name;
        targetRoleCode = target?.roleCode;
      }

      const initialStage =
        req.body.stage && req.body.stage !== 'NEW'
          ? req.body.stage
          : assignedToId
            ? 'ASSIGNED'
            : 'NEW';

      const isFieldRole =
        targetRoleCode === ROLES.SALESMAN ||
        targetRoleCode === ROLES.SALES_OFFICER ||
        targetRoleCode === ROLES.TERRITORY_MANAGER;

      const created = await LeadModel.create({
        ...req.body,
        medium: resolvedMedium,
        leadNumber,
        stage: initialStage,
        ownerId: req.body.ownerId || req.auth!.userId,
        assignedToId: assignedToId || undefined,
        telecallerId: assignedToId && !isFieldRole ? assignedToId : undefined,
        fieldSalesId: assignedToId && isFieldRole ? assignedToId : undefined,
        assignedManagerId: req.body.assignedManagerId || actor?.managerId || undefined,
        createdById: req.auth!.userId,
        statusHistory: [
          {
            toStage: initialStage,
            changedById: req.auth!.userId,
            changedByName: actor?.name || 'System',
            note: assignedToId
              ? `Lead created & assigned via ${assignedMethod}`
              : 'Lead entered in New stage',
            timestamp: new Date(),
          },
        ],
        assignmentHistory: assignedToId
          ? [
              {
                toUserId: assignedToId,
                toUserName: assignedToName || 'Telecaller',
                method: assignedMethod,
                assignedById: req.auth!.userId,
                assignedByName: actor?.name || 'System',
                reason:
                  assignedMethod === 'ROUND_ROBIN'
                    ? 'Auto-Assigned to Telecaller'
                    : 'Lead Creation Assignment',
                timestamp: new Date(),
              },
            ]
          : [],
      });

      const uniqueTask = await ensureUniqueTaskForLead({
        lead: created,
        actorId: req.auth!.userId,
        actorName: actor?.name || 'CRM System',
        note: `Unique follow-up task initialized for ${leadNumber}`,
      });

      if (assignedToId) {
        if (assignedMethod === 'ROUND_ROBIN') {
          await RoundRobinDistributionLogModel.create({
            mode: 'ROUND_ROBIN',
            leadIds: [created._id],
            leadCount: 1,
            employeeBreakdown: [
              {
                userId: assignedToId,
                name: assignedToName || 'Telecaller',
                email: '',
                count: 1,
              },
            ],
            triggeredById: req.auth!.userId,
            triggeredByName: actor?.name || 'Auto Engine',
            ruleName: rule.name,
          });
        }
        await NotificationModel.create({
          recipientId: assignedToId,
          title: `New Lead Assigned: ${leadNumber}`,
          message: `${created.name} (${created.phone}) assigned to you.`,
          category: 'CRM',
          actionUrl: `/crm?tab=TASKS&leadId=${created._id}`,
        });
      }

      return sendSuccess(
        res,
        {
          ...created.toObject(),
          assignedToName,
          telecallerName: !isFieldRole ? assignedToName : undefined,
          fieldSalesName: isFieldRole ? assignedToName : undefined,
          uniqueTaskId: uniqueTask ? String(uniqueTask._id) : undefined,
          uniqueTaskNumber: uniqueTask?.taskNumber,
        },
        'Lead created',
        201,
      );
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
      const existing = await LeadModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!existing) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));

      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const prevStage = existing.stage;
      const nextStage = req.body.stage || prevStage;

      if (req.body.stage && req.body.stage !== prevStage) {
        existing.statusHistory.push({
          fromStage: String(prevStage),
          toStage: String(nextStage),
          changedById: req.auth!.userId as any,
          changedByName: actor?.name || 'User',
          note: req.body.stageNote || `Stage updated to ${nextStage}`,
          timestamp: new Date(),
        });
        if (['CONFIRMED', 'WON', 'TRANSFERRED_TO_SALES'].includes(String(nextStage))) {
          existing.confirmedAt = existing.confirmedAt || new Date();
          existing.successDate = existing.successDate || new Date();
          existing.transferredToSales = true;
        } else if (['LOST', 'NOT_MATURED'].includes(String(nextStage))) {
          existing.failureDate = existing.failureDate || new Date();
        }
      }

      const prevAssignee = existing.assignedToId ? String(existing.assignedToId) : undefined;
      if (req.body.assignedToId && String(req.body.assignedToId) !== prevAssignee) {
        const target = await UserModel.findById(req.body.assignedToId).select('name roleCode').lean();
        if (target?.roleCode === ROLES.TELECALLER) {
          existing.telecallerId = req.body.assignedToId;
        } else if (
          target?.roleCode === ROLES.SALESMAN ||
          target?.roleCode === ROLES.SALES_OFFICER ||
          target?.roleCode === ROLES.TERRITORY_MANAGER
        ) {
          existing.fieldSalesId = req.body.assignedToId;
          existing.transferredToSales = true;
          existing.transferredToSalesAt = existing.transferredToSalesAt || new Date();
        }
        existing.assignmentHistory.push({
          fromUserId: prevAssignee as any,
          toUserId: req.body.assignedToId,
          toUserName: target?.name || 'Team Member',
          method: 'MANUAL',
          assignedById: req.auth!.userId as any,
          assignedByName: actor?.name || 'Manager',
          reason: req.body.assignReason || 'Manual Reassignment',
          timestamp: new Date(),
        });
        await NotificationModel.create({
          recipientId: req.body.assignedToId,
          title: `Lead Assigned: ${existing.leadNumber || existing.name}`,
          message: `${existing.name} (${existing.phone}) was assigned to you.`,
          category: 'CRM',
          actionUrl: `/crm?tab=TASKS&leadId=${existing._id}`,
        });
      }

      Object.assign(existing, req.body);
      await existing.save();

      await ensureUniqueTaskForLead({
        lead: existing,
        actorId: req.auth!.userId,
        actorName: actor?.name || 'User',
        note: req.body.stageNote || `Lead stage is now ${existing.stage}`,
      });

      await recordAuditLog({
        req,
        action: 'UPDATE_LEAD',
        module: MODULES.LEADS,
        entityType: 'Lead',
        entityId: String(existing._id),
        entityLabel: `${existing.name}${existing.leadNumber ? ` (${existing.leadNumber})` : ''}`,
        summary: `Updated lead ${existing.name} (${prevStage} -> ${existing.stage})`,
        previousState: { stage: prevStage },
        nextState: { stage: existing.stage },
        metadata: { fromStage: prevStage, toStage: existing.stage },
      });

      return sendSuccess(res, existing, 'Lead updated');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.delete(
  '/leads/:id',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const archiveOnly = req.query.archive === 'true';
      const existing = await LeadModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));

      const updated = await LeadModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        archiveOnly ? { isArchived: true } : { isDeleted: true },
        { new: true },
      );
      if (!updated) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      await recordAuditLog({
        req,
        action: archiveOnly ? 'ARCHIVE_LEAD' : 'DELETE_LEAD',
        module: MODULES.LEADS,
        entityType: 'Lead',
        entityId: String(updated._id),
        entityLabel: `${existing.name}${existing.leadNumber ? ` (${existing.leadNumber})` : ` (${existing.phone})`}`,
        summary: `${archiveOnly ? 'Archived' : 'Deleted'} lead ${existing.name}`,
        reversible: true,
        previousState: sanitizeAuditSnapshot(existing),
      });
      return sendSuccess(res, null, archiveOnly ? 'Lead archived' : 'Lead deleted');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/leads/:id/notes',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const text = String(req.body.text || '').trim();
      if (!text) return next(new AppError('Note text is required', 400, 'NOTE_REQUIRED'));
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const updated = await LeadModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        {
          $push: {
            notesList: {
              text,
              authorId: req.auth!.userId,
              authorName: actor?.name || 'User',
              createdAt: new Date(),
            },
          },
        },
        { new: true },
      ).lean();
      if (!updated) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      return sendSuccess(res, updated, 'Lead note added');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/leads/:id/call-logs',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const updated = await LeadModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        {
          $push: {
            callLogs: {
              direction: req.body.direction === 'INCOMING' ? 'INCOMING' : 'OUTGOING',
              outcome: String(req.body.outcome || 'Connected'),
              durationSec: Number(req.body.durationSec) || 0,
              notes: req.body.notes ? String(req.body.notes) : undefined,
              loggedById: req.auth!.userId,
              loggedByName: actor?.name || 'User',
              loggedAt: new Date(),
            },
          },
        },
        { new: true },
      ).lean();
      if (!updated) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      return sendSuccess(res, updated, 'Call log recorded');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/leads/:id/assign',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const { assignedToId, reason, assignToSales, stage } = req.body;
      if (!assignedToId) return next(new AppError('Target team member is required', 400, 'ASSIGNEE_REQUIRED'));

      if (req.auth!.roleCode === ROLES.TELECALLER && String(assignedToId) !== String(req.auth!.userId)) {
        return next(
          new AppError(
            'Telecallers can only assign leads to themselves one by one. CRM Manager handles team-wide assignment.',
            403,
            'TELECALLER_SELF_ASSIGN_ONLY',
          ),
        );
      }

      const [lead, targetUser, actor] = await Promise.all([
        LeadModel.findOne({ _id: req.params.id, isDeleted: false }),
        UserModel.findOne({ _id: assignedToId, isDeleted: false, isActive: true }).select('name email roleCode').lean(),
        UserModel.findById(req.auth!.userId).select('name roleCode').lean(),
      ]);
      if (!lead) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      if (!targetUser) return next(new AppError('Team member not found or inactive', 404, 'ASSIGNEE_INACTIVE'));

      const isFieldSalesTarget =
        assignToSales === true ||
        [ROLES.SALESMAN, ROLES.SALES_OFFICER, ROLES.TERRITORY_MANAGER, ROLES.AREA_MANAGER].includes(
          targetUser.roleCode as any,
        );

      const prevId = lead.assignedToId ? String(lead.assignedToId) : undefined;
      if (prevId !== String(assignedToId)) {
        lead.assignmentHistory.push({
          fromUserId: prevId as any,
          toUserId: assignedToId,
          toUserName: targetUser.name,
          method: 'MANUAL',
          assignedById: req.auth!.userId as any,
          assignedByName: actor?.name || 'Manager',
          reason:
            reason ||
            (isFieldSalesTarget ? 'Assigned to Field Sales' : 'Assigned to Telecaller'),
          timestamp: new Date(),
        });
      }
      lead.assignedToId = assignedToId;
      if (req.auth!.roleCode === ROLES.TELECALLER || !lead.ownerId) {
        lead.ownerId = (req.auth!.roleCode === ROLES.TELECALLER ? assignedToId : req.auth!.userId) as any;
      }
      if (isFieldSalesTarget) {
        lead.fieldSalesId = assignedToId;
        lead.salesManagerId = req.auth!.userId as any;
        lead.transferredToSales = true;
        lead.transferredToSalesAt = new Date();
        lead.confirmedAt = lead.confirmedAt || new Date();
        lead.successDate = lead.successDate || new Date();
      } else {
        lead.telecallerId = assignedToId;
      }

      if (stage) {
        if (stage !== lead.stage) {
          lead.statusHistory.push({
            fromStage: String(lead.stage),
            toStage: String(stage),
            changedById: req.auth!.userId as any,
            changedByName: actor?.name || 'Manager',
            note: `Assigned to ${targetUser.name}`,
            timestamp: new Date(),
          });
          lead.stage = stage;
        }
      } else if (isFieldSalesTarget) {
        lead.statusHistory.push({
          fromStage: String(lead.stage),
          toStage: 'TRANSFERRED_TO_SALES',
          changedById: req.auth!.userId as any,
          changedByName: actor?.name || 'Sales Manager',
          note: `Assigned to field salesman ${targetUser.name}`,
          timestamp: new Date(),
        });
        lead.stage = 'TRANSFERRED_TO_SALES';
      } else if (lead.stage === 'NEW' || lead.stage === 'UNASSIGNED') {
        lead.statusHistory.push({
          fromStage: String(lead.stage),
          toStage: 'ASSIGNED',
          changedById: req.auth!.userId as any,
          changedByName: actor?.name || 'Manager',
          note: `Assigned to ${targetUser.name}`,
          timestamp: new Date(),
        });
        lead.stage = 'ASSIGNED';
      }
      await lead.save();

      await ensureUniqueTaskForLead({
        lead,
        actorId: req.auth!.userId,
        actorName: actor?.name || 'Manager',
        note: `Lead assigned to ${targetUser.name}`,
      });

      await RoundRobinDistributionLogModel.create({
        mode: 'MANUAL',
        leadIds: [lead._id],
        leadCount: 1,
        employeeBreakdown: [
          { userId: targetUser._id, name: targetUser.name, email: targetUser.email, count: 1 },
        ],
        triggeredById: req.auth!.userId,
        triggeredByName: actor?.name || 'Manager',
      });

      await NotificationModel.create({
        recipientId: targetUser._id,
        title: `Lead Assigned: ${lead.leadNumber || lead.name}`,
        message: `${lead.name} (${lead.phone}) assigned to you by ${actor?.name || 'Manager'}.`,
        category: 'CRM',
        actionUrl: `/crm?tab=TASKS&leadId=${lead._id}`,
      });

      return sendSuccess(
        res,
        {
          ...lead.toObject(),
          assignedToName: targetUser.name,
          telecallerName: !isFieldSalesTarget ? targetUser.name : undefined,
          fieldSalesName: isFieldSalesTarget ? targetUser.name : undefined,
        },
        'Lead assigned',
      );
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/leads/:id/transfer-sales',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const { fieldSalesId, stage, note } = req.body;
      if (!fieldSalesId) {
        return next(new AppError('Select a Field Salesman to assign', 400, 'FIELD_SALES_REQUIRED'));
      }
      const [lead, salesman, actor] = await Promise.all([
        LeadModel.findOne({ _id: req.params.id, isDeleted: false }),
        UserModel.findOne({ _id: fieldSalesId, isDeleted: false, isActive: true })
          .select('name email roleCode')
          .lean(),
        UserModel.findById(req.auth!.userId).select('name').lean(),
      ]);
      if (!lead) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));
      if (!salesman) return next(new AppError('Field salesman not found or inactive', 404, 'SALESMAN_INACTIVE'));

      const prevStage = lead.stage;
      const nextStage = stage || 'TRANSFERRED_TO_SALES';

      lead.fieldSalesId = fieldSalesId as any;
      lead.salesManagerId = req.auth!.userId as any;
      lead.assignedToId = fieldSalesId as any;
      lead.transferredToSales = true;
      lead.transferredToSalesAt = new Date();
      lead.confirmedAt = lead.confirmedAt || new Date();
      lead.successDate = lead.successDate || new Date();
      lead.stage = nextStage;

      lead.statusHistory.push({
        fromStage: String(prevStage),
        toStage: nextStage,
        changedById: req.auth!.userId as any,
        changedByName: actor?.name || 'Sales Manager',
        note: note || `Assigned to field salesman ${salesman.name}`,
        timestamp: new Date(),
      });
      lead.assignmentHistory.push({
        fromUserId: lead.telecallerId as any,
        toUserId: fieldSalesId as any,
        toUserName: salesman.name,
        method: 'MANUAL',
        assignedById: req.auth!.userId as any,
        assignedByName: actor?.name || 'Sales Manager',
        reason: note || 'Transferred from Telecaller to Field Sales',
        timestamp: new Date(),
      });

      await lead.save();
      await ensureUniqueTaskForLead({
        lead,
        actorId: req.auth!.userId,
        actorName: actor?.name || 'Sales Manager',
        note: `Field Salesman ${salesman.name} assigned`,
      });

      await NotificationModel.create({
        recipientId: salesman._id,
        title: `Field Lead Assigned: ${lead.leadNumber || lead.name}`,
        message: `${lead.name} (${lead.phone}) confirmed by telecaller and assigned to you for field visit.`,
        category: 'CRM',
        actionUrl: `/crm?tab=TASKS&leadId=${lead._id}`,
      });

      return sendSuccess(
        res,
        {
          ...lead.toObject(),
          assignedToName: salesman.name,
          fieldSalesName: salesman.name,
          salesManagerName: actor?.name,
        },
        'Lead assigned to field salesman',
      );
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/crm/leads/:id/task',
  authenticate,
  requirePermission(MODULES.CRM_TASKS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const lead = await LeadModel.findOne({ _id: req.params.id, isDeleted: false })
        .populate('assignedToId', 'name email phone')
        .populate('telecallerId', 'name email')
        .populate('fieldSalesId', 'name email')
        .populate('salesManagerId', 'name')
        .lean();
      if (!lead) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));

      let task = await CrmTaskModel.findOne({ leadId: lead._id, isDeleted: false })
        .populate('assignedToId', 'name email')
        .populate('createdById', 'name')
        .lean();

      if (!task) {
        const created = await ensureUniqueTaskForLead({
          lead,
          actorId: req.auth!.userId,
          actorName: 'CRM Workspace',
        });
        if (created) {
          task = await CrmTaskModel.findById(created._id)
            .populate('assignedToId', 'name email')
            .populate('createdById', 'name')
            .lean();
        }
      }

      const assignee = lead.assignedToId as unknown as { _id?: unknown; name?: string } | null;
      const tele = lead.telecallerId as unknown as { _id?: unknown; name?: string } | null;
      const fsales = lead.fieldSalesId as unknown as { _id?: unknown; name?: string } | null;
      const smgr = lead.salesManagerId as unknown as { _id?: unknown; name?: string } | null;
      const taskAssignee = task?.assignedToId as unknown as { _id?: unknown; name?: string } | null;

      return sendSuccess(res, {
        lead: {
          ...lead,
          medium: lead.medium || resolveLeadMedium(lead.source),
          assignedToId: assignee && '_id' in assignee ? String(assignee._id) : lead.assignedToId,
          assignedToName: assignee?.name,
          telecallerId: tele && '_id' in tele ? String(tele._id) : lead.telecallerId,
          telecallerName: tele?.name,
          fieldSalesId: fsales && '_id' in fsales ? String(fsales._id) : lead.fieldSalesId,
          fieldSalesName: fsales?.name,
          salesManagerId: smgr && '_id' in smgr ? String(smgr._id) : lead.salesManagerId,
          salesManagerName: smgr?.name,
        },
        task: task
          ? {
              ...task,
              leadId: String(lead._id),
              leadNumber: lead.leadNumber,
              leadName: lead.name,
              assignedToId:
                taskAssignee && '_id' in taskAssignee ? String(taskAssignee._id) : task.assignedToId,
              assignedToName: taskAssignee?.name || assignee?.name,
            }
          : null,
      });
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/leads/:id/convert',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const lead = await LeadModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!lead) return next(new AppError('Lead not found', 404, 'LEAD_NOT_FOUND'));

      if (lead.convertedCustomerId) {
        const existingCustomer = await CustomerModel.findById(lead.convertedCustomerId).lean();
        if (existingCustomer) {
          return sendSuccess(res, { lead, customer: existingCustomer }, 'Lead already converted');
        }
      }

      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();

      // Avoid duplicate customer profile by matching phone or email first
      const matchOr: Array<Record<string, unknown>> = [{ phone: lead.phone }];
      if (lead.email) matchOr.push({ email: lead.email.toLowerCase() });

      let customer = await CustomerModel.findOne({ isDeleted: false, $or: matchOr });
      if (!customer) {
        const customerCode = await generateNextSequenceCode('CUS', CustomerModel, 'customerCode');
        const fallbackEmail =
          lead.email || `crm.${lead.phone.replace(/\D/g, '')}.${Date.now()}@customer.holstein.in`;
        customer = await CustomerModel.create({
          customerCode,
          name: lead.name,
          companyName: lead.companyName || lead.farmOrBusinessName,
          contactPerson: lead.name,
          email: fallbackEmail,
          phone: lead.phone,
          alternatePhone: lead.alternatePhone,
          address: lead.address,
          state: lead.state,
          city: lead.city,
          pincode: lead.pincode,
          region: lead.region,
          area: lead.area,
          territory: lead.territory,
          customerCategory: lead.leadCategory || 'Dairy Partner',
          customerType: req.body.customerType || 'DIRECT_FARM',
          sourceLeadId: lead._id,
          assignedSalesmanId: lead.assignedToId,
          accountManagerId: lead.assignedManagerId,
          customerStatus: 'ACTIVE',
          lastContactDate: new Date(),
          nextFollowUpDate: lead.nextFollowUpDate,
          notes: lead.notes,
          notesList: lead.notesList,
          leadTimeline: lead.statusHistory,
        });
      } else {
        customer.sourceLeadId = customer.sourceLeadId || (lead._id as any);
        customer.assignedSalesmanId = customer.assignedSalesmanId || lead.assignedToId;
        customer.companyName = customer.companyName || lead.companyName || lead.farmOrBusinessName;
        customer.region = customer.region || lead.region;
        customer.area = customer.area || lead.area;
        customer.territory = customer.territory || lead.territory;
        customer.leadTimeline = [
          ...(customer.leadTimeline || []),
          ...lead.statusHistory,
        ];
        await customer.save();
      }

      const prevStage = lead.stage;
      lead.stage = 'WON';
      lead.convertedCustomerId = customer._id as any;
      lead.convertedAt = new Date();
      lead.statusHistory.push({
        fromStage: String(prevStage),
        toStage: 'WON',
        changedById: req.auth!.userId as any,
        changedByName: actor?.name || 'Manager',
        note: `Converted to Customer (${customer.customerCode || customer.name})`,
        timestamp: new Date(),
      });
      await lead.save();

      // Relink open lead tasks so customer timeline preserves complete task history
      await CrmTaskModel.updateMany(
        { leadId: lead._id },
        { $set: { customerId: customer._id } },
      );

      await recordAuditLog({
        req,
        action: 'CONVERT_LEAD_TO_CUSTOMER',
        module: MODULES.LEADS,
        entityType: 'Lead',
        entityId: String(lead._id),
        metadata: { customerId: String(customer._id) },
      });

      return sendSuccess(res, { lead, customer }, 'Lead converted to customer');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/leads/bulk-import',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const rows = Array.isArray(req.body.leads) ? req.body.leads : [];
      if (rows.length === 0) return next(new AppError('No leads provided for import', 400, 'EMPTY_IMPORT'));

      const useAutoAssign = Boolean(req.body.useAutoAssign);
      const manualTelecallerId = req.body.assignedToId ? String(req.body.assignedToId) : undefined;
      const rule = await ensureDefaultRoundRobinRule();
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      let manualTargetName: string | undefined;
      if (manualTelecallerId) {
        const u = await UserModel.findById(manualTelecallerId).select('name').lean();
        manualTargetName = u?.name;
      }

      let createdCount = 0;
      let skippedCount = 0;
      let assignedCount = 0;

      for (const row of rows.slice(0, 500)) {
        const phone = String(row.phone || '').trim();
        const name = String(row.name || '').trim();
        if (!phone || !name) {
          skippedCount += 1;
          continue;
        }
        const dup = await checkDuplicateLead({
          phone,
          email: row.email ? String(row.email) : undefined,
          preventByPhone: rule.preventDuplicateByPhone,
          preventByEmail: rule.preventDuplicateByEmail,
        });
        if (dup) {
          skippedCount += 1;
          continue;
        }

        let assignedToId: string | undefined = manualTelecallerId;
        let assignedToName: string | undefined = manualTargetName;
        if (assignedToId) {
          assignedCount += 1;
        } else if (useAutoAssign && rule.isEnabled && !rule.isPaused) {
          const candidates = await findEligibleSalesmen({
            rule,
            leadLocation: {
              region: row.region ? String(row.region) : undefined,
              area: row.area ? String(row.area) : undefined,
              territory: row.territory ? String(row.territory) : undefined,
            },
            teamScope: 'TELECALLER',
          });
          const picked = await pickNextRoundRobinSalesman(String(rule._id), candidates);
          if (picked) {
            assignedToId = picked.userId;
            assignedToName = picked.name;
            assignedCount += 1;
          }
        }

        const leadNumber = await generateNextSequenceCode('LD', LeadModel, 'leadNumber');
        const createdLead = await LeadModel.create({
          leadNumber,
          name,
          phone,
          email: row.email ? String(row.email).toLowerCase() : undefined,
          companyName: row.companyName ? String(row.companyName) : undefined,
          address: row.address ? String(row.address) : undefined,
          city: row.city ? String(row.city) : undefined,
          state: row.state ? String(row.state) : undefined,
          region: row.region ? String(row.region) : undefined,
          area: row.area ? String(row.area) : undefined,
          territory: row.territory ? String(row.territory) : undefined,
          productInterest: row.productInterest ? String(row.productInterest) : undefined,
          source: 'BULK_IMPORT',
          medium: 'BULK_IMPORT',
          priority: row.priority || 'MEDIUM',
          stage: assignedToId ? 'ASSIGNED' : 'NEW',
          assignedToId,
          telecallerId: assignedToId,
          createdById: req.auth!.userId,
          statusHistory: [
            {
              toStage: assignedToId ? 'ASSIGNED' : 'NEW',
              changedById: req.auth!.userId,
              changedByName: actor?.name || 'Bulk Import',
              note: 'Imported via bulk upload',
              timestamp: new Date(),
            },
          ],
          assignmentHistory: assignedToId
            ? [
                {
                  toUserId: assignedToId,
                  toUserName: assignedToName || 'Telecaller',
                  method: manualTelecallerId ? 'BULK' : 'ROUND_ROBIN',
                  assignedById: req.auth!.userId,
                  assignedByName: actor?.name || 'Bulk Import',
                  reason: 'Bulk Import Telecaller Assignment',
                  timestamp: new Date(),
                },
              ]
            : [],
        });
        await ensureUniqueTaskForLead({
          lead: createdLead,
          actorId: req.auth!.userId,
          actorName: actor?.name || 'Bulk Import',
          note: `Unique follow-up task created for imported lead ${leadNumber}`,
        });
        createdCount += 1;
      }

      return sendSuccess(res, { createdCount, skippedCount, assignedCount }, 'Bulk lead import completed');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/leads/bulk-assign',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      if (req.auth!.roleCode === ROLES.TELECALLER) {
        return next(
          new AppError(
            'Telecallers assign leads to themselves one by one. Bulk assignment is reserved for CRM / Sales Managers.',
            403,
            'TELECALLER_NO_BULK_ASSIGN',
          ),
        );
      }

      const leadIds: string[] = Array.isArray(req.body.leadIds) ? req.body.leadIds : [];
      const mode: 'ROUND_ROBIN' | 'MANUAL' = req.body.mode === 'MANUAL' ? 'MANUAL' : 'ROUND_ROBIN';
      const manualUserId = req.body.assignedToId ? String(req.body.assignedToId) : undefined;
      const manualUserIds: string[] = Array.isArray(req.body.assignedToIds)
        ? req.body.assignedToIds.map(String).filter(Boolean)
        : [];
      const requestedStage = req.body.stage ? String(req.body.stage) : undefined;
      const teamScope: 'TELECALLER' | 'FIELD_SALES' =
        req.body.teamScope === 'FIELD_SALES' ? 'FIELD_SALES' : 'TELECALLER';
      const reason = req.body.reason ? String(req.body.reason) : undefined;

      if (leadIds.length === 0) {
        return next(new AppError('Select at least one lead to assign', 400, 'NO_LEADS_SELECTED'));
      }

      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const rule = req.body.ruleId
        ? await RoundRobinRuleModel.findById(req.body.ruleId)
        : await ensureDefaultRoundRobinRule();
      if (!rule) return next(new AppError('Auto-assignment rule not found', 404, 'RULE_NOT_FOUND'));

      if (mode === 'ROUND_ROBIN' && rule.isPaused) {
        return next(new AppError('Auto-assignment is currently paused by manager', 400, 'ROUND_ROBIN_PAUSED'));
      }

      const manualTargets =
        manualUserIds.length > 0
          ? await UserModel.find({ _id: { $in: manualUserIds }, isDeleted: false, isActive: true })
              .select('name email roleCode')
              .lean()
          : manualUserId
            ? await UserModel.find({ _id: manualUserId, isDeleted: false, isActive: true })
                .select('name email roleCode')
                .lean()
            : [];

      const breakdownMap = new Map<string, { userId: string; name: string; email: string; count: number }>();
      let assignedCount = 0;
      let multiIdx = 0;

      for (const id of leadIds) {
        const lead = await LeadModel.findOne({ _id: id, isDeleted: false });
        if (!lead) continue;

        let chosen: { userId: string; name: string; email: string; roleCode?: string } | null = null;
        if (mode === 'MANUAL') {
          if (manualTargets.length === 0) {
            return next(new AppError('Select at least one team member for assignment', 400, 'ASSIGNEE_REQUIRED'));
          }
          const picked = manualTargets[multiIdx % manualTargets.length];
          multiIdx += 1;
          chosen = {
            userId: String(picked._id),
            name: picked.name,
            email: picked.email,
            roleCode: picked.roleCode,
          };
        } else {
          const candidates = await findEligibleSalesmen({
            rule,
            leadLocation: { region: lead.region, area: lead.area, territory: lead.territory },
            teamScope,
          });
          chosen = await pickNextRoundRobinSalesman(String(rule._id), candidates);
        }

        if (!chosen) continue;

        const prevId = lead.assignedToId ? String(lead.assignedToId) : undefined;
        const isFieldAssign =
          teamScope === 'FIELD_SALES' ||
          chosen.roleCode === ROLES.SALESMAN ||
          chosen.roleCode === ROLES.SALES_OFFICER;

        lead.assignedToId = chosen.userId as any;
        lead.ownerId = lead.ownerId || (req.auth!.userId as any);
        if (isFieldAssign) {
          lead.fieldSalesId = chosen.userId as any;
          lead.salesManagerId = req.auth!.userId as any;
          lead.transferredToSales = true;
          lead.transferredToSalesAt = new Date();
          lead.confirmedAt = lead.confirmedAt || new Date();
          lead.successDate = lead.successDate || new Date();
        } else {
          lead.telecallerId = chosen.userId as any;
        }

        const nextStage =
          requestedStage ||
          (isFieldAssign
            ? 'TRANSFERRED_TO_SALES'
            : lead.stage === 'NEW' || lead.stage === 'UNASSIGNED'
              ? 'ASSIGNED'
              : lead.stage);

        if (nextStage !== lead.stage) {
          lead.statusHistory.push({
            fromStage: String(lead.stage),
            toStage: nextStage,
            changedById: req.auth!.userId as any,
            changedByName: actor?.name || 'Manager',
            note: `Bulk updated & assigned to ${chosen.name}`,
            timestamp: new Date(),
          });
          lead.stage = nextStage;
        }
        lead.assignmentHistory.push({
          fromUserId: prevId as any,
          toUserId: chosen.userId as any,
          toUserName: chosen.name,
          method: mode === 'ROUND_ROBIN' ? 'ROUND_ROBIN' : 'BULK',
          assignedById: req.auth!.userId as any,
          assignedByName: actor?.name || 'Manager',
          reason:
            reason ||
            (isFieldAssign
              ? 'Field Sales Assignment'
              : mode === 'ROUND_ROBIN'
                ? 'Auto Telecaller Distribution'
                : 'Bulk Telecaller Assignment'),
          timestamp: new Date(),
        });
        await lead.save();
        await ensureUniqueTaskForLead({
          lead,
          actorId: req.auth!.userId,
          actorName: actor?.name || 'Manager',
          note: `Assigned to ${chosen.name}`,
        });
        assignedCount += 1;

        const entry = breakdownMap.get(chosen.userId) || {
          userId: chosen.userId,
          name: chosen.name,
          email: chosen.email,
          count: 0,
        };
        entry.count += 1;
        breakdownMap.set(chosen.userId, entry);
      }

      const log = await RoundRobinDistributionLogModel.create({
        mode: mode === 'ROUND_ROBIN' ? 'ROUND_ROBIN' : 'BULK',
        leadIds,
        leadCount: assignedCount,
        employeeBreakdown: Array.from(breakdownMap.values()),
        triggeredById: req.auth!.userId,
        triggeredByName: actor?.name || 'Manager',
        ruleName: rule.name,
      });

      for (const b of breakdownMap.values()) {
        await NotificationModel.create({
          recipientId: b.userId,
          title: `${b.count} Lead(s) Assigned`,
          message: `${b.count} lead(s) assigned to you.`,
          category: 'CRM',
          actionUrl: '/crm?tab=TASKS',
        });
      }

      return sendSuccess(res, { assignedCount, log }, `Assigned ${assignedCount} lead(s)`);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Third-Party Lead Integration Medium (IndiaMART, TradeIndia, Meta Ads, API)
// ============================================================================
crmRouter.get(
  '/crm/integrations',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const counts = await LeadModel.aggregate([
        { $match: { isDeleted: false, medium: 'THIRD_PARTY' } },
        { $group: { _id: '$source', count: { $sum: 1 } } },
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), Number(c.count)]));
      const providers = [
        {
          key: 'INDIAMART',
          name: 'IndiaMART Lead Manager',
          category: 'B2B Marketplace',
          status: 'READY_FOR_WEBHOOK',
          webhookPath: '/api/v1/crm/integrations/ingest',
          leadCount: countMap.get('INDIAMART') || 0,
          description: 'Sync buyer enquiries from IndiaMART CRM API directly into New leads.',
        },
        {
          key: 'TRADEINDIA',
          name: 'TradeIndia Leads',
          category: 'B2B Marketplace',
          status: 'READY_FOR_WEBHOOK',
          webhookPath: '/api/v1/crm/integrations/ingest',
          leadCount: countMap.get('TRADEINDIA') || 0,
          description: 'Auto-capture TradeIndia product inquiries with product & address fields.',
        },
        {
          key: 'META_ADS',
          name: 'Facebook & Instagram Lead Ads',
          category: 'Social Lead Forms',
          status: 'READY_FOR_WEBHOOK',
          webhookPath: '/api/v1/crm/integrations/ingest',
          leadCount: countMap.get('META_ADS') || 0,
          description: 'Connect Meta Lead Ads webhooks to receive campaign inquiries in real time.',
        },
        {
          key: 'GOOGLE_ADS',
          name: 'Google Ads Lead Extensions',
          category: 'Search & YouTube',
          status: 'READY_FOR_WEBHOOK',
          webhookPath: '/api/v1/crm/integrations/ingest',
          leadCount: countMap.get('GOOGLE_ADS') || 0,
          description: 'Capture Google Search and YouTube ad lead form submissions.',
        },
        {
          key: 'JUSTDIAL',
          name: 'JustDial Enquiries',
          category: 'Directory Portal',
          status: 'READY_FOR_WEBHOOK',
          webhookPath: '/api/v1/crm/integrations/ingest',
          leadCount: countMap.get('JUSTDIAL') || 0,
          description: 'Receive JustDial dairy feed buyer leads automatically.',
        },
        {
          key: 'THIRD_PARTY_API',
          name: 'Custom Partner Webhook API',
          category: 'REST JSON Webhook',
          status: 'ACTIVE',
          webhookPath: '/api/v1/crm/integrations/ingest',
          leadCount: countMap.get('THIRD_PARTY_API') || 0,
          description: 'Generic webhook endpoint for future portals, IVR, or WhatsApp providers.',
        },
      ];
      return sendSuccess(res, { providers });
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/integrations/ingest',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const name = String(req.body.name || '').trim();
      const phone = String(req.body.phone || '').trim();
      const source = String(req.body.source || 'THIRD_PARTY_API').toUpperCase();
      if (!name || !phone) {
        return next(new AppError('Lead name and phone are required', 400, 'VALIDATION_ERROR'));
      }
      const rule = await ensureDefaultRoundRobinRule();
      const dup = await checkDuplicateLead({
        phone,
        email: req.body.email ? String(req.body.email) : undefined,
        preventByPhone: rule.preventDuplicateByPhone,
        preventByEmail: rule.preventDuplicateByEmail,
      });
      if (dup) {
        return next(new AppError(`Duplicate lead already exists (${dup.leadNumber})`, 409, 'DUPLICATE_LEAD'));
      }

      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const leadNumber = await generateNextSequenceCode('LD', LeadModel, 'leadNumber');
      const assignedToId = req.body.assignedToId ? String(req.body.assignedToId) : undefined;
      let assignedToName: string | undefined;
      if (assignedToId) {
        const t = await UserModel.findById(assignedToId).select('name').lean();
        assignedToName = t?.name;
      }

      const created = await LeadModel.create({
        leadNumber,
        name,
        phone,
        email: req.body.email ? String(req.body.email).toLowerCase() : undefined,
        companyName: req.body.companyName ? String(req.body.companyName) : undefined,
        address: req.body.address ? String(req.body.address) : undefined,
        city: req.body.city ? String(req.body.city) : undefined,
        state: req.body.state ? String(req.body.state) : undefined,
        region: req.body.region ? String(req.body.region) : undefined,
        productInterest: req.body.productInterest ? String(req.body.productInterest) : undefined,
        notes: req.body.notes ? String(req.body.notes) : undefined,
        source,
        medium: 'THIRD_PARTY',
        integrationProvider: req.body.integrationProvider || source,
        externalRefId: req.body.externalRefId ? String(req.body.externalRefId) : undefined,
        priority: req.body.priority || 'HIGH',
        stage: assignedToId ? 'ASSIGNED' : 'NEW',
        assignedToId,
        telecallerId: assignedToId,
        createdById: req.auth!.userId,
        statusHistory: [
          {
            toStage: assignedToId ? 'ASSIGNED' : 'NEW',
            changedById: req.auth!.userId,
            changedByName: actor?.name || 'Integration Engine',
            note: `Received from third-party integration (${source})`,
            timestamp: new Date(),
          },
        ],
      });

      await ensureUniqueTaskForLead({
        lead: created,
        actorId: req.auth!.userId,
        actorName: actor?.name || 'Integration Engine',
        note: `Created from ${source}`,
      });

      return sendSuccess(
        res,
        { ...created.toObject(), assignedToName, telecallerName: assignedToName },
        'Third-party lead ingested',
        201,
      );
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/leads/bulk-status',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const leadIds: string[] = Array.isArray(req.body.leadIds) ? req.body.leadIds : [];
      const stage = String(req.body.stage || '');
      if (leadIds.length === 0 || !stage) {
        return next(new AppError('leadIds and stage are required', 400, 'INVALID_BULK_STATUS'));
      }
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const result = await LeadModel.updateMany(
        { _id: { $in: leadIds }, isDeleted: false },
        {
          $set: { stage },
          $push: {
            statusHistory: {
              toStage: stage,
              changedById: req.auth!.userId,
              changedByName: actor?.name || 'Manager',
              note: req.body.note || 'Bulk status update',
              timestamp: new Date(),
            },
          },
        },
      );
      return sendSuccess(res, { updatedCount: result.modifiedCount }, 'Lead statuses updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// CRM Sales Team & Employee-Linked Salesman Accounts
// ============================================================================
crmRouter.get(
  '/crm/sales-team',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const [employees, users, leads, tasks, todayAttendance] = await Promise.all([
        EmployeeModel.find().lean(),
        UserModel.find({
          isDeleted: false,
          roleCode: {
            $in: [
              ROLES.TELECALLER,
              ROLES.SALESMAN,
              ROLES.SALES_OFFICER,
              ROLES.SALES_MANAGER,
              ROLES.AREA_MANAGER,
              ROLES.TERRITORY_MANAGER,
              ROLES.CRM_MANAGER,
              ROLES.NATIONAL_SALES_MANAGER,
              ROLES.REGIONAL_MANAGER,
            ],
          },
        }).lean(),
        LeadModel.find({ isDeleted: false, isArchived: { $ne: true } }).select('assignedToId stage').lean(),
        CrmTaskModel.find({ isDeleted: false }).select('assignedToId status').lean(),
        AttendanceModel.find({ date: getTodayDateIso() }).select('userId status').lean(),
      ]);

      const empByUserId = new Map(employees.map((e) => [String(e.userId), e]));
      const userMap = new Map(users.map((u) => [String(u._id), u]));

      // Include any employee explicitly flagged isSalesman even if assigned custom role
      for (const emp of employees) {
        if (emp.isSalesman && !userMap.has(String(emp.userId))) {
          const extra = await UserModel.findOne({ _id: emp.userId, isDeleted: false }).lean();
          if (extra) userMap.set(String(extra._id), extra);
        }
      }

      const presentSet = new Set(
        todayAttendance.filter((a) => ['PRESENT', 'LATE'].includes(a.status)).map((a) => String(a.userId)),
      );

      const allUsers = Array.from(userMap.values());
      const managerLookup = new Map(allUsers.map((u) => [String(u._id), u.name]));

      let list = allUsers.map((u) => {
        const uid = String(u._id);
        const emp = empByUserId.get(uid);
        const userLeads = leads.filter((l) => String(l.assignedToId || '') === uid);
        const userTasks = tasks.filter((t) => String(t.assignedToId || '') === uid);
        const managerId = emp?.reportingManagerId
          ? String(emp.reportingManagerId)
          : u.managerId
            ? String(u.managerId)
            : undefined;
        const teamCategory: 'TELECALLER' | 'FIELD_SALES' | 'MANAGEMENT' =
          u.roleCode === ROLES.TELECALLER
            ? 'TELECALLER'
            : u.roleCode === ROLES.CRM_MANAGER || u.roleCode === ROLES.NATIONAL_SALES_MANAGER
              ? 'MANAGEMENT'
              : 'FIELD_SALES';
        return {
          userId: uid,
          employeeId: emp ? String(emp._id) : undefined,
          employeeCode: emp?.employeeCode,
          name: u.name,
          email: u.email,
          phone: u.phone,
          roleCode: u.roleCode,
          teamCategory,
          department: emp?.department || (u.roleCode === ROLES.TELECALLER ? 'Telecalling' : 'Sales'),
          designation: emp?.designation || u.roleCode.replace(/_/g, ' '),
          managerId,
          managerName: managerId ? managerLookup.get(managerId) : undefined,
          teamName: emp?.teamName || u.teamName,
          region: emp?.region || u.region,
          area: emp?.area || u.area,
          territory: emp?.territory || u.territory,
          employmentStatus: emp?.employmentStatus || (u.isActive ? 'ACTIVE' : 'INACTIVE'),
          isActive: u.isActive && (emp ? emp.isActive : true),
          crmAssignmentEligible: emp ? emp.crmAssignmentEligible : u.isActive,
          assignedLeadsCount: userLeads.length,
          convertedLeadsCount: userLeads.filter((l) => ['CONFIRMED', 'TRANSFERRED_TO_SALES', 'WON'].includes(String(l.stage))).length,
          pendingTasksCount: userTasks.filter((t) => ['NEW', 'PENDING', 'IN_PROGRESS', 'OVERDUE'].includes(t.status)).length,
          completedTasksCount: userTasks.filter((t) => t.status === 'COMPLETED').length,
          isPresentToday: presentSet.has(uid),
        };
      });

      if (req.query.teamCategory) {
        const cat = String(req.query.teamCategory).toUpperCase();
        list = list.filter((s) => s.teamCategory === cat);
      }
      if (req.query.region) {
        const rx = new RegExp(String(req.query.region), 'i');
        list = list.filter((s) => rx.test(s.region || ''));
      }
      if (req.query.teamName) {
        const rx = new RegExp(String(req.query.teamName), 'i');
        list = list.filter((s) => rx.test(s.teamName || ''));
      }

      return sendSuccess(res, list);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/sales-team',
  authenticate,
  requirePermission(MODULES.USERS, PERMISSION_ACTIONS.CREATE),
  validateBody(salesmanSchema),
  async (req, res, next) => {
    try {
      const org = await OrganizationModel.findOne({ isDeleted: false }).lean();
      if (!org) return next(new AppError('Organization not initialized', 500, 'ORG_MISSING'));

      let userDoc = null;
      let empDoc = null;

      if (req.body.existingEmployeeId) {
        empDoc = await EmployeeModel.findById(req.body.existingEmployeeId);
        if (!empDoc) return next(new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND'));
        userDoc = await UserModel.findById(empDoc.userId);
      } else if (req.body.existingUserId) {
        userDoc = await UserModel.findOne({ _id: req.body.existingUserId, isDeleted: false });
        if (!userDoc) return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
        empDoc = await EmployeeModel.findOne({ userId: userDoc._id });
      } else {
        if (!req.body.email || !req.body.name || !req.body.phone) {
          return next(new AppError('Name, email, and mobile are required for new salesman', 400, 'VALIDATION_ERROR'));
        }
        const emailLower = req.body.email.toLowerCase();
        userDoc = await UserModel.findOne({ email: emailLower, isDeleted: false });
        if (!userDoc) {
          const passwordHash = await bcrypt.hash(req.body.password || 'Password@123', 12);
          userDoc = await UserModel.create({
            name: req.body.name,
            email: emailLower,
            phone: req.body.phone,
            passwordHash,
            roleCode: req.body.roleCode || ROLES.SALESMAN,
            organizationId: org._id,
            managerId: req.body.managerId || undefined,
            teamName: req.body.teamName,
            region: req.body.region,
            area: req.body.area,
            territory: req.body.territory,
            isActive: req.body.isActive !== false,
          });
        }
        empDoc = await EmployeeModel.findOne({ userId: userDoc._id });
      }

      if (!userDoc) return next(new AppError('Unable to resolve user identity', 500, 'USER_RESOLVE_ERROR'));

      // Update unified user role/hierarchy without duplicating user records
      userDoc.roleCode = req.body.roleCode || userDoc.roleCode || ROLES.SALESMAN;
      if (req.body.managerId !== undefined) userDoc.managerId = req.body.managerId || undefined;
      if (req.body.teamName !== undefined) userDoc.teamName = req.body.teamName;
      if (req.body.region !== undefined) userDoc.region = req.body.region;
      if (req.body.area !== undefined) userDoc.area = req.body.area;
      if (req.body.territory !== undefined) userDoc.territory = req.body.territory;
      userDoc.isActive = req.body.isActive !== false;
      await userDoc.save();

      if (!empDoc) {
        const employeeCode = await generateNextSequenceCode('EMP', EmployeeModel, 'employeeCode');
        empDoc = await EmployeeModel.create({
          userId: userDoc._id,
          employeeCode,
          fullName: userDoc.name,
          email: userDoc.email,
          mobile: userDoc.phone,
          department: 'Sales',
          designation: req.body.designation || 'Sales Officer',
          reportingManagerId: req.body.managerId || undefined,
          teamName: req.body.teamName,
          region: req.body.region,
          area: req.body.area,
          territory: req.body.territory,
          assignedRoleCode: userDoc.roleCode,
          isSalesman: true,
          crmAssignmentEligible: req.body.crmAssignmentEligible !== false && userDoc.isActive,
          organizationId: org._id,
          isActive: userDoc.isActive,
        });
      } else {
        empDoc.isSalesman = true;
        empDoc.crmAssignmentEligible = req.body.crmAssignmentEligible !== false && empDoc.employmentStatus === 'ACTIVE';
        if (req.body.managerId !== undefined) empDoc.reportingManagerId = req.body.managerId || undefined;
        if (req.body.teamName !== undefined) empDoc.teamName = req.body.teamName;
        if (req.body.region !== undefined) empDoc.region = req.body.region;
        if (req.body.area !== undefined) empDoc.area = req.body.area;
        if (req.body.territory !== undefined) empDoc.territory = req.body.territory;
        if (req.body.designation) empDoc.designation = req.body.designation;
        empDoc.assignedRoleCode = userDoc.roleCode;
        await empDoc.save();
      }

      await NotificationModel.create({
        recipientId: userDoc._id,
        title: 'Sales CRM Profile Activated',
        message: `You are linked as ${empDoc.designation} (${empDoc.employeeCode}) in ${empDoc.region || 'Sales Team'}.`,
        category: 'CRM',
        actionUrl: '/crm',
      });

      return sendSuccess(
        res,
        {
          userId: String(userDoc._id),
          employeeId: String(empDoc._id),
          employeeCode: empDoc.employeeCode,
          name: userDoc.name,
          email: userDoc.email,
          phone: userDoc.phone,
          roleCode: userDoc.roleCode,
          department: empDoc.department,
          designation: empDoc.designation,
          teamName: empDoc.teamName,
          region: empDoc.region,
          area: empDoc.area,
          territory: empDoc.territory,
          employmentStatus: empDoc.employmentStatus,
          isActive: userDoc.isActive,
          crmAssignmentEligible: empDoc.crmAssignmentEligible,
          assignedLeadsCount: 0,
          convertedLeadsCount: 0,
          pendingTasksCount: 0,
          completedTasksCount: 0,
        },
        'Salesman linked & configured cleanly',
        201,
      );
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/crm/sales-team/:userId',
  authenticate,
  requirePermission(MODULES.USERS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const userDoc = await UserModel.findOne({ _id: req.params.userId, isDeleted: false });
      if (!userDoc) return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));

      if (req.body.roleCode) userDoc.roleCode = req.body.roleCode;
      if (typeof req.body.isActive === 'boolean') userDoc.isActive = req.body.isActive;
      if (req.body.teamName !== undefined) userDoc.teamName = req.body.teamName;
      if (req.body.region !== undefined) userDoc.region = req.body.region;
      if (req.body.area !== undefined) userDoc.area = req.body.area;
      if (req.body.territory !== undefined) userDoc.territory = req.body.territory;
      if (req.body.managerId !== undefined) userDoc.managerId = req.body.managerId || undefined;
      if (req.body.resetPassword) {
        userDoc.passwordHash = await bcrypt.hash(String(req.body.resetPassword), 12);
      }
      await userDoc.save();

      const empDoc = await EmployeeModel.findOne({ userId: userDoc._id });
      if (empDoc) {
        if (typeof req.body.crmAssignmentEligible === 'boolean') {
          empDoc.crmAssignmentEligible = req.body.crmAssignmentEligible;
        }
        if (typeof req.body.isActive === 'boolean') {
          empDoc.isActive = req.body.isActive;
          empDoc.employmentStatus = req.body.isActive ? 'ACTIVE' : 'INACTIVE';
          if (!req.body.isActive) empDoc.crmAssignmentEligible = false;
        }
        if (req.body.teamName !== undefined) empDoc.teamName = req.body.teamName;
        if (req.body.region !== undefined) empDoc.region = req.body.region;
        if (req.body.area !== undefined) empDoc.area = req.body.area;
        if (req.body.territory !== undefined) empDoc.territory = req.body.territory;
        if (req.body.managerId !== undefined) empDoc.reportingManagerId = req.body.managerId || undefined;
        empDoc.assignedRoleCode = userDoc.roleCode;
        await empDoc.save();
      }

      return sendSuccess(res, { user: userDoc, employee: empDoc }, 'Salesman configuration updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Round-Robin Assignment Rules, Pipeline Stages, Logs & CRM Settings
// ============================================================================
crmRouter.get(
  '/crm/assignment/rules',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      await ensureDefaultRoundRobinRule();
      const rules = await RoundRobinRuleModel.find().lean();
      return sendSuccess(res, rules);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.put(
  '/crm/assignment/rules/:id',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await RoundRobinRuleModel.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
      if (!updated) return next(new AppError('Rule not found', 404, 'RULE_NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'UPDATE_ROUND_ROBIN_RULE',
        module: MODULES.ADVANCED_CRM,
        entityType: 'RoundRobinRule',
        entityId: String(updated._id),
      });
      return sendSuccess(res, updated, 'Round-robin rule updated');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/crm/assignment/logs',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const logs = await RoundRobinDistributionLogModel.find()
        .sort({ createdAt: -1 })
        .limit(Number(req.query.limit) || 50)
        .lean();
      return sendSuccess(res, logs);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/crm/settings',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const rule = await ensureDefaultRoundRobinRule();
      return sendSuccess(res, rule);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.put(
  '/crm/settings',
  authenticate,
  requirePermission(MODULES.LEADS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const rule = await ensureDefaultRoundRobinRule();
      Object.assign(rule, req.body);
      await rule.save();
      return sendSuccess(res, rule, 'CRM settings updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// CRM Task Management (All, Lead Tasks, Customer Tasks, My, Team, Overdue)
// ============================================================================
crmRouter.get(
  '/crm/tasks',
  authenticate,
  requirePermission(MODULES.CRM_TASKS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      await CrmTaskModel.updateMany(
        {
          isDeleted: false,
          status: { $in: ['NEW', 'PENDING', 'IN_PROGRESS'] },
          dueDate: { $lt: startOfToday },
        },
        { $set: { status: 'OVERDUE' } },
      );

      const filter: Record<string, unknown> = { isDeleted: false };
      const scopedUserIds = await getCrmHierarchyUserIds(req.auth!);
      const scope = String(req.query.scope || 'ALL');

      if (scope === 'MY') {
        filter.assignedToId = req.auth!.userId;
      } else if (scope === 'TEAM' && scopedUserIds) {
        filter.assignedToId = { $in: scopedUserIds };
      } else if (scopedUserIds) {
        filter.assignedToId = { $in: scopedUserIds };
      }

      if (scope === 'CUSTOMER' || req.query.relatedType === 'CUSTOMER') {
        filter.relatedType = 'CUSTOMER';
      } else if (scope === 'LEAD' || req.query.relatedType === 'LEAD') {
        filter.relatedType = 'LEAD';
      }

      if (req.query.status) filter.status = req.query.status;
      if (req.query.priority) filter.priority = req.query.priority;
      if (req.query.leadId) filter.leadId = req.query.leadId;
      if (req.query.customerId) filter.customerId = req.query.customerId;
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ taskNumber: rx }, { title: rx }, { remarks: rx }];
      }

      const tasks = await CrmTaskModel.find(filter)
        .populate('leadId', 'leadNumber name stage')
        .populate('customerId', 'customerCode name companyName')
        .populate('assignedToId', 'name')
        .populate('createdById', 'name')
        .sort({ dueDate: 1, createdAt: -1 })
        .limit(200)
        .lean();

      const mapped = tasks.map((t) => {
        const leadDoc = t.leadId as unknown as { _id?: unknown; leadNumber?: string; name?: string } | null;
        const custDoc = t.customerId as unknown as { _id?: unknown; name?: string } | null;
        const assignee = t.assignedToId as unknown as { _id?: unknown; name?: string } | null;
        const creator = t.createdById as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...t,
          leadId: leadDoc && '_id' in leadDoc ? String(leadDoc._id) : t.leadId,
          leadNumber: leadDoc?.leadNumber,
          leadName: leadDoc?.name,
          customerId: custDoc && '_id' in custDoc ? String(custDoc._id) : t.customerId,
          customerName: custDoc?.name,
          assignedToId: assignee && '_id' in assignee ? String(assignee._id) : t.assignedToId,
          assignedToName: assignee?.name,
          createdByName: creator?.name,
        };
      });

      return sendSuccess(res, mapped);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/tasks',
  authenticate,
  requirePermission(MODULES.CRM_TASKS, PERMISSION_ACTIONS.CREATE),
  validateBody(crmTaskSchema),
  async (req, res, next) => {
    try {
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const assignedToId = req.body.assignedToId || req.auth!.userId;

      // Enforce 1 unique task per Lead ID
      if (req.body.relatedType === 'LEAD' && req.body.leadId) {
        const existingLeadTask = await CrmTaskModel.findOne({
          leadId: req.body.leadId,
          isDeleted: false,
        });
        if (existingLeadTask) {
          if (req.body.title) existingLeadTask.title = req.body.title;
          if (req.body.description) existingLeadTask.description = req.body.description;
          if (req.body.remarks) existingLeadTask.remarks = req.body.remarks;
          if (req.body.dueDate) existingLeadTask.dueDate = new Date(req.body.dueDate);
          if (req.body.priority) existingLeadTask.priority = req.body.priority;
          if (req.body.status) existingLeadTask.status = req.body.status;
          if (assignedToId) existingLeadTask.assignedToId = assignedToId as any;
          existingLeadTask.history.push({
            action: 'TASK_UPDATED',
            toStatus: existingLeadTask.status,
            byName: actor?.name || 'User',
            note: req.body.remarks || 'Updated unique lead task',
            at: new Date(),
          });
          await existingLeadTask.save();
          return sendSuccess(res, existingLeadTask, 'Unique lead task updated', 200);
        }
      }

      const taskNumber = await generateNextSequenceCode('TASK', CrmTaskModel, 'taskNumber');

      const created = await CrmTaskModel.create({
        ...req.body,
        taskNumber,
        leadId: req.body.leadId || undefined,
        customerId: req.body.customerId || undefined,
        planId: req.body.planId || undefined,
        assignedToId,
        assignedById: req.auth!.userId,
        createdById: req.auth!.userId,
        history: [
          {
            action: 'CREATED',
            toStatus: req.body.status || 'PENDING',
            byName: actor?.name || 'User',
            note: 'Task scheduled',
            at: new Date(),
          },
        ],
      });

      if (String(assignedToId) !== req.auth!.userId) {
        await NotificationModel.create({
          recipientId: assignedToId,
          title: `New Task Assigned: ${taskNumber}`,
          message: `${created.title} (Priority: ${created.priority})`,
          category: 'CRM',
          actionUrl: '/crm?tab=tasks',
        });
      }

      return sendSuccess(res, created, 'Task created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/crm/tasks/:id',
  authenticate,
  requirePermission(MODULES.CRM_TASKS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const task = await CrmTaskModel.findOne({ _id: req.params.id, isDeleted: false });
      if (!task) return next(new AppError('Task not found', 404, 'TASK_NOT_FOUND'));

      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const prevStatus = task.status;
      if (req.body.status && req.body.status !== prevStatus) {
        if (req.body.status === 'IN_PROGRESS' && !task.startedAt) task.startedAt = new Date();
        if (req.body.status === 'COMPLETED') task.completedAt = new Date();
        task.history.push({
          action: 'STATUS_CHANGED',
          fromStatus: prevStatus,
          toStatus: req.body.status,
          byName: actor?.name || 'User',
          note: req.body.remarks || req.body.note || '',
          at: new Date(),
        });
      }

      Object.assign(task, req.body);
      await task.save();
      return sendSuccess(res, task, 'Task updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Beat Plans, Sales Plans, Targets & Visits
// ============================================================================
crmRouter.get(
  '/crm/plans',
  authenticate,
  requirePermission(MODULES.SALES_PLANS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = {};
      const scopedUserIds = await getCrmHierarchyUserIds(req.auth!);
      if (scopedUserIds) filter.salesmanId = { $in: scopedUserIds };
      if (req.query.salesmanId) filter.salesmanId = req.query.salesmanId;

      const plans = await SalesPlanModel.find(filter)
        .populate('salesmanId', 'name')
        .sort({ planDate: -1 })
        .limit(100)
        .lean();

      const mapped = plans.map((p) => {
        const sm = p.salesmanId as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...p,
          salesmanId: sm && '_id' in sm ? String(sm._id) : p.salesmanId,
          salesmanName: sm?.name,
        };
      });
      return sendSuccess(res, mapped);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/plans',
  authenticate,
  requirePermission(MODULES.SALES_PLANS, PERMISSION_ACTIONS.CREATE),
  validateBody(salesPlanSchema),
  async (req, res, next) => {
    try {
      const planNumber = await generateNextSequenceCode('PLAN', SalesPlanModel, 'planNumber');
      const items = Array.isArray(req.body.items) ? req.body.items : [];
      const created = await SalesPlanModel.create({
        ...req.body,
        planNumber,
        salesmanId: req.body.salesmanId || req.auth!.userId,
        plannedVisitsCount: items.filter((i: { kind: string }) => i.kind === 'CUSTOMER_VISIT').length,
        plannedFollowUpsCount: items.filter((i: { kind: string }) => i.kind === 'LEAD_FOLLOWUP').length,
      });
      return sendSuccess(res, created, 'Sales plan created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/crm/plans/:id',
  authenticate,
  requirePermission(MODULES.SALES_PLANS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const plan = await SalesPlanModel.findById(req.params.id);
      if (!plan) return next(new AppError('Sales plan not found', 404, 'PLAN_NOT_FOUND'));
      Object.assign(plan, req.body);
      if (Array.isArray(plan.items)) {
        plan.completedVisitsCount = plan.items.filter(
          (i) => i.kind === 'CUSTOMER_VISIT' && i.completed,
        ).length;
        plan.completedFollowUpsCount = plan.items.filter(
          (i) => i.kind === 'LEAD_FOLLOWUP' && i.completed,
        ).length;
      }
      await plan.save();
      return sendSuccess(res, plan, 'Sales plan updated');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/sales-targets',
  authenticate,
  requirePermission(MODULES.SALES_TARGETS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = {};
      const scopedUserIds = await getCrmHierarchyUserIds(req.auth!);
      if (scopedUserIds) filter.salesOfficerId = { $in: scopedUserIds };
      const targets = await SalesTargetModel.find(filter)
        .populate('salesOfficerId', 'name email')
        .sort({ createdAt: -1 })
        .lean();
      const mapped = targets.map((t) => {
        const officer = t.salesOfficerId as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...t,
          salesOfficerId: officer && '_id' in officer ? String(officer._id) : t.salesOfficerId,
          salesOfficerName: officer?.name,
        };
      });
      return sendSuccess(res, mapped);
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

crmRouter.patch(
  '/sales-targets/:id',
  authenticate,
  requirePermission(MODULES.SALES_TARGETS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await SalesTargetModel.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
      if (!updated) return next(new AppError('Sales target not found', 404, 'TARGET_NOT_FOUND'));
      return sendSuccess(res, updated, 'Sales target updated');
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.get(
  '/sales-visits',
  authenticate,
  requirePermission(MODULES.SALES_VISITS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const filter: Record<string, unknown> = {};
      const scopedUserIds = await getCrmHierarchyUserIds(req.auth!);
      if (scopedUserIds) filter.salesOfficerId = { $in: scopedUserIds };
      const visits = await SalesVisitModel.find(filter)
        .populate('salesOfficerId', 'name')
        .sort({ visitDate: -1 })
        .lean();
      const mapped = visits.map((v) => {
        const officer = v.salesOfficerId as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...v,
          salesOfficerId: officer && '_id' in officer ? String(officer._id) : v.salesOfficerId,
          salesOfficerName: officer?.name,
        };
      });
      return sendSuccess(res, mapped);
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
        salesOfficerId: req.body.salesOfficerId || req.auth!.userId,
      });
      if (created.leadId && req.body.nextFollowUpDate) {
        await LeadModel.findByIdAndUpdate(created.leadId, { nextFollowUpDate: req.body.nextFollowUpDate });
      }
      return sendSuccess(res, created, 'Sales visit logged', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.patch(
  '/sales-visits/:id',
  authenticate,
  requirePermission(MODULES.SALES_VISITS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await SalesVisitModel.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
      if (!updated) return next(new AppError('Sales visit not found', 404, 'VISIT_NOT_FOUND'));
      return sendSuccess(res, updated, 'Sales visit updated');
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
    // Sync website/app enquiry into Website & Manual Lead medium in NEW stage (avoid duplicate phone/email errors)
    try {
      const existingLead = await checkDuplicateLead({
        phone: req.body.phone,
        email: req.body.email,
        preventByPhone: true,
        preventByEmail: true,
      });
      if (!existingLead) {
        const leadNumber = await generateNextSequenceCode('LD', LeadModel, 'leadNumber');
        await LeadModel.create({
          leadNumber,
          name: req.body.name,
          phone: req.body.phone,
          email: req.body.email,
          companyName: req.body.companyOrFarm,
          farmOrBusinessName: req.body.companyOrFarm,
          city: req.body.city,
          state: req.body.state,
          source: 'WEBSITE',
          medium: 'WEBSITE_MANUAL',
          leadCategory: req.body.type || 'GENERAL',
          businessRequirement: req.body.message,
          notes: req.body.message,
          stage: 'NEW',
          priority: req.body.type === 'DEALERSHIP' || req.body.type === 'BULK_ORDER' ? 'HIGH' : 'MEDIUM',
          statusHistory: [
            {
              toStage: 'NEW',
              changedByName: 'Website Form',
              note: `Submitted via Website ${req.body.type || 'General'} Enquiry`,
              timestamp: new Date(),
            },
          ],
        });
      }
    } catch {
      // Do not fail customer enquiry submission if lead sync hits any edge condition
    }
    await NotificationModel.create({
      recipientRole: 'ADMIN',
      title: `New ${req.body.type} Enquiry`,
      message: `${req.body.name} submitted an enquiry.`,
      category: 'SYSTEM',
      actionUrl: '/crm?tab=CUSTOMERS',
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

// ============================================================================
// CRM Sales Orders Creation & CSV Bulk Import
// ============================================================================
crmRouter.post(
  '/crm/orders',
  authenticate,
  requirePermission(MODULES.ORDERS, PERMISSION_ACTIONS.CREATE),
  validateBody(crmCreateOrderSchema),
  async (req, res, next) => {
    try {
      const customer = await CustomerModel.findOne({ _id: req.body.customerId, isDeleted: false }).lean();
      if (!customer) return next(new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND'));

      const addr = await AddressModel.findOne({ customerId: customer._id, isDeleted: false })
        .sort({ isDefault: -1 })
        .lean();

      const productIds = (req.body.items as Array<{ productId: string }>).map((i) => i.productId);
      const products = await ProductModel.find({
        _id: { $in: productIds },
        isActive: true,
        isDeleted: false,
      });
      const prodMap = new Map(products.map((p) => [String(p._id), p]));

      let subtotal = 0;
      let taxAmount = 0;
      const lineItems: Array<{
        productId: unknown;
        sku: string;
        name: string;
        imageUrl?: string;
        quantity: number;
        unitPrice: number;
        mrp: number;
        gstPercent: number;
        taxAmount: number;
        lineTotal: number;
      }> = [];

      for (const reqItem of req.body.items as Array<{ productId: string; quantity: number }>) {
        const prod = prodMap.get(reqItem.productId);
        if (!prod) return next(new AppError('One or more products are invalid or inactive', 404, 'PRODUCT_NOT_FOUND'));
        const available = Math.max(0, prod.stockQuantity - prod.reservedQuantity);
        if (available < reqItem.quantity) {
          return next(
            new AppError(`Insufficient stock for ${prod.name} (available: ${available})`, 409, 'INSUFFICIENT_STOCK'),
          );
        }
        const calc = calculateGstBreakdown(prod.sellingPrice, reqItem.quantity, prod.gstPercent);
        subtotal = roundMoney(subtotal + calc.lineSubtotal);
        taxAmount = roundMoney(taxAmount + calc.lineTax);
        lineItems.push({
          productId: prod._id,
          sku: prod.sku,
          name: prod.name,
          imageUrl: prod.images?.[0],
          quantity: reqItem.quantity,
          unitPrice: prod.sellingPrice,
          mrp: prod.mrp,
          gstPercent: prod.gstPercent,
          taxAmount: calc.lineTax,
          lineTotal: calc.lineTotal,
        });
      }

      for (const item of lineItems) {
        await ProductModel.updateOne(
          { _id: item.productId },
          { $inc: { reservedQuantity: item.quantity } },
        );
      }

      const shippingFee = subtotal >= 5000 ? 0 : 150;
      const grandTotal = roundMoney(subtotal + taxAmount + shippingFee);
      const orderNumber = `HN-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;

      const order = await OrderModel.create({
        orderNumber,
        customerId: customer._id,
        customerType: 'CUSTOMER',
        customerName: customer.name,
        customerEmail: customer.email,
        orderSource: 'ANDROID',
        items: lineItems,
        shippingAddress: {
          label: addr?.label || 'Registered Location',
          recipientName: addr?.recipientName || customer.name,
          phone: addr?.phone || customer.phone,
          line1: addr?.line1 || customer.address || customer.city || 'India',
          city: addr?.city || customer.city || 'Mohali',
          state: addr?.state || customer.state || 'Punjab',
          pincode: addr?.pincode || customer.pincode || '140301',
          country: addr?.country || 'India',
        },
        subtotal,
        discountAmount: 0,
        taxAmount,
        shippingFee,
        grandTotal,
        orderStatus: 'PENDING_REVIEW',
        paymentStatus: 'PENDING',
        idempotencyKey: `CRM_ORD_${Date.now()}_${customer._id}`,
        stockDeducted: false,
        adminNotes: req.body.notes || `Booked via Sales App by ${req.auth!.name}`,
        statusHistory: [
          {
            status: 'PENDING_REVIEW',
            note: req.body.notes || `Sales order booked by ${req.auth!.name}`,
            updatedBy: req.auth!.userId,
            updatedAt: new Date(),
          },
        ],
      });

      await OrderItemModel.insertMany(
        lineItems.map((item) => ({
          orderId: order._id,
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          gstPercent: item.gstPercent,
          taxAmount: item.taxAmount,
          lineTotal: item.lineTotal,
        })),
      );

      await PaymentModel.create({
        orderId: order._id,
        orderNumber: order.orderNumber,
        customerId: customer._id,
        provider: 'OFFLINE',
        amount: grandTotal,
        currency: 'INR',
        status: 'PENDING',
      });

      await recordAuditLog({
        req,
        action: 'CRM_CREATE_ORDER',
        module: MODULES.ORDERS,
        entityType: 'Order',
        entityId: String(order._id),
      });

      return sendSuccess(res, order, 'Sales order created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

crmRouter.post(
  '/crm/orders/bulk-import',
  authenticate,
  requirePermission(MODULES.ORDERS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const rows = Array.isArray(req.body.orders) ? req.body.orders : [];
      if (rows.length === 0) return next(new AppError('No order rows provided', 400, 'EMPTY_IMPORT'));

      let createdCount = 0;
      let skippedCount = 0;
      const errors: Array<{ row: number; reason: string }> = [];

      for (let idx = 0; idx < Math.min(rows.length, 200); idx += 1) {
        const row = rows[idx] as Record<string, unknown>;
        const customerKey = String(row.customerEmail || row.customerPhone || '').trim();
        const sku = String(row.sku || '').trim().toUpperCase();
        const quantity = Number(row.quantity || 0);

        if (!customerKey || !sku || !Number.isFinite(quantity) || quantity < 1) {
          skippedCount += 1;
          errors.push({ row: idx + 1, reason: 'Missing valid customerEmail/customerPhone, sku, or quantity' });
          continue;
        }

        const customer = await CustomerModel.findOne({
          isDeleted: false,
          $or: [{ email: customerKey.toLowerCase() }, { phone: customerKey }],
        }).lean();
        if (!customer) {
          skippedCount += 1;
          errors.push({ row: idx + 1, reason: `Customer not found: ${customerKey}` });
          continue;
        }

        const prod = await ProductModel.findOne({ sku, isActive: true, isDeleted: false });
        if (!prod) {
          skippedCount += 1;
          errors.push({ row: idx + 1, reason: `Product SKU not found/inactive: ${sku}` });
          continue;
        }
        const available = Math.max(0, prod.stockQuantity - prod.reservedQuantity);
        if (available < quantity) {
          skippedCount += 1;
          errors.push({ row: idx + 1, reason: `Insufficient stock for ${sku} (available ${available})` });
          continue;
        }

        const calc = calculateGstBreakdown(prod.sellingPrice, quantity, prod.gstPercent);
        const shippingFee = calc.lineSubtotal >= 5000 ? 0 : 150;
        const grandTotal = roundMoney(calc.lineTotal + shippingFee);
        const orderNumber = `HN-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;

        await ProductModel.updateOne({ _id: prod._id }, { $inc: { reservedQuantity: quantity } });
        const order = await OrderModel.create({
          orderNumber,
          customerId: customer._id,
          customerType: 'CUSTOMER',
          customerName: customer.name,
          customerEmail: customer.email,
          orderSource: 'ANDROID',
          items: [
            {
              productId: prod._id,
              sku: prod.sku,
              name: prod.name,
              imageUrl: prod.images?.[0],
              quantity,
              unitPrice: prod.sellingPrice,
              mrp: prod.mrp,
              gstPercent: prod.gstPercent,
              taxAmount: calc.lineTax,
              lineTotal: calc.lineTotal,
            },
          ],
          shippingAddress: {
            label: 'CSV Import',
            recipientName: customer.name,
            phone: customer.phone,
            line1: customer.address || customer.city || 'India',
            city: customer.city || 'Mohali',
            state: customer.state || 'Punjab',
            pincode: customer.pincode || '140301',
            country: 'India',
          },
          subtotal: calc.lineSubtotal,
          discountAmount: 0,
          taxAmount: calc.lineTax,
          shippingFee,
          grandTotal,
          orderStatus: 'PENDING_REVIEW',
          paymentStatus: 'PENDING',
          idempotencyKey: `CSV_ORD_${Date.now()}_${idx}_${customer._id}`,
          stockDeducted: false,
          adminNotes: row.notes ? String(row.notes) : `CSV import by ${req.auth!.name}`,
          statusHistory: [
            {
              status: 'PENDING_REVIEW',
              note: `Imported via CSV by ${req.auth!.name}`,
              updatedBy: req.auth!.userId,
              updatedAt: new Date(),
            },
          ],
        });

        await OrderItemModel.create({
          orderId: order._id,
          productId: prod._id,
          sku: prod.sku,
          name: prod.name,
          quantity,
          unitPrice: prod.sellingPrice,
          gstPercent: prod.gstPercent,
          taxAmount: calc.lineTax,
          lineTotal: calc.lineTotal,
        });

        createdCount += 1;
      }

      return sendSuccess(
        res,
        { createdCount, skippedCount, errors },
        'Order CSV import completed',
      );
    } catch (err) {
      return next(err);
    }
  },
);
