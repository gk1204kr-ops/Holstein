import mongoose, { Schema, Document } from 'mongoose';
import {
  ATTENDANCE_STATUSES,
  AttendanceStatus,
  HOLIDAY_TYPES,
  HolidayType,
  LEAVE_STATUSES,
  LeaveStatus,
} from '@holstein/constants';

export interface IDepartment extends Document {
  name: string;
  code: string;
  description?: string;
  headEmployeeId?: mongoose.Types.ObjectId;
  isActive: boolean;
}

const departmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, trim: true },
    headEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'departments' },
);

export interface IDesignation extends Document {
  name: string;
  code: string;
  department?: string;
  level: number;
  isActive: boolean;
}

const designationSchema = new Schema<IDesignation>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    department: { type: String, trim: true },
    level: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'designations' },
);

export interface ITeam extends Document {
  name: string;
  code: string;
  department?: string;
  teamLeadId?: mongoose.Types.ObjectId;
  region?: string;
  area?: string;
  territory?: string;
  isActive: boolean;
}

const teamSchema = new Schema<ITeam>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    department: { type: String, trim: true },
    teamLeadId: { type: Schema.Types.ObjectId, ref: 'User' },
    region: { type: String, trim: true },
    area: { type: String, trim: true },
    territory: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'teams' },
);

export interface IWorkShift extends Document {
  name: string;
  code: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  halfDayMinutes: number;
  weeklyOffDays: number[];
  timezone: string;
  isDefault: boolean;
}

const workShiftSchema = new Schema<IWorkShift>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    startTime: { type: String, default: '09:30' },
    endTime: { type: String, default: '18:30' },
    graceMinutes: { type: Number, default: 15 },
    halfDayMinutes: { type: Number, default: 240 },
    weeklyOffDays: { type: [Number], default: [0] }, // 0 = Sunday
    timezone: { type: String, default: 'India Standard Time' },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'workShifts' },
);

export interface IAttendanceRecord extends Document {
  employeeId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  checkInTime?: Date;
  checkOutTime?: Date;
  inSource: string;
  outSource?: string;
  durationSeconds: number;
  durationFormatted: string;
  timezone: string;
  status: AttendanceStatus;
  isLate: boolean;
  isEarlyCheckout: boolean;
  notes?: string;
  location?: { lat: number; lng: number; label?: string };
  sessions: Array<{
    checkInTime: Date;
    checkOutTime?: Date;
    inSource: string;
    outSource?: string;
    durationSeconds: number;
  }>;
  correctionRequest?: {
    requestedIn?: Date;
    requestedOut?: Date;
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewedById?: mongoose.Types.ObjectId;
    reviewedByName?: string;
    reviewedAt?: Date;
    remarks?: string;
  };
}

const attendanceSchema = new Schema<IAttendanceRecord>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    checkInTime: { type: Date },
    checkOutTime: { type: Date },
    inSource: { type: String, default: 'Self' },
    outSource: { type: String },
    durationSeconds: { type: Number, default: 0 },
    durationFormatted: { type: String, default: '00:00:00' },
    timezone: { type: String, default: 'India Standard Time' },
    status: { type: String, enum: ATTENDANCE_STATUSES, default: 'PRESENT', index: true },
    isLate: { type: Boolean, default: false },
    isEarlyCheckout: { type: Boolean, default: false },
    notes: { type: String },
    location: { lat: Number, lng: Number, label: String },
    sessions: [
      {
        checkInTime: Date,
        checkOutTime: Date,
        inSource: String,
        outSource: String,
        durationSeconds: { type: Number, default: 0 },
      },
    ],
    correctionRequest: {
      requestedIn: Date,
      requestedOut: Date,
      reason: String,
      status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'] },
      reviewedById: Schema.Types.ObjectId,
      reviewedByName: String,
      reviewedAt: Date,
      remarks: String,
    },
  },
  { timestamps: true, collection: 'attendanceRecords' },
);

attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });

export interface ILeaveType extends Document {
  name: string;
  code: string;
  annualQuota: number;
  isPaid: boolean;
  carryForward: boolean;
  isActive: boolean;
}

const leaveTypeSchema = new Schema<ILeaveType>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    annualQuota: { type: Number, default: 12 },
    isPaid: { type: Boolean, default: true },
    carryForward: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'leaveTypes' },
);

export interface ILeaveRequest extends Document {
  leaveNumber: string;
  employeeId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  leaveTypeCode: string;
  leaveTypeName: string;
  startDate: Date;
  endDate: Date;
  daysCount: number;
  dayMode: 'FULL_DAY' | 'FIRST_HALF' | 'SECOND_HALF';
  reason: string;
  documentUrl?: string;
  status: LeaveStatus;
  approverId?: mongoose.Types.ObjectId;
  approverName?: string;
  approvalRemarks?: string;
  history: Array<{
    status: string;
    byName?: string;
    note?: string;
    at: Date;
  }>;
}

const leaveRequestSchema = new Schema<ILeaveRequest>(
  {
    leaveNumber: { type: String, required: true, unique: true, uppercase: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leaveTypeCode: { type: String, required: true, uppercase: true },
    leaveTypeName: { type: String, required: true },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    daysCount: { type: Number, required: true },
    dayMode: { type: String, enum: ['FULL_DAY', 'FIRST_HALF', 'SECOND_HALF'], default: 'FULL_DAY' },
    reason: { type: String, required: true },
    documentUrl: { type: String },
    status: { type: String, enum: LEAVE_STATUSES, default: 'PENDING', index: true },
    approverId: { type: Schema.Types.ObjectId, ref: 'User' },
    approverName: { type: String },
    approvalRemarks: { type: String },
    history: [
      {
        status: String,
        byName: String,
        note: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, collection: 'leaveRequests' },
);

export interface IHoliday extends Document {
  name: string;
  date: string; // YYYY-MM-DD
  holidayType: HolidayType;
  description?: string;
  applicableRegion?: string;
  applicableDepartment?: string;
  isMandatory: boolean;
  isActive: boolean;
}

const holidaySchema = new Schema<IHoliday>(
  {
    name: { type: String, required: true, trim: true },
    date: { type: String, required: true, index: true },
    holidayType: { type: String, enum: HOLIDAY_TYPES, default: 'COMPANY' },
    description: { type: String },
    applicableRegion: { type: String, trim: true },
    applicableDepartment: { type: String, trim: true },
    isMandatory: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'holidays' },
);

export const DepartmentModel = mongoose.model<IDepartment>('Department', departmentSchema);
export const DesignationModel = mongoose.model<IDesignation>('Designation', designationSchema);
export const TeamModel = mongoose.model<ITeam>('Team', teamSchema);
export const WorkShiftModel = mongoose.model<IWorkShift>('WorkShift', workShiftSchema);
export const AttendanceModel = mongoose.model<IAttendanceRecord>('AttendanceRecord', attendanceSchema);
export const LeaveTypeModel = mongoose.model<ILeaveType>('LeaveType', leaveTypeSchema);
export const LeaveRequestModel = mongoose.model<ILeaveRequest>('LeaveRequest', leaveRequestSchema);
export const HolidayModel = mongoose.model<IHoliday>('Holiday', holidaySchema);
