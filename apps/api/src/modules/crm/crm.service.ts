import mongoose from 'mongoose';
import { LEAD_STAGES, ROLES } from '@holstein/constants';
import type { AuthenticatedContext } from '../../middleware/auth';
import {
  AnimalModel,
  AttendanceModel,
  BranchModel,
  CategoryModel,
  CrmTaskModel,
  CustomerModel,
  DepartmentModel,
  DesignationModel,
  EmployeeModel,
  FarmModel,
  FarmerModel,
  InvoiceModel,
  LeadModel,
  LeaveRequestModel,
  MedicineModel,
  OrderModel,
  OrganizationModel,
  PaymentModel,
  ProductModel,
  RegionModel,
  RoundRobinRuleModel,
  SalesPlanModel,
  TeamModel,
  UserModel,
  WorkShiftModel,
} from '../../models';

export const ADMIN_CRM_BROAD_ROLES = new Set<string>([
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.CRM_MANAGER,
  ROLES.NATIONAL_SALES_MANAGER,
]);

export const MANAGER_CRM_ROLES = new Set<string>([
  ROLES.REGIONAL_MANAGER,
  ROLES.BRANCH_MANAGER,
  ROLES.SALES_MANAGER,
  ROLES.AREA_MANAGER,
  ROLES.TERRITORY_MANAGER,
]);

export const THIRD_PARTY_SOURCES = new Set<string>([
  'INDIAMART',
  'TRADEINDIA',
  'JUSTDIAL',
  'META_ADS',
  'GOOGLE_ADS',
  'THIRD_PARTY_API',
]);

export function resolveLeadMedium(source?: string, explicitMedium?: string): 'WEBSITE_MANUAL' | 'BULK_IMPORT' | 'THIRD_PARTY' {
  if (explicitMedium === 'THIRD_PARTY' || explicitMedium === 'BULK_IMPORT' || explicitMedium === 'WEBSITE_MANUAL') {
    return explicitMedium;
  }
  const s = String(source || '').toUpperCase();
  if (s === 'BULK_IMPORT') return 'BULK_IMPORT';
  if (THIRD_PARTY_SOURCES.has(s)) return 'THIRD_PARTY';
  return 'WEBSITE_MANUAL';
}

export const CORE_PIPELINE_STAGE_DEFS: Array<{
  key: string;
  label: string;
  color: string;
  order: number;
  isDefault?: boolean;
  isWonStage?: boolean;
  isLostStage?: boolean;
  isActive: boolean;
}> = [
  { key: 'NEW', label: 'New', color: '#1d4ed8', order: 1, isDefault: true, isActive: true },
  { key: 'ASSIGNED', label: 'Assigned to Telecaller', color: '#1d4ed8', order: 2, isActive: true },
  { key: 'CUSTOMER_DID_NOT_RESPOND', label: 'Customer Did Not Respond', color: '#d97706', order: 3, isActive: true },
  { key: 'FOLLOW_UP_1', label: 'Follow Up 1', color: '#0284c7', order: 4, isActive: true },
  { key: 'FOLLOW_UP_1_DID_NOT_RESPOND', label: 'Follow Up 1 No Response', color: '#b45309', order: 5, isActive: true },
  { key: 'FOLLOW_UP_REQUIRED', label: 'Follow Up Required', color: '#a57c36', order: 6, isActive: true },
  { key: 'CONFIRMED', label: 'Confirmed (For Sales Team)', color: '#15803d', order: 7, isActive: true },
  { key: 'TRANSFERRED_TO_SALES', label: 'Transferred to Sales Team', color: '#0f766e', order: 8, isActive: true },
  { key: 'WON', label: 'Won', color: '#15803d', order: 9, isWonStage: true, isActive: true },
  { key: 'NOT_MATURED', label: 'Lead Not Matured', color: '#6b7280', order: 10, isLostStage: true, isActive: true },
  { key: 'LOST', label: 'Lost', color: '#dc2626', order: 11, isLostStage: true, isActive: true },
];

export function getTodayDateIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function generateNextSequenceCode(
  prefix: string,
  model: mongoose.Model<any>,
  field: string,
): Promise<string> {
  const cleanPrefix = prefix.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const docs = await model
    .find({ [field]: { $regex: new RegExp(`^${cleanPrefix}\\d+$`, 'i') } })
    .select(field)
    .lean();

  let maxNum = 0;
  const rx = new RegExp(`^${cleanPrefix}(\\d+)$`, 'i');
  for (const d of docs) {
    const raw = String((d as Record<string, unknown>)[field] || '').trim();
    const m = raw.match(rx);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }

  let nextNum = maxNum + 1;
  let candidate = `${cleanPrefix}${String(nextNum).padStart(3, '0')}`;
  while (await model.exists({ [field]: candidate })) {
    nextNum += 1;
    candidate = `${cleanPrefix}${String(nextNum).padStart(3, '0')}`;
  }
  return candidate;
}

let nomenclatureMigrationPromise: Promise<void> | null = null;

async function normalizeModelCodes(
  model: mongoose.Model<any>,
  field: string,
  prefix: string,
  extraSync?: (docId: unknown, oldVal: string, newVal: string) => Promise<void>,
) {
  const dirtyDocs = await model
    .find({
      $or: [
        { [field]: { $exists: false } },
        { [field]: null },
        { [field]: '' },
        { [field]: /[-_/]/ },
        { [field]: { $not: new RegExp(`^${prefix}\\d+$`, 'i') } },
      ],
    })
    .sort({ sortOrder: 1, createdAt: 1, _id: 1 })
    .select(`_id ${field}`)
    .lean();

  if (dirtyDocs.length === 0) return;

  for (const doc of dirtyDocs) {
    const oldVal = String((doc as Record<string, unknown>)[field] || '');
    const nextCode = await generateNextSequenceCode(prefix, model, field);
    await model.updateOne({ _id: doc._id }, { $set: { [field]: nextCode } });
    if (extraSync) {
      await extraSync(doc._id, oldVal, nextCode);
    }
  }
}

/**
 * Ensures all entity codes across the database use clean zero-separator
 * nomenclature (e.g. E001, P001, C001, O001, L001, T001, A001, F001).
 */
export function ensureCleanNomenclatureMigrated(force = false): Promise<void> {
  if (!force && nomenclatureMigrationPromise) return nomenclatureMigrationPromise;
  nomenclatureMigrationPromise = (async () => {
    try {
      await normalizeModelCodes(OrganizationModel, 'code', 'H');
      await normalizeModelCodes(RegionModel, 'code', 'R');
      await normalizeModelCodes(BranchModel, 'code', 'B');
      await normalizeModelCodes(CategoryModel, 'code', 'C');
      await normalizeModelCodes(ProductModel, 'sku', 'P');
      await normalizeModelCodes(EmployeeModel, 'employeeCode', 'E');
      await normalizeModelCodes(CustomerModel, 'customerCode', 'CU');
      await normalizeModelCodes(LeadModel, 'leadNumber', 'L');
      await normalizeModelCodes(CrmTaskModel, 'taskNumber', 'T');
      await normalizeModelCodes(SalesPlanModel, 'planNumber', 'S');
      await normalizeModelCodes(FarmModel, 'code', 'F');
      await normalizeModelCodes(FarmerModel, 'farmerCode', 'FR');
      await normalizeModelCodes(AnimalModel, 'animalCode', 'A');
      await normalizeModelCodes(MedicineModel, 'code', 'M');
      await normalizeModelCodes(LeaveRequestModel, 'leaveNumber', 'LV');
      await normalizeModelCodes(DepartmentModel, 'code', 'D');
      await normalizeModelCodes(DesignationModel, 'code', 'DG');
      await normalizeModelCodes(TeamModel, 'code', 'TM');
      await normalizeModelCodes(WorkShiftModel, 'code', 'SH');
      await normalizeModelCodes(OrderModel, 'orderNumber', 'O', async (orderId, _oldVal, nextOrderNo) => {
        await PaymentModel.updateMany({ orderId }, { $set: { orderNumber: nextOrderNo } });
      });
      await normalizeModelCodes(InvoiceModel, 'invoiceNumber', 'I');
    } catch {
      // Reset lock on transient error so future requests can retry cleanly
      nomenclatureMigrationPromise = null;
    }
  })();
  return nomenclatureMigrationPromise;
}

export async function ensureDefaultRoundRobinRule() {
  let rule = await RoundRobinRuleModel.findOne();
  if (!rule) {
    rule = await RoundRobinRuleModel.create({
      name: 'Default Telecaller & Lead Distribution',
      isEnabled: true,
      isPaused: false,
      autoAssignOnLeadCreate: false,
      onlyPresentEmployees: false,
      respectRegion: false,
      respectArea: false,
      respectTerritory: false,
      preventDuplicateByPhone: true,
      preventDuplicateByEmail: true,
      pipelineStages: CORE_PIPELINE_STAGE_DEFS,
    });
  } else {
    const existingKeys = new Set((rule.pipelineStages || []).map((s: { key: string }) => s.key));
    const missing = CORE_PIPELINE_STAGE_DEFS.filter((def) => !existingKeys.has(def.key));
    if (missing.length > 0) {
      rule.pipelineStages = [...(rule.pipelineStages || []), ...missing];
      await rule.save();
    }
  }
  return rule;
}

/**
 * Enforces the 1-to-1 unique Task per Lead ID invariant:
 * - Creates the single task for the lead if none exists yet
 * - Updates assignee/stage metadata on the existing task otherwise (never duplicates)
 */
export async function ensureUniqueTaskForLead(params: {
  lead: {
    _id: mongoose.Types.ObjectId | string;
    leadNumber?: string;
    name: string;
    stage?: string;
    priority?: string;
    assignedToId?: mongoose.Types.ObjectId | string;
    nextFollowUpDate?: Date | string | null;
    productInterest?: string;
  };
  actorId?: string;
  actorName?: string;
  note?: string;
}) {
  const { lead, actorId, actorName, note } = params;
  const assignee = lead.assignedToId || actorId;
  if (!assignee) return null;

  const existing = await CrmTaskModel.findOne({ leadId: lead._id, isDeleted: false });
  if (existing) {
    let changed = false;
    if (lead.assignedToId && String(existing.assignedToId) !== String(lead.assignedToId)) {
      existing.assignedToId = lead.assignedToId as any;
      existing.history.push({
        action: 'REASSIGNED',
        fromStatus: existing.status,
        toStatus: existing.status,
        byName: actorName || 'CRM System',
        note: note || `Lead reassigned (Stage: ${lead.stage || 'NEW'})`,
        at: new Date(),
      });
      changed = true;
    }
    if (lead.stage && existing.stageAtCreation !== lead.stage) {
      existing.stageAtCreation = lead.stage;
      if (lead.stage === 'WON') {
        existing.status = 'COMPLETED';
        existing.completedAt = existing.completedAt || new Date();
      } else if (lead.stage === 'LOST' || lead.stage === 'NOT_MATURED') {
        existing.status = 'CANCELLED';
      } else if (existing.status === 'NEW' && lead.stage === 'ASSIGNED') {
        existing.status = 'PENDING';
      }
      if (note) {
        existing.history.push({
          action: 'LEAD_STAGE_SYNC',
          fromStatus: existing.status,
          toStatus: existing.status,
          byName: actorName || 'CRM System',
          note,
          at: new Date(),
        });
      }
      changed = true;
    }
    if (changed) await existing.save();
    return existing;
  }

  const taskNumber = await generateNextSequenceCode('T', CrmTaskModel, 'taskNumber');
  const dueDate = lead.nextFollowUpDate
    ? new Date(lead.nextFollowUpDate)
    : new Date(Date.now() + 24 * 60 * 60 * 1000);

  return CrmTaskModel.create({
    taskNumber,
    title: `${lead.leadNumber || 'LEAD'} — ${lead.name}${lead.productInterest ? ` (${lead.productInterest})` : ''}`,
    description: `Unique lead follow-up task for ${lead.name}`,
    taskType: 'FOLLOW_UP',
    relatedType: 'LEAD',
    leadId: lead._id,
    assignedToId: assignee,
    assignedById: actorId || assignee,
    createdById: actorId || assignee,
    priority: (lead.priority as any) || 'MEDIUM',
    dueDate,
    status: lead.stage === 'WON' ? 'COMPLETED' : 'PENDING',
    stageAtCreation: lead.stage || 'NEW',
    history: [
      {
        action: 'CREATED',
        toStatus: 'PENDING',
        byName: actorName || 'CRM System',
        note: note || `Unique task created for lead ${lead.leadNumber || lead.name}`,
        at: new Date(),
      },
    ],
  });
}

export async function getCrmHierarchyUserIds(auth: AuthenticatedContext): Promise<string[] | null> {
  if (ADMIN_CRM_BROAD_ROLES.has(auth.roleCode)) {
    return null; // Full visibility
  }
  if (MANAGER_CRM_ROLES.has(auth.roleCode)) {
    const reports = await UserModel.find({
      isDeleted: false,
      $or: [{ _id: auth.userId }, { managerId: auth.userId }],
    })
      .select('_id')
      .lean();
    const ids = new Set(reports.map((r) => String(r._id)));
    ids.add(auth.userId);
    return Array.from(ids);
  }
  return [auth.userId];
}

export interface EligibleSalesmanCandidate {
  userId: string;
  name: string;
  email: string;
  region?: string;
  area?: string;
  territory?: string;
}

export async function findEligibleSalesmen(params: {
  rule: {
    eligibleUserIds?: mongoose.Types.ObjectId[];
    onlyPresentEmployees?: boolean;
    respectRegion?: boolean;
    respectArea?: boolean;
    respectTerritory?: boolean;
    region?: string;
    area?: string;
    territory?: string;
    teamName?: string;
  };
  leadLocation?: { region?: string; area?: string; territory?: string };
  teamScope?: 'TELECALLER' | 'FIELD_SALES' | 'ALL';
}): Promise<EligibleSalesmanCandidate[]> {
  const { rule, leadLocation, teamScope = 'ALL' } = params;

  const empFilter: Record<string, unknown> = {
    isActive: true,
    employmentStatus: 'ACTIVE',
    crmAssignmentEligible: true,
  };
  if (teamScope === 'TELECALLER') {
    empFilter.assignedRoleCode = ROLES.TELECALLER;
  } else if (teamScope === 'FIELD_SALES') {
    empFilter.isSalesman = true;
    empFilter.assignedRoleCode = {
      $in: [
        ROLES.SALESMAN,
        ROLES.SALES_OFFICER,
        ROLES.TERRITORY_MANAGER,
        ROLES.AREA_MANAGER,
        ROLES.SALES_MANAGER,
      ],
    };
  } else {
    empFilter.$or = [{ isSalesman: true }, { assignedRoleCode: ROLES.TELECALLER }];
  }

  if (rule.eligibleUserIds && rule.eligibleUserIds.length > 0 && teamScope === 'ALL') {
    empFilter.userId = { $in: rule.eligibleUserIds };
  }
  if (rule.teamName) {
    empFilter.teamName = new RegExp(`^${rule.teamName.trim()}$`, 'i');
  }

  const targetRegion = leadLocation?.region || rule.region;
  const targetArea = leadLocation?.area || rule.area;
  const targetTerritory = leadLocation?.territory || rule.territory;

  if (rule.respectRegion && targetRegion) {
    empFilter.region = new RegExp(`^${targetRegion.trim()}$`, 'i');
  }
  if (rule.respectArea && targetArea) {
    empFilter.area = new RegExp(`^${targetArea.trim()}$`, 'i');
  }
  if (rule.respectTerritory && targetTerritory) {
    empFilter.territory = new RegExp(`^${targetTerritory.trim()}$`, 'i');
  }

  const employees = await EmployeeModel.find(empFilter)
    .populate('userId', 'name email roleCode isActive isDeleted')
    .sort({ employeeCode: 1, createdAt: 1 })
    .lean();

  let candidates: EligibleSalesmanCandidate[] = [];
  for (const emp of employees) {
    const userDoc = emp.userId as unknown as {
      _id: mongoose.Types.ObjectId;
      name: string;
      email: string;
      roleCode?: string;
      isActive: boolean;
      isDeleted: boolean;
    } | null;

    if (!userDoc || !userDoc.isActive || userDoc.isDeleted) continue;

    candidates.push({
      userId: String(userDoc._id),
      name: userDoc.name || emp.fullName || 'Team Member',
      email: userDoc.email || emp.email || '',
      region: emp.region,
      area: emp.area,
      territory: emp.territory,
    });
  }

  // Fallback if no explicit EmployeeModel records match yet
  if (
    candidates.length === 0 &&
    !(rule.respectRegion && targetRegion) &&
    !(rule.respectArea && targetArea) &&
    !(rule.respectTerritory && targetTerritory)
  ) {
    const fallbackRoles =
      teamScope === 'TELECALLER'
        ? [ROLES.TELECALLER]
        : teamScope === 'FIELD_SALES'
          ? [ROLES.SALESMAN, ROLES.SALES_OFFICER, ROLES.TERRITORY_MANAGER]
          : [ROLES.TELECALLER, ROLES.SALESMAN, ROLES.SALES_OFFICER, ROLES.SALES_MANAGER];
    const fallbackUsers = await UserModel.find({
      isActive: true,
      isDeleted: false,
      roleCode: { $in: fallbackRoles },
    })
      .sort({ createdAt: 1 })
      .lean();
    candidates = fallbackUsers.map((u) => ({
      userId: String(u._id),
      name: u.name,
      email: u.email,
      region: u.region,
      area: u.area,
      territory: u.territory,
    }));
  }

  if (rule.onlyPresentEmployees && candidates.length > 0) {
    const todayIso = getTodayDateIso();
    const presentRecords = await AttendanceModel.find({
      date: todayIso,
      userId: { $in: candidates.map((c) => c.userId) },
      status: { $in: ['PRESENT', 'LATE'] },
    })
      .select('userId')
      .lean();
    const presentSet = new Set(presentRecords.map((r) => String(r.userId)));
    candidates = candidates.filter((c) => presentSet.has(c.userId));
  }

  return candidates;
}

/**
 * Concurrency-safe Round-Robin slot selector using atomic MongoDB $inc on currentCursorIndex.
 */
export async function pickNextRoundRobinSalesman(
  ruleId: string,
  candidates: EligibleSalesmanCandidate[],
): Promise<EligibleSalesmanCandidate | null> {
  if (candidates.length === 0) return null;

  const prevRule = await RoundRobinRuleModel.findByIdAndUpdate(
    ruleId,
    { $inc: { currentCursorIndex: 1, totalAssignedCount: 1 } },
    { new: false },
  ).lean();

  const rawCursor = prevRule?.currentCursorIndex ?? 0;
  const idx = Math.abs(rawCursor) % candidates.length;
  return candidates[idx];
}

export async function checkDuplicateLead(params: {
  phone?: string;
  email?: string;
  preventByPhone: boolean;
  preventByEmail: boolean;
  excludeId?: string;
}) {
  const orConditions: Array<Record<string, unknown>> = [];
  if (params.preventByPhone && params.phone) {
    orConditions.push({ phone: params.phone.trim() });
  }
  if (params.preventByEmail && params.email) {
    orConditions.push({ email: params.email.trim().toLowerCase() });
  }
  if (orConditions.length === 0) return null;

  const query: Record<string, unknown> = {
    isDeleted: false,
    $or: orConditions,
  };
  if (params.excludeId) {
    query._id = { $ne: params.excludeId };
  }
  return LeadModel.findOne(query).lean();
}
