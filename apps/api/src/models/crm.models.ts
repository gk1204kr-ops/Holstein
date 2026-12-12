import mongoose, { Schema, Document } from 'mongoose';
import { ENQUIRY_TYPES, EnquiryType, LEAD_STAGES, LeadStage } from '@holstein/constants';

export interface ILead extends Document {
  name: string;
  phone: string;
  email?: string;
  farmOrBusinessName?: string;
  city?: string;
  state?: string;
  source: 'WEBSITE' | 'FIELD_VISIT' | 'DEALER_REFERRAL' | 'PHONE' | 'ANDROID';
  stage: LeadStage;
  estimatedMonthlyOrderValue?: number;
  assignedToId?: mongoose.Types.ObjectId;
  nextFollowUpDate?: Date;
  notes?: string;
  isDeleted: boolean;
}

const leadSchema = new Schema<ILead>(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    farmOrBusinessName: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    source: {
      type: String,
      enum: ['WEBSITE', 'FIELD_VISIT', 'DEALER_REFERRAL', 'PHONE', 'ANDROID'],
      default: 'FIELD_VISIT',
    },
    stage: { type: String, enum: LEAD_STAGES, default: 'NEW', index: true },
    estimatedMonthlyOrderValue: { type: Number },
    assignedToId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    nextFollowUpDate: { type: Date },
    notes: { type: String },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'leads' },
);

export interface ISalesTarget extends Document {
  salesOfficerId: mongoose.Types.ObjectId;
  regionId?: mongoose.Types.ObjectId;
  periodLabel: string;
  targetRevenue: number;
  achievedRevenue: number;
  targetNewDealers: number;
  achievedNewDealers: number;
}

const salesTargetSchema = new Schema<ISalesTarget>(
  {
    salesOfficerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region' },
    periodLabel: { type: String, required: true },
    targetRevenue: { type: Number, required: true },
    achievedRevenue: { type: Number, default: 0 },
    targetNewDealers: { type: Number, default: 5 },
    achievedNewDealers: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'salesTargets' },
);

export interface ISalesVisit extends Document {
  salesOfficerId: mongoose.Types.ObjectId;
  leadId?: mongoose.Types.ObjectId;
  dealerId?: mongoose.Types.ObjectId;
  customerName: string;
  location: string;
  visitDate: Date;
  purpose: string;
  outcome: string;
  nextFollowUpDate?: Date;
}

const salesVisitSchema = new Schema<ISalesVisit>(
  {
    salesOfficerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
    dealerId: { type: Schema.Types.ObjectId, ref: 'Dealer' },
    customerName: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    visitDate: { type: Date, default: Date.now },
    purpose: { type: String, required: true },
    outcome: { type: String, required: true },
    nextFollowUpDate: { type: Date },
  },
  { timestamps: true, collection: 'salesVisits' },
);

export interface IEnquiry extends Document {
  type: EnquiryType;
  name: string;
  email: string;
  phone: string;
  companyOrFarm?: string;
  city?: string;
  state?: string;
  message: string;
  status: 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  assignedToId?: mongoose.Types.ObjectId;
}

const enquirySchema = new Schema<IEnquiry>(
  {
    type: { type: String, enum: ENQUIRY_TYPES, default: 'GENERAL', index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    companyOrFarm: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'], default: 'NEW', index: true },
    assignedToId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'enquiries' },
);

export const LeadModel = mongoose.model<ILead>('Lead', leadSchema);
export const SalesTargetModel = mongoose.model<ISalesTarget>('SalesTarget', salesTargetSchema);
export const SalesVisitModel = mongoose.model<ISalesVisit>('SalesVisit', salesVisitSchema);
export const EnquiryModel = mongoose.model<IEnquiry>('Enquiry', enquirySchema);
