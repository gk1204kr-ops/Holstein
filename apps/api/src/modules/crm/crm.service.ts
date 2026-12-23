import mongoose from 'mongoose';
import { LEAD_STAGES, ROLES } from '@holstein/constants';
import type { AuthenticatedContext } from '../../middleware/auth';
import {
  AttendanceModel,
  EmployeeModel,
  LeadModel,
  RoundRobinRuleModel,
  UserModel,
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
  const count = await model.countDocuments();
  const suffix = String(count + 1001);
  let candidate = `${prefix}-${suffix}`;
  // Safeguard against collisions if items were deleted
  let exists = await model.exists({ [field]: candidate });
  let step = 1;
  while (exists) {
    candidate = `${prefix}-${count + 1001 + step}`;
    exists = await model.exists({ [field]: candidate });
    step += 1;
  }
  return candidate;
}

export async function ensureDefaultRoundRobinRule() {
  let rule = await RoundRobinRuleModel.findOne();
  if (!rule) {
    rule = await RoundRobinRuleModel.create({
      name: 'Default Sales Lead Distribution',
      isEnabled: true,
      isPaused: false,
      autoAssignOnLeadCreate: true,
      onlyPresentEmployees: false,
      respectRegion: false,
      respectArea: false,
      respectTerritory: false,
      preventDuplicateByPhone: true,
      preventDuplicateByEmail: true,
      pipelineStages: LEAD_STAGES.map((stage, idx) => ({
        key: stage,
        label: stage.replace(/_/g, ' '),
        color:
          stage === 'WON'
            ? '#15803d'
            : stage === 'LOST'
              ? '#dc2626'
              : idx <= 2
                ? '#1d4ed8'
                : '#a57c36',
        order: idx + 1,
        isDefault: stage === 'NEW',
        isWonStage: stage === 'WON',
        isLostStage: stage === 'LOST',
        isActive: true,
      })),
    });
  }
  return rule;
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
}): Promise<EligibleSalesmanCandidate[]> {
  const { rule, leadLocation } = params;

  const empFilter: Record<string, unknown> = {
    isActive: true,
    employmentStatus: 'ACTIVE',
    isSalesman: true,
    crmAssignmentEligible: true,
  };

  if (rule.eligibleUserIds && rule.eligibleUserIds.length > 0) {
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
    .populate('userId', 'name email isActive isDeleted')
    .sort({ employeeCode: 1, createdAt: 1 })
    .lean();

  let candidates: EligibleSalesmanCandidate[] = [];
  for (const emp of employees) {
    const userDoc = emp.userId as unknown as {
      _id: mongoose.Types.ObjectId;
      name: string;
      email: string;
      isActive: boolean;
      isDeleted: boolean;
    } | null;

    if (!userDoc || !userDoc.isActive || userDoc.isDeleted) continue;

    candidates.push({
      userId: String(userDoc._id),
      name: userDoc.name || emp.fullName || 'Sales Officer',
      email: userDoc.email || emp.email || '',
      region: emp.region,
      area: emp.area,
      territory: emp.territory,
    });
  }

  // Fallback if no explicit EmployeeModel CRM records exist yet for global rule without location filters:
  // include active SALES_OFFICER / SALES_MANAGER / TERRITORY_MANAGER users only when no employee salesmen exist
  if (
    candidates.length === 0 &&
    !(rule.respectRegion && targetRegion) &&
    !(rule.respectArea && targetArea) &&
    !(rule.respectTerritory && targetTerritory) &&
    (!rule.eligibleUserIds || rule.eligibleUserIds.length === 0)
  ) {
    const fallbackUsers = await UserModel.find({
      isActive: true,
      isDeleted: false,
      roleCode: { $in: [ROLES.SALESMAN, ROLES.SALES_OFFICER, ROLES.SALES_MANAGER, ROLES.TERRITORY_MANAGER] },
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
