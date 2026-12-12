import mongoose, { Schema, Document } from 'mongoose';

export interface IOrganization extends Document {
  name: string;
  code: string;
  gstin?: string;
  email: string;
  phone: string;
  address: string;
  logoUrl?: string;
  isActive: boolean;
  isDeleted: boolean;
}

const organizationSchema = new Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    gstin: { type: String, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    logoUrl: { type: String },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'organizations' },
);

export interface IRegion extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  code: string;
  state: string;
  managerId?: mongoose.Types.ObjectId;
  isActive: boolean;
  isDeleted: boolean;
}

const regionSchema = new Schema<IRegion>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    state: { type: String, required: true, trim: true },
    managerId: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'regions' },
);

export interface IBranch extends Document {
  organizationId: mongoose.Types.ObjectId;
  regionId?: mongoose.Types.ObjectId;
  name: string;
  code: string;
  city: string;
  state: string;
  address?: string;
  phone?: string;
  managerId?: mongoose.Types.ObjectId;
  isActive: boolean;
  isDeleted: boolean;
}

const branchSchema = new Schema<IBranch>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region', index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    phone: { type: String, trim: true },
    managerId: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'branches' },
);

export const OrganizationModel = mongoose.model<IOrganization>('Organization', organizationSchema);
export const RegionModel = mongoose.model<IRegion>('Region', regionSchema);
export const BranchModel = mongoose.model<IBranch>('Branch', branchSchema);
