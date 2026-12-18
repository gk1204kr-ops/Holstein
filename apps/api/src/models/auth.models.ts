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
  department: string;
  designation: string;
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
    department: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch' },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region' },
    joiningDate: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'employees' },
);

export interface ICustomer extends Document {
  name: string;
  username?: string;
  email: string;
  phone: string;
  passwordHash: string;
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
    name: { type: String, required: true, trim: true },
    username: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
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
