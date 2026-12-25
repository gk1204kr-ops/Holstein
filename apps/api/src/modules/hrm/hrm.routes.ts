import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS, ROLES } from '@holstein/constants';
import { holidaySchema, hrmEmployeeSchema, leaveRequestSchema } from '@holstein/shared-validation';
import {
  AttendanceModel,
  DepartmentModel,
  DesignationModel,
  EmployeeModel,
  HolidayModel,
  LeaveRequestModel,
  LeaveTypeModel,
  NotificationModel,
  OrganizationModel,
  TeamModel,
  UserModel,
  WorkShiftModel,
} from '../../models';
import { authenticate, type AuthenticatedContext } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog, sanitizeAuditSnapshot } from '../../middleware/audit';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';
import { generateNextSequenceCode, getTodayDateIso } from '../crm/crm.service';

export const hrmRouter: Router = Router();

const HR_BROAD_ROLES = new Set<string>([
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.HR_MANAGER,
  ROLES.HR_EXECUTIVE,
]);

const HR_MANAGER_ROLES = new Set<string>([
  ROLES.REGIONAL_MANAGER,
  ROLES.BRANCH_MANAGER,
  ROLES.CRM_MANAGER,
  ROLES.NATIONAL_SALES_MANAGER,
  ROLES.SALES_MANAGER,
  ROLES.AREA_MANAGER,
  ROLES.FARM_MANAGER,
]);

function formatClockTime(date?: Date | string | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function mapAttendanceRow(rec: any) {
  const emp = rec.employeeId && typeof rec.employeeId === 'object' ? rec.employeeId : null;
  const user = rec.userId && typeof rec.userId === 'object' ? rec.userId : null;
  const corr = rec.correctionRequest
    ? {
        ...rec.correctionRequest,
        requestedIn: rec.correctionRequest.requestedIn,
        requestedOut: rec.correctionRequest.requestedOut,
      }
    : undefined;
  return {
    ...rec,
    employeeId: emp?._id ? String(emp._id) : String(rec.employeeId),
    employeeCode: emp?.employeeCode,
    employeeName: emp?.fullName || user?.name || 'Employee',
    department: emp?.department,
    teamName: emp?.teamName,
    userId: user?._id ? String(user._id) : String(rec.userId),
    displayDate: formatDisplayDate(rec.date),
    inFormatted: formatClockTime(rec.checkInTime),
    outFormatted: formatClockTime(rec.checkOutTime),
    durationFormatted: rec.durationFormatted || formatDurationHMS(rec.durationSeconds || 0),
    correctionRequest: corr,
  };
}

async function ensureHrmDefaults() {
  const [deptCount, desigCount, shiftCount, leaveTypeCount] = await Promise.all([
    DepartmentModel.countDocuments(),
    DesignationModel.countDocuments(),
    WorkShiftModel.countDocuments(),
    LeaveTypeModel.countDocuments(),
  ]);

  if (deptCount === 0) {
    await DepartmentModel.insertMany([
      { name: 'Sales & Distribution', code: 'SALES', description: 'Field sales, leads, dealers & regional accounts' },
      { name: 'Veterinary Operations', code: 'VET', description: 'Herd healthcare & farm advisory' },
      { name: 'Dairy Farm Operations', code: 'DAIRY', description: 'Farm management & milk procurement' },
      { name: 'Quality Assurance', code: 'QA', description: 'Feed & milk laboratory quality control' },
      { name: 'Human Resources', code: 'HR', description: 'Workforce, attendance, leaves & payroll' },
      { name: 'Administration', code: 'ADMIN', description: 'Executive leadership & operations' },
    ]).catch(() => undefined);
  }

  if (desigCount === 0) {
    await DesignationModel.insertMany([
      { name: 'Sales Officer', code: 'SO', department: 'Sales & Distribution', level: 1 },
      { name: 'Territory Manager', code: 'TM', department: 'Sales & Distribution', level: 2 },
      { name: 'Area Sales Manager', code: 'ASM', department: 'Sales & Distribution', level: 3 },
      { name: 'Sales Manager', code: 'SM', department: 'Sales & Distribution', level: 4 },
      { name: 'CRM Manager', code: 'CRM_MGR', department: 'Sales & Distribution', level: 5 },
      { name: 'Regional Sales Manager', code: 'RSM', department: 'Sales & Distribution', level: 6 },
      { name: 'HR Executive', code: 'HRE', department: 'Human Resources', level: 2 },
      { name: 'HR Manager', code: 'HRM', department: 'Human Resources', level: 5 },
      { name: 'Veterinary Officer', code: 'VO', department: 'Veterinary Operations', level: 3 },
      { name: 'Milk Collector', code: 'MC', department: 'Dairy Farm Operations', level: 1 },
    ]).catch(() => undefined);
  }

  if (shiftCount === 0) {
    await WorkShiftModel.create({
      name: 'Standard Dairy Day Shift (9:30 AM - 6:30 PM)',
      code: 'DAY-STD',
      startTime: '09:30',
      endTime: '18:30',
      graceMinutes: 15,
      halfDayMinutes: 240,
      weeklyOffDays: [0],
      timezone: 'India Standard Time',
      isDefault: true,
    }).catch(() => undefined);
  }

  if (leaveTypeCount === 0) {
    await LeaveTypeModel.insertMany([
      { name: 'Casual Leave', code: 'CL', annualQuota: 12, isPaid: true, carryForward: false },
      { name: 'Sick Leave', code: 'SL', annualQuota: 10, isPaid: true, carryForward: false },
      { name: 'Earned / Annual Leave', code: 'EL', annualQuota: 15, isPaid: true, carryForward: true },
      { name: 'Privilege Leave', code: 'PL', annualQuota: 12, isPaid: true, carryForward: true },
      { name: 'Unpaid Leave', code: 'UL', annualQuota: 30, isPaid: false, carryForward: false },
      { name: 'Compensatory Off', code: 'CO', annualQuota: 6, isPaid: true, carryForward: false },
    ]).catch(() => undefined);
  }

  // Sync any existing enterprise users missing an EmployeeModel record
  const org = await OrganizationModel.findOne({ isDeleted: false }).lean();
  if (org) {
    const [users, existingEmps] = await Promise.all([
      UserModel.find({
        isDeleted: false,
        roleCode: { $nin: [ROLES.CUSTOMER, ROLES.DEALER] },
      }).lean(),
      EmployeeModel.find().select('userId').lean(),
    ]);
    const linkedUsers = new Set(existingEmps.map((e) => String(e.userId)));
    const salesRoles = new Set<string>([
      ROLES.SALESMAN,
      ROLES.SALES_OFFICER,
      ROLES.SALES_MANAGER,
      ROLES.AREA_MANAGER,
      ROLES.TERRITORY_MANAGER,
      ROLES.CRM_MANAGER,
      ROLES.NATIONAL_SALES_MANAGER,
    ]);

    for (const u of users) {
      if (linkedUsers.has(String(u._id))) continue;
      const empCode = await generateNextSequenceCode('EMP', EmployeeModel, 'employeeCode');
      const isSales = salesRoles.has(u.roleCode);
      await EmployeeModel.create({
        userId: u._id,
        employeeCode: empCode,
        fullName: u.name,
        email: u.email,
        mobile: u.phone,
        department: isSales
          ? 'Sales & Distribution'
          : u.roleCode.includes('HR')
            ? 'Human Resources'
            : u.roleCode === ROLES.VETERINARY_OFFICER
              ? 'Veterinary Operations'
              : 'Administration',
        designation: u.roleCode.replace(/_/g, ' '),
        reportingManagerId: u.managerId,
        teamName: u.teamName,
        region: u.region,
        area: u.area,
        territory: u.territory,
        assignedRoleCode: u.roleCode,
        isSalesman: isSales,
        crmAssignmentEligible: isSales && u.isActive,
        employmentStatus: u.isActive ? 'ACTIVE' : 'INACTIVE',
        organizationId: u.organizationId || org._id,
        branchId: u.branchId,
        regionId: u.regionId,
        isActive: u.isActive,
        leaveBalances: {
          CL: { total: 12, used: 0 },
          SL: { total: 10, used: 0 },
          EL: { total: 15, used: 0 },
        },
      }).catch(() => undefined);
    }
  }
}

async function resolveMyEmployee(auth: AuthenticatedContext) {
  await ensureHrmDefaults();
  let emp = await EmployeeModel.findOne({ userId: auth.userId });
  if (!emp) {
    const user = await UserModel.findById(auth.userId).lean();
    const org = await OrganizationModel.findOne({ isDeleted: false }).lean();
    if (user && org) {
      const code = await generateNextSequenceCode('EMP', EmployeeModel, 'employeeCode');
      emp = await EmployeeModel.create({
        userId: user._id,
        employeeCode: code,
        fullName: user.name,
        email: user.email,
        mobile: user.phone,
        department: 'Administration',
        designation: user.roleCode.replace(/_/g, ' '),
        assignedRoleCode: user.roleCode,
        organizationId: user.organizationId || org._id,
        isActive: user.isActive,
      });
    }
  }
  return emp;
}

async function getScopedEmployeeIds(auth: AuthenticatedContext): Promise<string[] | null> {
  if (HR_BROAD_ROLES.has(auth.roleCode)) return null;
  if (HR_MANAGER_ROLES.has(auth.roleCode)) {
    const reports = await EmployeeModel.find({
      $or: [{ userId: auth.userId }, { reportingManagerId: auth.userId }],
    })
      .select('_id')
      .lean();
    return reports.map((r) => String(r._id));
  }
  const me = await EmployeeModel.findOne({ userId: auth.userId }).select('_id').lean();
  return me ? [String(me._id)] : [];
}

// ============================================================================
// HRM Dashboard Analytics
// ============================================================================
hrmRouter.get(
  '/hrm/dashboard',
  authenticate,
  requirePermission(MODULES.ATTENDANCE, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      await ensureHrmDefaults();
      const myEmp = await resolveMyEmployee(req.auth!);
      const todayIso = getTodayDateIso();
      const targetMonth =
        typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
          ? req.query.month
          : todayIso.slice(0, 7);

      const [employees, todayAttendance, monthAttendance, pendingLeaves, pendingRegularizations, holidays, leaveTypes] =
        await Promise.all([
          EmployeeModel.find().lean(),
          AttendanceModel.find({ date: todayIso }).lean(),
          AttendanceModel.find({ date: { $regex: `^${targetMonth}` } }).lean(),
          LeaveRequestModel.countDocuments({ status: 'PENDING' }),
          AttendanceModel.countDocuments({ 'correctionRequest.status': 'PENDING' }),
          HolidayModel.find({ isActive: true }).sort({ date: 1 }).lean(),
          LeaveTypeModel.find({ isActive: true }).lean(),
        ]);

      const activeEmployees = employees.filter((e) => e.isActive && e.employmentStatus !== 'INACTIVE').length;
      const inactiveEmployees = employees.length - activeEmployees;
      const presentToday = todayAttendance.filter((a) => ['PRESENT', 'LATE'].includes(a.status)).length;
      const onLeaveToday = employees.filter((e) => e.employmentStatus === 'ON_LEAVE').length;
      const lateArrivalsToday = todayAttendance.filter((a) => a.isLate).length;
      const earlyCheckoutsToday = todayAttendance.filter((a) => a.isEarlyCheckout).length;
      const absentToday = Math.max(0, activeEmployees - presentToday - onLeaveToday);
      const attendancePercentage =
        activeEmployees > 0 ? Math.round((presentToday / activeEmployees) * 1000) / 10 : 0;

      // Month-to-Date daily chart (up to today or 31 days)
      const [yr, mo] = targetMonth.split('-').map(Number);
      const daysInMonth = new Date(yr, mo, 0).getDate();
      const attendanceTrend = [];
      for (let day = 1; day <= daysInMonth; day += 1) {
        const dStr = `${targetMonth}-${String(day).padStart(2, '0')}`;
        if (dStr > todayIso && targetMonth === todayIso.slice(0, 7)) break;
        const dayRows = monthAttendance.filter((a) => a.date === dStr);
        const present = dayRows.filter((r) => ['PRESENT', 'LATE'].includes(r.status)).length;
        const late = dayRows.filter((r) => r.isLate).length;
        const onLeave = dayRows.filter((r) => r.status === 'LEAVE').length;
        const hoursWorked =
          Math.round((dayRows.reduce((s, r) => s + (r.durationSeconds || 0), 0) / 3600) * 10) / 10;
        attendanceTrend.push({
          date: dStr,
          label: `${String(day).padStart(2, '0')} ${new Date(yr, mo - 1, day).toLocaleString('en-US', { month: 'short' })}`,
          present,
          absent: Math.max(0, activeEmployees - present - onLeave),
          late,
          onLeave,
          hoursWorked,
        });
      }

      const deptMap = new Map<string, { count: number; presentToday: number }>();
      const presentEmpSet = new Set(
        todayAttendance.filter((a) => ['PRESENT', 'LATE'].includes(a.status)).map((a) => String(a.employeeId)),
      );
      for (const emp of employees) {
        const cur = deptMap.get(emp.department) || { count: 0, presentToday: 0 };
        cur.count += 1;
        if (presentEmpSet.has(String(emp._id))) cur.presentToday += 1;
        deptMap.set(emp.department, cur);
      }

      const upcomingHolidays = holidays.filter((h) => h.date >= todayIso).slice(0, 8);

      const currentMonthNum = Number(targetMonth.split('-')[1]);
      const upcomingBirthdays = employees
        .filter((e) => e.dateOfBirth && new Date(e.dateOfBirth).getMonth() + 1 === currentMonthNum)
        .map((e) => {
          const d = new Date(e.dateOfBirth!);
          return {
            employeeId: String(e._id),
            fullName: e.fullName || 'Employee',
            dateOfBirth: e.dateOfBirth!.toISOString(),
            dayLabel: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', weekday: 'long' }),
          };
        });

      const workAnniversaries = employees
        .filter((e) => {
          const jd = new Date(e.joiningDate);
          return jd.getMonth() + 1 === currentMonthNum && new Date().getFullYear() > jd.getFullYear();
        })
        .map((e) => {
          const jd = new Date(e.joiningDate);
          return {
            employeeId: String(e._id),
            fullName: e.fullName || 'Employee',
            joiningDate: jd.toISOString(),
            years: new Date().getFullYear() - jd.getFullYear(),
          };
        });

      const myTodayRaw = myEmp
        ? await AttendanceModel.findOne({ employeeId: myEmp._id, date: todayIso })
            .populate('employeeId', 'employeeCode fullName department teamName')
            .populate('userId', 'name')
            .lean()
        : null;

      const myLeaves = myEmp
        ? await LeaveRequestModel.find({ employeeId: myEmp._id }).lean()
        : [];
      const balancesObj = (myEmp?.leaveBalances || {}) as Record<string, { total: number; used: number }>;
      const byType = leaveTypes
        .filter((lt) => lt.isPaid)
        .map((lt) => {
          const b = balancesObj[lt.code] || { total: lt.annualQuota, used: 0 };
          return {
            code: lt.code,
            name: lt.name,
            total: b.total,
            used: b.used,
            available: Math.max(0, b.total - b.used),
          };
        });
      const totalLeaves = byType.reduce((s, t) => s + t.total, 0);
      const taken = byType.reduce((s, t) => s + t.used, 0);

      return sendSuccess(res, {
        summary: {
          totalEmployees: employees.length,
          activeEmployees,
          inactiveEmployees,
          presentToday,
          absentToday,
          onLeaveToday,
          lateArrivalsToday,
          earlyCheckoutsToday,
          pendingLeaveRequests: pendingLeaves,
          pendingRegularizations,
          attendancePercentage,
        },
        attendanceTrend,
        departmentBreakdown: Array.from(deptMap.entries()).map(([department, v]) => ({
          department,
          ...v,
        })),
        upcomingHolidays,
        upcomingBirthdays,
        workAnniversaries,
        myTodayAttendance: myTodayRaw ? mapAttendanceRow(myTodayRaw) : null,
        myLeaveSummary: {
          available: Math.max(0, totalLeaves - taken),
          taken,
          totalLeaves,
          pending: myLeaves.filter((l) => l.status === 'PENDING').length,
          rejected: myLeaves.filter((l) => l.status === 'REJECTED').length,
          byType,
        },
      });
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Employees & Org Directory (Synced with Users & CRM Salesmen)
// ============================================================================
hrmRouter.get(
  '/hrm/employees',
  authenticate,
  requirePermission(MODULES.EMPLOYEES, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      await ensureHrmDefaults();
      const filter: Record<string, unknown> = {};
      if (req.query.department) filter.department = req.query.department;
      if (req.query.employmentStatus) filter.employmentStatus = req.query.employmentStatus;
      if (req.query.region) filter.region = new RegExp(String(req.query.region), 'i');
      if (req.query.isSalesman === 'true') filter.isSalesman = true;
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [
          { employeeCode: rx },
          { fullName: rx },
          { email: rx },
          { mobile: rx },
          { designation: rx },
        ];
      }

      const employees = await EmployeeModel.find(filter)
        .populate('reportingManagerId', 'name')
        .populate('shiftId', 'name')
        .sort({ employeeCode: 1 })
        .lean();

      const mapped = employees.map((e) => {
        const mgr = e.reportingManagerId as unknown as { _id?: unknown; name?: string } | null;
        const shift = e.shiftId as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...e,
          userId: String(e.userId),
          reportingManagerId: mgr && '_id' in mgr ? String(mgr._id) : e.reportingManagerId ? String(e.reportingManagerId) : undefined,
          reportingManagerName: mgr?.name,
          shiftId: shift && '_id' in shift ? String(shift._id) : e.shiftId ? String(e.shiftId) : undefined,
          shiftName: shift?.name,
        };
      });
      return sendSuccess(res, mapped);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.get(
  '/hrm/employees/:id',
  authenticate,
  requirePermission(MODULES.EMPLOYEES, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const emp = await EmployeeModel.findById(req.params.id)
        .populate('reportingManagerId', 'name')
        .populate('shiftId', 'name')
        .lean();
      if (!emp) return next(new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND'));
      const mgr = emp.reportingManagerId as unknown as { _id?: unknown; name?: string } | null;
      const shift = emp.shiftId as unknown as { _id?: unknown; name?: string } | null;
      const balances: Record<string, { total: number; used: number; available: number }> = {};
      for (const [k, v] of Object.entries(emp.leaveBalances || {})) {
        const total = Number(v?.total || 0);
        const used = Number(v?.used || 0);
        balances[k] = { total, used, available: Math.max(0, total - used) };
      }
      return sendSuccess(res, {
        ...emp,
        userId: String(emp.userId),
        reportingManagerId: mgr && '_id' in mgr ? String(mgr._id) : emp.reportingManagerId ? String(emp.reportingManagerId) : undefined,
        reportingManagerName: mgr?.name,
        shiftId: shift && '_id' in shift ? String(shift._id) : emp.shiftId ? String(emp.shiftId) : undefined,
        shiftName: shift?.name,
        leaveBalances: balances,
      });
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.post(
  '/hrm/employees',
  authenticate,
  requirePermission(MODULES.EMPLOYEES, PERMISSION_ACTIONS.CREATE),
  validateBody(hrmEmployeeSchema),
  async (req, res, next) => {
    try {
      await ensureHrmDefaults();
      const org = await OrganizationModel.findOne({ isDeleted: false }).lean();
      if (!org) return next(new AppError('Organization missing', 500, 'ORG_MISSING'));

      const emailLower = req.body.email.toLowerCase();
      let userDoc = req.body.existingUserId
        ? await UserModel.findOne({ _id: req.body.existingUserId, isDeleted: false })
        : await UserModel.findOne({ email: emailLower, isDeleted: false });

      if (!userDoc) {
        const passwordHash = await bcrypt.hash(req.body.password || 'Password@123', 12);
        userDoc = await UserModel.create({
          name: req.body.fullName,
          email: emailLower,
          phone: req.body.mobile,
          passwordHash,
          roleCode: req.body.assignedRoleCode || ROLES.EMPLOYEE,
          organizationId: org._id,
          managerId: req.body.reportingManagerId || undefined,
          teamName: req.body.teamName,
          region: req.body.region,
          area: req.body.area,
          territory: req.body.territory,
          isActive: req.body.isActive !== false && req.body.employmentStatus === 'ACTIVE',
        });
      } else {
        userDoc.name = req.body.fullName;
        userDoc.phone = req.body.mobile;
        userDoc.roleCode = req.body.assignedRoleCode || userDoc.roleCode;
        userDoc.managerId = req.body.reportingManagerId || undefined;
        userDoc.teamName = req.body.teamName;
        userDoc.region = req.body.region;
        userDoc.area = req.body.area;
        userDoc.territory = req.body.territory;
        userDoc.isActive = req.body.isActive !== false && req.body.employmentStatus === 'ACTIVE';
        await userDoc.save();
      }

      const dupEmp = await EmployeeModel.findOne({ userId: userDoc._id });
      if (dupEmp) {
        return next(new AppError('Employee record already linked to this user', 409, 'EMPLOYEE_EXISTS'));
      }

      const leaveTypes = await LeaveTypeModel.find({ isActive: true }).lean();
      const balances: Record<string, { total: number; used: number }> = {};
      for (const lt of leaveTypes) {
        balances[lt.code] = { total: lt.annualQuota, used: 0 };
      }

      const employeeCode = await generateNextSequenceCode('EMP', EmployeeModel, 'employeeCode');
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();

      const emp = await EmployeeModel.create({
        ...req.body,
        userId: userDoc._id,
        employeeCode,
        email: emailLower,
        organizationId: org._id,
        reportingManagerId: req.body.reportingManagerId || undefined,
        shiftId: req.body.shiftId || undefined,
        leaveBalances: balances,
        crmAssignmentEligible:
          Boolean(req.body.isSalesman) &&
          req.body.crmAssignmentEligible !== false &&
          req.body.employmentStatus === 'ACTIVE' &&
          req.body.isActive !== false,
        history: [
          {
            action: 'CREATED',
            detail: `Employee onboarded as ${req.body.designation} (${req.body.department})`,
            byName: actor?.name || 'HR',
            at: new Date(),
          },
        ],
      });

      await NotificationModel.create({
        recipientId: userDoc._id,
        title: `Welcome to Holstein: ${employeeCode}`,
        message: `Your employee profile (${req.body.designation}) has been created.`,
        category: 'HRM',
        actionUrl: '/hrm',
      });

      await recordAuditLog({
        req,
        action: 'CREATE_EMPLOYEE',
        module: MODULES.EMPLOYEES,
        entityType: 'Employee',
        entityId: String(emp._id),
      });

      return sendSuccess(res, emp, 'Employee created cleanly', 201);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.patch(
  '/hrm/employees/:id',
  authenticate,
  requirePermission(MODULES.EMPLOYEES, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const emp = await EmployeeModel.findById(req.params.id);
      if (!emp) return next(new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND'));

      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const body = { ...(req.body || {}) } as Record<string, unknown>;
      // Prevent ObjectId / Date cast errors when optional fields are cleared to empty string
      if (body.reportingManagerId === '') {
        body.reportingManagerId = undefined;
        emp.reportingManagerId = undefined;
      }
      if (body.shiftId === '') {
        body.shiftId = undefined;
        emp.shiftId = undefined;
      }
      if (body.dateOfBirth === '') {
        body.dateOfBirth = undefined;
        emp.dateOfBirth = undefined;
      }
      if (body.gender === '') {
        body.gender = undefined;
        emp.gender = undefined;
      }
      if (typeof body.email === 'string') {
        body.email = body.email.trim().toLowerCase();
      }
      Object.assign(emp, body);

      if (emp.employmentStatus !== 'ACTIVE' || !emp.isActive) {
        emp.crmAssignmentEligible = false;
      }

      emp.history.push({
        action: 'UPDATED',
        detail: `Profile updated (${emp.employmentStatus}, Role: ${emp.assignedRoleCode || 'STAFF'}, Salesman: ${emp.isSalesman})`,
        byName: actor?.name || 'HR',
        at: new Date(),
      });
      await emp.save();

      // Sync unified UserModel automatically
      await UserModel.findByIdAndUpdate(emp.userId, {
        ...(emp.fullName ? { name: emp.fullName } : {}),
        ...(emp.email ? { email: emp.email } : {}),
        ...(emp.mobile ? { phone: emp.mobile } : {}),
        ...(emp.assignedRoleCode ? { roleCode: emp.assignedRoleCode } : {}),
        managerId: emp.reportingManagerId || undefined,
        teamName: emp.teamName,
        region: emp.region,
        area: emp.area,
        territory: emp.territory,
        isActive: emp.isActive && emp.employmentStatus === 'ACTIVE',
      });

      const refreshed = await EmployeeModel.findById(emp._id)
        .populate('reportingManagerId', 'name')
        .populate('shiftId', 'name')
        .lean();
      const mgr = refreshed?.reportingManagerId as unknown as { _id?: unknown; name?: string } | null;
      const shift = refreshed?.shiftId as unknown as { _id?: unknown; name?: string } | null;

      return sendSuccess(
        res,
        refreshed
          ? {
              ...refreshed,
              userId: String(refreshed.userId),
              reportingManagerId: mgr && '_id' in mgr ? String(mgr._id) : undefined,
              reportingManagerName: mgr?.name,
              shiftId: shift && '_id' in shift ? String(shift._id) : undefined,
              shiftName: shift?.name,
            }
          : emp,
        'Employee profile updated & synced',
      );
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.post(
  '/hrm/employees/:id/documents',
  authenticate,
  requirePermission(MODULES.EMPLOYEES, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const emp = await EmployeeModel.findByIdAndUpdate(
        req.params.id,
        {
          $push: {
            documents: {
              name: String(req.body.name || 'Document'),
              category: String(req.body.category || 'HR Document'),
              url: String(req.body.url || ''),
              uploadedAt: new Date(),
            },
          },
        },
        { new: true },
      );
      if (!emp) return next(new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND'));
      return sendSuccess(res, emp, 'Document uploaded');
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.delete(
  '/hrm/employees/:id/documents/:docIndex',
  authenticate,
  requirePermission(MODULES.EMPLOYEES, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const emp = await EmployeeModel.findById(req.params.id);
      if (!emp) return next(new AppError('Employee not found', 404, 'EMPLOYEE_NOT_FOUND'));
      const idx = Number(req.params.docIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= (emp.documents?.length || 0)) {
        return next(new AppError('Document not found', 404, 'DOCUMENT_NOT_FOUND'));
      }
      emp.documents.splice(idx, 1);
      await emp.save();
      return sendSuccess(res, emp, 'Document removed');
    } catch (err) {
      return next(err);
    }
  },
);

// Departments, Designations, Teams, Shifts
hrmRouter.get('/hrm/departments', authenticate, async (_req, res, next) => {
  try {
    await ensureHrmDefaults();
    const list = await DepartmentModel.find().sort({ name: 1 }).lean();
    return sendSuccess(res, list);
  } catch (err) {
    return next(err);
  }
});

hrmRouter.post(
  '/hrm/departments',
  authenticate,
  requirePermission(MODULES.HRMS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await DepartmentModel.create(req.body);
      return sendSuccess(res, created, 'Department created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.get('/hrm/designations', authenticate, async (_req, res, next) => {
  try {
    await ensureHrmDefaults();
    const list = await DesignationModel.find().sort({ level: 1, name: 1 }).lean();
    return sendSuccess(res, list);
  } catch (err) {
    return next(err);
  }
});

hrmRouter.post(
  '/hrm/designations',
  authenticate,
  requirePermission(MODULES.HRMS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await DesignationModel.create(req.body);
      return sendSuccess(res, created, 'Designation created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.get('/hrm/teams', authenticate, async (_req, res, next) => {
  try {
    const [teams, employees] = await Promise.all([
      TeamModel.find().populate('teamLeadId', 'name').sort({ name: 1 }).lean(),
      EmployeeModel.find().select('teamName').lean(),
    ]);
    const mapped = teams.map((t) => {
      const lead = t.teamLeadId as unknown as { _id?: unknown; name?: string } | null;
      return {
        ...t,
        teamLeadId: lead && '_id' in lead ? String(lead._id) : undefined,
        teamLeadName: lead?.name,
        memberCount: employees.filter((e) => e.teamName === t.name).length,
      };
    });
    return sendSuccess(res, mapped);
  } catch (err) {
    return next(err);
  }
});

hrmRouter.post(
  '/hrm/teams',
  authenticate,
  requirePermission(MODULES.HRMS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await TeamModel.create(req.body);
      return sendSuccess(res, created, 'Team created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.get('/hrm/shifts', authenticate, async (_req, res, next) => {
  try {
    await ensureHrmDefaults();
    const list = await WorkShiftModel.find().lean();
    return sendSuccess(res, list);
  } catch (err) {
    return next(err);
  }
});

hrmRouter.post(
  '/hrm/shifts',
  authenticate,
  requirePermission(MODULES.HRMS, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await WorkShiftModel.create(req.body);
      return sendSuccess(res, created, 'Work shift created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Attendance: Check-In, Check-Out, History, Regularization & CSV-Ready Listing
// ============================================================================
hrmRouter.post(
  '/hrm/attendance/check-in',
  authenticate,
  requirePermission(MODULES.ATTENDANCE, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const emp = await resolveMyEmployee(req.auth!);
      if (!emp) return next(new AppError('Employee profile missing', 404, 'EMPLOYEE_NOT_FOUND'));

      const todayIso = getTodayDateIso();
      const now = new Date();
      const shift = emp.shiftId
        ? await WorkShiftModel.findById(emp.shiftId).lean()
        : await WorkShiftModel.findOne({ isDefault: true }).lean();

      const source = String(req.body.source || 'Self');

      // Compute late check based on shift startTime + graceMinutes in IST
      let isLate = false;
      if (shift) {
        const [sh, sm] = shift.startTime.split(':').map(Number);
        const shiftStart = new Date(now);
        shiftStart.setHours(sh || 9, (sm || 30) + (shift.graceMinutes || 15), 0, 0);
        isLate = now > shiftStart;
      }

      let record = await AttendanceModel.findOne({ employeeId: emp._id, date: todayIso });
      if (!record) {
        record = await AttendanceModel.create({
          employeeId: emp._id,
          userId: req.auth!.userId,
          date: todayIso,
          checkInTime: now,
          inSource: source,
          durationSeconds: 0,
          durationFormatted: '00:00:00',
          timezone: shift?.timezone || 'India Standard Time',
          status: isLate ? 'LATE' : 'PRESENT',
          isLate,
          isEarlyCheckout: false,
          notes: req.body.notes,
          location: req.body.location,
          sessions: [{ checkInTime: now, inSource: source, durationSeconds: 0 }],
        });
      } else {
        const lastSession = record.sessions[record.sessions.length - 1];
        if (!record.checkInTime || (lastSession && lastSession.checkOutTime)) {
          record.sessions.push({ checkInTime: now, inSource: source, durationSeconds: 0 });
          if (!record.checkInTime) {
            record.checkInTime = now;
            record.inSource = source;
            record.isLate = isLate;
            record.status = isLate ? 'LATE' : 'PRESENT';
          }
          record.checkOutTime = undefined;
          record.outSource = undefined;
          await record.save();
        }
      }

      const populated = await AttendanceModel.findById(record._id)
        .populate('employeeId', 'employeeCode fullName department teamName')
        .populate('userId', 'name')
        .lean();

      return sendSuccess(res, mapAttendanceRow(populated), 'Checked in successfully');
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.post(
  '/hrm/attendance/check-out',
  authenticate,
  requirePermission(MODULES.ATTENDANCE, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const emp = await resolveMyEmployee(req.auth!);
      if (!emp) return next(new AppError('Employee profile missing', 404, 'EMPLOYEE_NOT_FOUND'));

      const todayIso = getTodayDateIso();
      const now = new Date();
      const record = await AttendanceModel.findOne({ employeeId: emp._id, date: todayIso });
      if (!record || !record.checkInTime) {
        return next(new AppError('No active check-in found for today', 400, 'NO_ACTIVE_CHECKIN'));
      }

      const shift = emp.shiftId
        ? await WorkShiftModel.findById(emp.shiftId).lean()
        : await WorkShiftModel.findOne({ isDefault: true }).lean();

      const outSource = String(req.body.source || 'Self');
      const openSession = record.sessions[record.sessions.length - 1];
      if (openSession && !openSession.checkOutTime) {
        openSession.checkOutTime = now;
        openSession.outSource = outSource;
        openSession.durationSeconds = Math.max(
          0,
          Math.floor((now.getTime() - new Date(openSession.checkInTime).getTime()) / 1000),
        );
      }

      const totalSec = record.sessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) ||
        Math.max(0, Math.floor((now.getTime() - new Date(record.checkInTime).getTime()) / 1000));

      record.checkOutTime = now;
      record.outSource = outSource;
      record.durationSeconds = totalSec;
      record.durationFormatted = formatDurationHMS(totalSec);

      if (shift) {
        const [eh, em] = shift.endTime.split(':').map(Number);
        const shiftEnd = new Date(now);
        shiftEnd.setHours(eh || 18, em || 30, 0, 0);
        if (now < shiftEnd) record.isEarlyCheckout = true;
        if (totalSec < (shift.halfDayMinutes || 240) * 60) {
          record.status = 'HALF_DAY';
        }
      }

      if (req.body.notes) record.notes = req.body.notes;
      await record.save();

      const populated = await AttendanceModel.findById(record._id)
        .populate('employeeId', 'employeeCode fullName department teamName')
        .populate('userId', 'name')
        .lean();

      return sendSuccess(res, mapAttendanceRow(populated), 'Checked out successfully');
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.get(
  '/hrm/attendance',
  authenticate,
  requirePermission(MODULES.ATTENDANCE, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      await ensureHrmDefaults();
      const filter: Record<string, unknown> = {};
      const scopedEmpIds = await getScopedEmployeeIds(req.auth!);
      if (scopedEmpIds && req.query.employeeId) {
        if (!scopedEmpIds.includes(String(req.query.employeeId))) {
          return next(new AppError('Access denied to requested employee attendance', 403, 'FORBIDDEN'));
        }
        filter.employeeId = req.query.employeeId;
      } else if (req.query.employeeId) {
        filter.employeeId = req.query.employeeId;
      } else if (scopedEmpIds) {
        filter.employeeId = { $in: scopedEmpIds };
      }

      if (req.query.status) filter.status = req.query.status;
      if (req.query.startDate || req.query.endDate) {
        const dateFilter: Record<string, string> = {};
        if (req.query.startDate) dateFilter.$gte = String(req.query.startDate).slice(0, 10);
        if (req.query.endDate) dateFilter.$lte = String(req.query.endDate).slice(0, 10);
        filter.date = dateFilter;
      }

      let rows = await AttendanceModel.find(filter)
        .populate('employeeId', 'employeeCode fullName department teamName')
        .populate('userId', 'name')
        .sort({ date: -1, createdAt: -1 })
        .limit(500)
        .lean();

      let mapped = rows.map(mapAttendanceRow);
      if (req.query.department) {
        mapped = mapped.filter((r) => r.department === req.query.department);
      }
      if (req.query.teamName) {
        mapped = mapped.filter((r) => r.teamName === req.query.teamName);
      }

      return sendSuccess(res, mapped);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.post(
  '/hrm/attendance/:id/correction',
  authenticate,
  requirePermission(MODULES.ATTENDANCE, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const record = await AttendanceModel.findById(req.params.id);
      if (!record) return next(new AppError('Attendance record not found', 404, 'ATTENDANCE_NOT_FOUND'));

      record.correctionRequest = {
        requestedIn: req.body.requestedIn ? new Date(req.body.requestedIn) : record.checkInTime,
        requestedOut: req.body.requestedOut ? new Date(req.body.requestedOut) : record.checkOutTime,
        reason: String(req.body.reason || 'Regularization requested'),
        status: 'PENDING',
      };
      record.status = 'REGULARIZATION_PENDING';
      await record.save();

      await NotificationModel.create({
        recipientRole: ROLES.HR_MANAGER,
        title: `Attendance Regularization Request (${record.date})`,
        message: `Employee requested attendance correction: ${record.correctionRequest.reason}`,
        category: 'HRM',
        actionUrl: '/hrm?tab=attendance',
      });

      const populated = await AttendanceModel.findById(record._id)
        .populate('employeeId', 'employeeCode fullName department teamName')
        .populate('userId', 'name')
        .lean();
      return sendSuccess(res, mapAttendanceRow(populated), 'Correction request submitted');
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.patch(
  '/hrm/attendance/:id/review',
  authenticate,
  requirePermission(MODULES.ATTENDANCE, PERMISSION_ACTIONS.APPROVE),
  async (req, res, next) => {
    try {
      const record = await AttendanceModel.findById(req.params.id);
      if (!record || !record.correctionRequest) {
        return next(new AppError('Correction request not found', 404, 'CORRECTION_NOT_FOUND'));
      }
      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const decision: 'APPROVED' | 'REJECTED' = req.body.status === 'REJECTED' ? 'REJECTED' : 'APPROVED';

      record.correctionRequest.status = decision;
      record.correctionRequest.reviewedById = req.auth!.userId as any;
      record.correctionRequest.reviewedByName = actor?.name || 'HR Manager';
      record.correctionRequest.reviewedAt = new Date();
      record.correctionRequest.remarks = req.body.remarks;

      if (decision === 'APPROVED') {
        if (record.correctionRequest.requestedIn) record.checkInTime = record.correctionRequest.requestedIn;
        if (record.correctionRequest.requestedOut) record.checkOutTime = record.correctionRequest.requestedOut;
        if (record.checkInTime && record.checkOutTime) {
          const sec = Math.max(
            0,
            Math.floor(
              (new Date(record.checkOutTime).getTime() - new Date(record.checkInTime).getTime()) / 1000,
            ),
          );
          record.durationSeconds = sec;
          record.durationFormatted = formatDurationHMS(sec);
        }
        record.status = 'PRESENT';
      } else {
        record.status = record.checkInTime ? 'PRESENT' : 'ABSENT';
      }

      await record.save();

      await NotificationModel.create({
        recipientId: record.userId,
        title: `Attendance Correction ${decision} (${record.date})`,
        message: req.body.remarks || `Your attendance regularization was ${decision.toLowerCase()}.`,
        category: 'HRM',
        actionUrl: '/hrm?tab=attendance',
      });

      const populated = await AttendanceModel.findById(record._id)
        .populate('employeeId', 'employeeCode fullName department teamName')
        .populate('userId', 'name')
        .lean();
      return sendSuccess(res, mapAttendanceRow(populated), `Correction ${decision.toLowerCase()}`);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Leave Types, Leave Requests & Holiday-Aware Approvals
// ============================================================================
hrmRouter.get('/hrm/leave-types', authenticate, async (_req, res, next) => {
  try {
    await ensureHrmDefaults();
    const list = await LeaveTypeModel.find().lean();
    return sendSuccess(res, list);
  } catch (err) {
    return next(err);
  }
});

hrmRouter.post(
  '/hrm/leave-types',
  authenticate,
  requirePermission(MODULES.LEAVES, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await LeaveTypeModel.create(req.body);
      return sendSuccess(res, created, 'Leave type created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.get(
  '/hrm/leaves',
  authenticate,
  requirePermission(MODULES.LEAVES, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      await ensureHrmDefaults();
      const filter: Record<string, unknown> = {};
      const scopedEmpIds = await getScopedEmployeeIds(req.auth!);
      if (req.query.mine === 'true') {
        filter.userId = req.auth!.userId;
      } else if (scopedEmpIds) {
        filter.employeeId = { $in: scopedEmpIds };
      }
      if (req.query.status) filter.status = req.query.status;

      const list = await LeaveRequestModel.find(filter)
        .populate('employeeId', 'employeeCode fullName department')
        .populate('approverId', 'name')
        .sort({ createdAt: -1 })
        .limit(300)
        .lean();

      const mapped = list.map((l) => {
        const emp = l.employeeId as unknown as { _id?: unknown; employeeCode?: string; fullName?: string; department?: string } | null;
        const app = l.approverId as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...l,
          employeeId: emp && '_id' in emp ? String(emp._id) : String(l.employeeId),
          employeeCode: emp?.employeeCode,
          employeeName: emp?.fullName,
          department: emp?.department,
          approverName: app?.name || l.approverName,
        };
      });
      return sendSuccess(res, mapped);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.post(
  '/hrm/leaves',
  authenticate,
  requirePermission(MODULES.LEAVES, PERMISSION_ACTIONS.CREATE),
  validateBody(leaveRequestSchema),
  async (req, res, next) => {
    try {
      await ensureHrmDefaults();
      const emp = req.body.employeeId
        ? await EmployeeModel.findById(req.body.employeeId)
        : await resolveMyEmployee(req.auth!);
      if (!emp) return next(new AppError('Employee record not found', 404, 'EMPLOYEE_NOT_FOUND'));

      const leaveType = await LeaveTypeModel.findOne({ code: req.body.leaveTypeCode }).lean();
      if (!leaveType) return next(new AppError('Leave type not found', 404, 'LEAVE_TYPE_NOT_FOUND'));

      const start = new Date(req.body.startDate);
      const end = new Date(req.body.endDate);
      if (end < start) return next(new AppError('End date cannot precede start date', 400, 'INVALID_DATES'));

      const [holidays, shift] = await Promise.all([
        HolidayModel.find({ isActive: true }).select('date').lean(),
        emp.shiftId
          ? WorkShiftModel.findById(emp.shiftId).lean()
          : WorkShiftModel.findOne({ isDefault: true }).lean(),
      ]);

      const holidayDates = new Set(holidays.map((h) => h.date));
      const weeklyOffDays = new Set(shift?.weeklyOffDays || [0]);

      let daysCount = 0;
      if (req.body.dayMode === 'FIRST_HALF' || req.body.dayMode === 'SECOND_HALF') {
        daysCount = 0.5;
      } else {
        const cur = new Date(start);
        cur.setHours(0, 0, 0, 0);
        const last = new Date(end);
        last.setHours(0, 0, 0, 0);
        while (cur <= last) {
          const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
          if (!weeklyOffDays.has(cur.getDay()) && !holidayDates.has(iso)) {
            daysCount += 1;
          }
          cur.setDate(cur.getDate() + 1);
        }
        if (daysCount === 0) daysCount = 1;
      }

      const leaveNumber = await generateNextSequenceCode('LVE', LeaveRequestModel, 'leaveNumber');
      const created = await LeaveRequestModel.create({
        leaveNumber,
        employeeId: emp._id,
        userId: emp.userId,
        leaveTypeCode: leaveType.code,
        leaveTypeName: leaveType.name,
        startDate: start,
        endDate: end,
        daysCount,
        dayMode: req.body.dayMode,
        reason: req.body.reason,
        documentUrl: req.body.documentUrl || undefined,
        status: 'PENDING',
        approverId: emp.reportingManagerId || undefined,
        history: [
          {
            status: 'PENDING',
            byName: emp.fullName || 'Employee',
            note: `Applied for ${daysCount} day(s) of ${leaveType.name}`,
            at: new Date(),
          },
        ],
      });

      await NotificationModel.create({
        recipientId: emp.reportingManagerId || undefined,
        recipientRole: emp.reportingManagerId ? undefined : ROLES.HR_MANAGER,
        title: `Leave Request Submitted: ${leaveNumber}`,
        message: `${emp.fullName || emp.employeeCode} applied for ${daysCount} day(s) ${leaveType.name}.`,
        category: 'HRM',
        actionUrl: '/hrm?tab=leaves',
      });

      return sendSuccess(res, created, 'Leave request submitted', 201);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.patch(
  '/hrm/leaves/:id/status',
  authenticate,
  requirePermission(MODULES.LEAVES, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const leave = await LeaveRequestModel.findById(req.params.id);
      if (!leave) return next(new AppError('Leave request not found', 404, 'LEAVE_NOT_FOUND'));

      const nextStatus = String(req.body.status || '').toUpperCase();
      const isSelfWithdraw =
        (nextStatus === 'CANCELLED' || nextStatus === 'WITHDRAWN') &&
        String(leave.userId) === req.auth!.userId;

      if (!isSelfWithdraw) {
        const perms = req.auth!.permissions[MODULES.LEAVES] || [];
        const canApprove =
          req.auth!.roleCode === ROLES.SUPER_ADMIN ||
          perms.includes(PERMISSION_ACTIONS.APPROVE) ||
          perms.includes(PERMISSION_ACTIONS.MANAGE);
        if (!canApprove) {
          return next(new AppError('Leave approval permission required', 403, 'FORBIDDEN'));
        }
      }

      const actor = await UserModel.findById(req.auth!.userId).select('name').lean();
      const prevStatus = leave.status;
      leave.status = nextStatus as any;
      leave.approverId = req.auth!.userId as any;
      leave.approverName = actor?.name || 'Approver';
      leave.approvalRemarks = req.body.approvalRemarks;
      leave.history.push({
        status: nextStatus,
        byName: actor?.name || 'Approver',
        note: req.body.approvalRemarks || `Status updated to ${nextStatus}`,
        at: new Date(),
      });
      await leave.save();

      // Update employee leave balances & attendance calendar when approved
      if (nextStatus === 'APPROVED' && prevStatus !== 'APPROVED') {
        const emp = await EmployeeModel.findById(leave.employeeId);
        if (emp) {
          const balances = { ...((emp.leaveBalances || {}) as Record<string, { total: number; used: number }>) };
          const cur = balances[leave.leaveTypeCode] || { total: 12, used: 0 };
          balances[leave.leaveTypeCode] = { total: cur.total, used: cur.used + leave.daysCount };
          emp.leaveBalances = balances;
          emp.markModified('leaveBalances');
          await emp.save();

          const d = new Date(leave.startDate);
          const end = new Date(leave.endDate);
          d.setHours(0, 0, 0, 0);
          end.setHours(0, 0, 0, 0);
          while (d <= end) {
            const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            await AttendanceModel.findOneAndUpdate(
              { employeeId: emp._id, date: iso },
              {
                employeeId: emp._id,
                userId: emp.userId,
                date: iso,
                status: 'LEAVE',
                inSource: 'Leave Approved',
                timezone: 'India Standard Time',
                durationSeconds: 0,
                durationFormatted: '00:00:00',
              },
              { upsert: true },
            );
            d.setDate(d.getDate() + 1);
          }
        }
      }

      await NotificationModel.create({
        recipientId: leave.userId,
        title: `Leave Request ${nextStatus}: ${leave.leaveNumber}`,
        message: req.body.approvalRemarks || `Your ${leave.leaveTypeName} request is ${nextStatus}.`,
        category: 'HRM',
        actionUrl: '/hrm?tab=leaves',
      });

      return sendSuccess(res, leave, `Leave request ${nextStatus.toLowerCase()}`);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Holiday Calendar
// ============================================================================
hrmRouter.get(
  '/hrm/holidays',
  authenticate,
  requirePermission(MODULES.HOLIDAYS, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const holidays = await HolidayModel.find().sort({ date: 1 }).lean();
      return sendSuccess(res, holidays);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.post(
  '/hrm/holidays',
  authenticate,
  requirePermission(MODULES.HOLIDAYS, PERMISSION_ACTIONS.CREATE),
  validateBody(holidaySchema),
  async (req, res, next) => {
    try {
      const created = await HolidayModel.create(req.body);
      return sendSuccess(res, created, 'Holiday added', 201);
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.patch(
  '/hrm/holidays/:id',
  authenticate,
  requirePermission(MODULES.HOLIDAYS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await HolidayModel.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
      if (!updated) return next(new AppError('Holiday not found', 404, 'HOLIDAY_NOT_FOUND'));
      return sendSuccess(res, updated, 'Holiday updated');
    } catch (err) {
      return next(err);
    }
  },
);

hrmRouter.delete(
  '/hrm/holidays/:id',
  authenticate,
  requirePermission(MODULES.HOLIDAYS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const deleted = await HolidayModel.findByIdAndDelete(req.params.id);
      if (!deleted) return next(new AppError('Holiday not found', 404, 'HOLIDAY_NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'DELETE_HOLIDAY',
        module: MODULES.HOLIDAYS,
        entityType: 'Holiday',
        entityId: String(deleted._id),
        entityLabel: deleted.name,
        summary: `Deleted holiday ${deleted.name}`,
        reversible: true,
        previousState: sanitizeAuditSnapshot(deleted),
      });
      return sendSuccess(res, null, 'Holiday deleted');
    } catch (err) {
      return next(err);
    }
  },
);
