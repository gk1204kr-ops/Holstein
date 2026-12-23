import mongoose, { Schema, Document } from 'mongoose';
import {
  ModuleCode,
  MODULES,
  PERMISSION_ACTIONS,
  PermissionAction,
  ROLES,
  RoleCode,
} from '@holstein/constants';

export interface IPermissionRecord extends Document {
  code: string;
  module: ModuleCode;
  action: PermissionAction;
  description?: string;
}

const permissionSchema = new Schema<IPermissionRecord>(
  {
    code: { type: String, required: true, unique: true, uppercase: true },
    module: { type: String, enum: Object.values(MODULES), required: true },
    action: { type: String, enum: Object.values(PERMISSION_ACTIONS), required: true },
    description: { type: String },
  },
  { timestamps: true, collection: 'permissions' },
);

export interface IRole extends Document {
  name: string;
  code: RoleCode;
  description?: string;
  permissions: Array<{ module: ModuleCode; actions: PermissionAction[] }>;
  isSystem: boolean;
  isActive: boolean;
}

const roleSchema = new Schema<IRole>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, enum: Object.values(ROLES), required: true, unique: true },
    description: { type: String },
    permissions: [
      {
        module: { type: String, enum: Object.values(MODULES), required: true },
        actions: [{ type: String, enum: Object.values(PERMISSION_ACTIONS) }],
      },
    ],
    isSystem: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'roles' },
);

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  roleCode: RoleCode;
  organizationId?: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  regionId?: mongoose.Types.ObjectId;
  managerId?: mongoose.Types.ObjectId;
  teamName?: string;
  region?: string;
  area?: string;
  territory?: string;
  assignedFarmIds: mongoose.Types.ObjectId[];
  avatarUrl?: string;
  fcmTokens: string[];
  isActive: boolean;
  isDeleted: boolean;
  lastLoginAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    roleCode: { type: String, enum: Object.values(ROLES), required: true, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region', index: true },
    managerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    teamName: { type: String, trim: true },
    region: { type: String, trim: true },
    area: { type: String, trim: true },
    territory: { type: String, trim: true },
    assignedFarmIds: [{ type: Schema.Types.ObjectId, ref: 'Farm' }],
    avatarUrl: { type: String },
    fcmTokens: [{ type: String }],
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: 'users' },
);

export interface IEmployee extends Document {
  userId: mongoose.Types.ObjectId;
  employeeCode: string;
  fullName?: string;
  profilePhoto?: string;
  mobile?: string;
  email?: string;
  alternateContact?: string;
  dateOfBirth?: Date;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  department: string;
  designation: string;
  reportingManagerId?: mongoose.Types.ObjectId;
  teamName?: string;
  region?: string;
  area?: string;
  territory?: string;
  workLocation?: string;
  employmentStatus: 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE' | 'SUSPENDED' | 'TERMINATED';
  employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'FIELD_EXECUTIVE' | 'INTERN';
  assignedRoleCode?: RoleCode;
  address?: string;
  emergencyContact?: { name?: string; phone?: string; relation?: string };
  documents: Array<{ name: string; category: string; url: string; uploadedAt: Date }>;
  notes?: string;
  shiftId?: mongoose.Types.ObjectId;
  leaveBalances: Record<string, { total: number; used: number }>;
  history: Array<{ action: string; detail: string; byName?: string; at: Date }>;
  isSalesman: boolean;
  crmAssignmentEligible: boolean;
  organizationId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  regionId?: mongoose.Types.ObjectId;
  joiningDate: Date;
  isActive: boolean;
}

const employeeSchema = new Schema<IEmployee>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeCode: { type: String, required: true, unique: true, uppercase: true },
    fullName: { type: String, trim: true },
    profilePhoto: { type: String },
    mobile: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    alternateContact: { type: String, trim: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER'] },
    department: { type: String, required: true, trim: true, index: true },
    designation: { type: String, required: true, trim: true },
    reportingManagerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    teamName: { type: String, trim: true, index: true },
    region: { type: String, trim: true, index: true },
    area: { type: String, trim: true },
    territory: { type: String, trim: true },
    workLocation: { type: String, trim: true },
    employmentStatus: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'],
      default: 'ACTIVE',
      index: true,
    },
    employmentType: {
      type: String,
      enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'FIELD_EXECUTIVE', 'INTERN'],
      default: 'FULL_TIME',
    },
    assignedRoleCode: { type: String, enum: Object.values(ROLES) },
    address: { type: String, trim: true },
    emergencyContact: {
      name: String,
      phone: String,
      relation: String,
    },
    documents: [
      {
        name: String,
        category: String,
        url: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    notes: { type: String },
    shiftId: { type: Schema.Types.ObjectId, ref: 'WorkShift' },
    leaveBalances: { type: Schema.Types.Mixed, default: {} },
    history: [
      {
        action: String,
        detail: String,
        byName: String,
        at: { type: Date, default: Date.now },
      },
    ],
    isSalesman: { type: Boolean, default: false, index: true },
    crmAssignmentEligible: { type: Boolean, default: false, index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region' },
    joiningDate: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, collection: 'employees' },
);

export interface ICustomer extends Document {
  customerCode?: string;
  name: string;
  username?: string;
  companyName?: string;
  contactPerson?: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  address?: string;
  state?: string;
  city?: string;
  pincode?: string;
  region?: string;
  area?: string;
  territory?: string;
  customerCategory?: string;
  customerType?: 'DIRECT_FARM' | 'DEALER' | 'DISTRIBUTOR' | 'RETAIL' | 'INSTITUTIONAL' | 'ECOMMERCE';
  sourceLeadId?: mongoose.Types.ObjectId;
  assignedSalesmanId?: mongoose.Types.ObjectId;
  accountManagerId?: mongoose.Types.ObjectId;
  customerStatus?: 'ACTIVE' | 'INACTIVE' | 'PROSPECT' | 'VIP' | 'CHURNED';
  lastContactDate?: Date;
  nextFollowUpDate?: Date;
  notes?: string;
  notesList?: Array<{ text: string; authorId?: mongoose.Types.ObjectId; authorName?: string; createdAt: Date }>;
  leadTimeline?: Array<Record<string, unknown>>;
  passwordHash?: string;
  avatarUrl?: string;
  emailVerified: boolean;
  emailVerificationTokenHash?: string;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  fcmTokens: string[];
  organizationId?: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  isActive: boolean;
  isDeleted: boolean;
  lastLoginAt?: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    customerCode: { type: String, trim: true, uppercase: true, index: true },
    name: { type: String, required: true, trim: true },
    username: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    companyName: { type: String, trim: true },
    contactPerson: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    alternatePhone: { type: String, trim: true },
    address: { type: String, trim: true },
    state: { type: String, trim: true },
    city: { type: String, trim: true },
    pincode: { type: String, trim: true },
    region: { type: String, trim: true, index: true },
    area: { type: String, trim: true },
    territory: { type: String, trim: true },
    customerCategory: { type: String, trim: true },
    customerType: {
      type: String,
      enum: ['DIRECT_FARM', 'DEALER', 'DISTRIBUTOR', 'RETAIL', 'INSTITUTIONAL', 'ECOMMERCE'],
      default: 'ECOMMERCE',
    },
    sourceLeadId: { type: Schema.Types.ObjectId, ref: 'Lead', index: true },
    assignedSalesmanId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    accountManagerId: { type: Schema.Types.ObjectId, ref: 'User' },
    customerStatus: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'PROSPECT', 'VIP', 'CHURNED'],
      default: 'ACTIVE',
      index: true,
    },
    lastContactDate: { type: Date },
    nextFollowUpDate: { type: Date },
    notes: { type: String },
    notesList: [
      {
        text: String,
        authorId: Schema.Types.ObjectId,
        authorName: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    leadTimeline: [{ type: Schema.Types.Mixed }],
    passwordHash: { type: String, select: false },
    avatarUrl: { type: String },
    emailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    fcmTokens: [{ type: String }],
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization' },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: 'customers' },
);

export interface IDealer extends Document {
  userId?: mongoose.Types.ObjectId;
  organizationId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  regionId?: mongoose.Types.ObjectId;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  gstin?: string;
  pan?: string;
  city: string;
  state: string;
  address: string;
  creditLimit: number;
  outstandingBalance: number;
  status: 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED';
  isDeleted: boolean;
}

const dealerSchema = new Schema<IDealer>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region', index: true },
    businessName: { type: String, required: true, trim: true },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true },
    gstin: { type: String, trim: true },
    pan: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    creditLimit: { type: Number, default: 100000 },
    outstandingBalance: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'dealers' },
);

export interface IRefreshToken extends Document {
  subjectId: mongoose.Types.ObjectId;
  userType: 'EMPLOYEE' | 'CUSTOMER' | 'DEALER';
  tokenHash: string;
  expiresAt: Date;
  revokedAt?: Date;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    subjectId: { type: Schema.Types.ObjectId, required: true, index: true },
    userType: { type: String, enum: ['EMPLOYEE', 'CUSTOMER', 'DEALER'], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    revokedAt: { type: Date },
  },
  { timestamps: true, collection: 'refreshTokens' },
);

export const PermissionRecordModel = mongoose.model<IPermissionRecord>('PermissionRecord', permissionSchema);
export const RoleModel = mongoose.model<IRole>('Role', roleSchema);
export const UserModel = mongoose.model<IUser>('User', userSchema);
export const EmployeeModel = mongoose.model<IEmployee>('Employee', employeeSchema);
export const CustomerModel = mongoose.model<ICustomer>('Customer', customerSchema);
export const DealerModel = mongoose.model<IDealer>('Dealer', dealerSchema);
export const RefreshTokenModel = mongoose.model<IRefreshToken>('RefreshToken', refreshTokenSchema);
