import mongoose, { Schema, Document } from 'mongoose';
import {
  CRM_TASK_STATUSES,
  CRM_TASK_TYPES,
  CrmTaskStatus,
  CrmTaskType,
  ENQUIRY_TYPES,
  EnquiryType,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STAGES,
  LeadPriority,
  LeadSource,
  LeadStage,
} from '@holstein/constants';

export interface ILead extends Document {
  leadNumber: string;
  name: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  companyName?: string;
  farmOrBusinessName?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  region?: string;
  area?: string;
  territory?: string;
  source: LeadSource | string;
  medium: 'WEBSITE_MANUAL' | 'BULK_IMPORT' | 'THIRD_PARTY' | string;
  integrationProvider?: string;
  externalRefId?: string;
  leadCategory?: string;
  productInterest?: string;
  businessRequirement?: string;
  stage: LeadStage | string;
  priority: LeadPriority;
  estimatedBusinessValue?: number;
  estimatedMonthlyOrderValue?: number;
  assignedToId?: mongoose.Types.ObjectId;
  ownerId?: mongoose.Types.ObjectId;
  telecallerId?: mongoose.Types.ObjectId;
  fieldSalesId?: mongoose.Types.ObjectId;
  salesManagerId?: mongoose.Types.ObjectId;
  transferredToSales: boolean;
  transferredToSalesAt?: Date;
  confirmedAt?: Date;
  successDate?: Date;
  failureDate?: Date;
  assignedManagerId?: mongoose.Types.ObjectId;
  createdById?: mongoose.Types.ObjectId;
  nextFollowUpDate?: Date;
  expectedConversionDate?: Date;
  convertedCustomerId?: mongoose.Types.ObjectId;
  convertedAt?: Date;
  notes?: string;
  statusHistory: Array<{
    fromStage?: string;
    toStage: string;
    changedById?: mongoose.Types.ObjectId;
    changedByName?: string;
    note?: string;
    timestamp: Date;
  }>;
  assignmentHistory: Array<{
    fromUserId?: mongoose.Types.ObjectId;
    fromUserName?: string;
    toUserId: mongoose.Types.ObjectId;
    toUserName: string;
    method: 'ROUND_ROBIN' | 'MANUAL' | 'BULK' | 'SELF';
    assignedById?: mongoose.Types.ObjectId;
    assignedByName?: string;
    reason?: string;
    timestamp: Date;
  }>;
  notesList: Array<{
    text: string;
    authorId?: mongoose.Types.ObjectId;
    authorName?: string;
    createdAt: Date;
  }>;
  callLogs: Array<{
    direction: 'OUTGOING' | 'INCOMING';
    outcome: string;
    durationSec?: number;
    notes?: string;
    loggedById?: mongoose.Types.ObjectId;
    loggedByName?: string;
    loggedAt: Date;
  }>;
  customFields?: Record<string, string>;
  isArchived: boolean;
  isDeleted: boolean;
}

const leadSchema = new Schema<ILead>(
  {
    leadNumber: { type: String, trim: true, uppercase: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    alternatePhone: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true, index: true },
    companyName: { type: String, trim: true },
    farmOrBusinessName: { type: String, trim: true },
    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    region: { type: String, trim: true, index: true },
    area: { type: String, trim: true, index: true },
    territory: { type: String, trim: true, index: true },
    source: {
      type: String,
      enum: LEAD_SOURCES,
      default: 'MANUAL',
      index: true,
    },
    medium: {
      type: String,
      enum: ['WEBSITE_MANUAL', 'BULK_IMPORT', 'THIRD_PARTY'],
      default: 'WEBSITE_MANUAL',
      index: true,
    },
    integrationProvider: { type: String, trim: true },
    externalRefId: { type: String, trim: true, index: true },
    leadCategory: { type: String, trim: true },
    productInterest: { type: String, trim: true },
    businessRequirement: { type: String, trim: true },
    stage: { type: String, default: 'NEW', index: true },
    priority: { type: String, enum: LEAD_PRIORITIES, default: 'MEDIUM', index: true },
    estimatedBusinessValue: { type: Number },
    estimatedMonthlyOrderValue: { type: Number },
    assignedToId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    telecallerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    fieldSalesId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    salesManagerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    transferredToSales: { type: Boolean, default: false, index: true },
    transferredToSalesAt: { type: Date },
    confirmedAt: { type: Date },
    successDate: { type: Date },
    failureDate: { type: Date },
    assignedManagerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    createdById: { type: Schema.Types.ObjectId, ref: 'User' },
    nextFollowUpDate: { type: Date, index: true },
    expectedConversionDate: { type: Date },
    convertedCustomerId: { type: Schema.Types.ObjectId, ref: 'Customer' },
    convertedAt: { type: Date },
    notes: { type: String },
    statusHistory: [
      {
        fromStage: String,
        toStage: String,
        changedById: Schema.Types.ObjectId,
        changedByName: String,
        note: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    assignmentHistory: [
      {
        fromUserId: Schema.Types.ObjectId,
        fromUserName: String,
        toUserId: Schema.Types.ObjectId,
        toUserName: String,
        method: { type: String, enum: ['ROUND_ROBIN', 'MANUAL', 'BULK', 'SELF'], default: 'MANUAL' },
        assignedById: Schema.Types.ObjectId,
        assignedByName: String,
        reason: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    notesList: [
      {
        text: String,
        authorId: Schema.Types.ObjectId,
        authorName: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    callLogs: [
      {
        direction: { type: String, enum: ['OUTGOING', 'INCOMING'], default: 'OUTGOING' },
        outcome: String,
        durationSec: Number,
        notes: String,
        loggedById: Schema.Types.ObjectId,
        loggedByName: String,
        loggedAt: { type: Date, default: Date.now },
      },
    ],
    customFields: { type: Schema.Types.Mixed },
    isArchived: { type: Boolean, default: false, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, collection: 'leads' },
);

export interface ICrmTask extends Document {
  taskNumber: string;
  title: string;
  description?: string;
  taskType: CrmTaskType;
  relatedType: 'LEAD' | 'CUSTOMER' | 'GENERAL';
  leadId?: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  planId?: mongoose.Types.ObjectId;
  assignedToId: mongoose.Types.ObjectId;
  assignedById?: mongoose.Types.ObjectId;
  createdById?: mongoose.Types.ObjectId;
  priority: LeadPriority;
  startDate?: Date;
  dueDate: Date;
  dueTime?: string;
  status: CrmTaskStatus;
  stageAtCreation?: string;
  followUpRequired: boolean;
  totalCalls: number;
  outgoingCalls: number;
  startedAt?: Date;
  completedAt?: Date;
  remarks?: string;
  isRecurring: boolean;
  recurrenceRule?: string;
  history: Array<{
    action: string;
    fromStatus?: string;
    toStatus?: string;
    note?: string;
    byName?: string;
    at: Date;
  }>;
  isDeleted: boolean;
}

const crmTaskSchema = new Schema<ICrmTask>(
  {
    taskNumber: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    description: { type: String },
    taskType: { type: String, enum: CRM_TASK_TYPES, default: 'FOLLOW_UP' },
    relatedType: { type: String, enum: ['LEAD', 'CUSTOMER', 'GENERAL'], default: 'LEAD', index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'SalesPlan', index: true },
    assignedToId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedById: { type: Schema.Types.ObjectId, ref: 'User' },
    createdById: { type: Schema.Types.ObjectId, ref: 'User' },
    priority: { type: String, enum: LEAD_PRIORITIES, default: 'MEDIUM' },
    startDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true, index: true },
    dueTime: { type: String, trim: true },
    status: { type: String, enum: CRM_TASK_STATUSES, default: 'PENDING', index: true },
    stageAtCreation: { type: String },
    followUpRequired: { type: Boolean, default: true },
    totalCalls: { type: Number, default: 0 },
    outgoingCalls: { type: Number, default: 0 },
    startedAt: { type: Date },
    completedAt: { type: Date },
    remarks: { type: String },
    isRecurring: { type: Boolean, default: false },
    recurrenceRule: { type: String },
    history: [
      {
        action: String,
        fromStatus: String,
        toStatus: String,
        note: String,
        byName: String,
        at: { type: Date, default: Date.now },
      },
    ],
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'crmTasks' },
);

export interface ISalesPlan extends Document {
  planNumber: string;
  title: string;
  planType: 'DAILY' | 'WEEKLY';
  planDate: Date;
  endDate?: Date;
  salesmanId: mongoose.Types.ObjectId;
  managerId?: mongoose.Types.ObjectId;
  region?: string;
  area?: string;
  territory?: string;
  plannedVisitsCount: number;
  completedVisitsCount: number;
  plannedFollowUpsCount: number;
  completedFollowUpsCount: number;
  status: 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  notes?: string;
  items: Array<{
    kind: 'CUSTOMER_VISIT' | 'LEAD_FOLLOWUP' | 'TASK';
    leadId?: mongoose.Types.ObjectId;
    customerId?: mongoose.Types.ObjectId;
    targetName: string;
    scheduledTime?: string;
    location?: string;
    completed: boolean;
    outcome?: string;
  }>;
}

const salesPlanSchema = new Schema<ISalesPlan>(
  {
    planNumber: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true, trim: true },
    planType: { type: String, enum: ['DAILY', 'WEEKLY'], default: 'DAILY' },
    planDate: { type: Date, required: true, index: true },
    endDate: { type: Date },
    salesmanId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    managerId: { type: Schema.Types.ObjectId, ref: 'User' },
    region: { type: String, trim: true },
    area: { type: String, trim: true },
    territory: { type: String, trim: true },
    plannedVisitsCount: { type: Number, default: 0 },
    completedVisitsCount: { type: Number, default: 0 },
    plannedFollowUpsCount: { type: Number, default: 0 },
    completedFollowUpsCount: { type: Number, default: 0 },
    status: { type: String, enum: ['DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED'], default: 'ACTIVE' },
    notes: { type: String },
    items: [
      {
        kind: { type: String, enum: ['CUSTOMER_VISIT', 'LEAD_FOLLOWUP', 'TASK'], default: 'CUSTOMER_VISIT' },
        leadId: Schema.Types.ObjectId,
        customerId: Schema.Types.ObjectId,
        targetName: String,
        scheduledTime: String,
        location: String,
        completed: { type: Boolean, default: false },
        outcome: String,
      },
    ],
  },
  { timestamps: true, collection: 'salesPlans' },
);

export interface IRoundRobinRule extends Document {
  name: string;
  isEnabled: boolean;
  isPaused: boolean;
  autoAssignOnLeadCreate: boolean;
  onlyPresentEmployees: boolean;
  respectRegion: boolean;
  respectArea: boolean;
  respectTerritory: boolean;
  region?: string;
  area?: string;
  territory?: string;
  teamName?: string;
  eligibleUserIds: mongoose.Types.ObjectId[];
  currentCursorIndex: number;
  totalAssignedCount: number;
  preventDuplicateByPhone: boolean;
  preventDuplicateByEmail: boolean;
  pipelineStages: Array<{
    key: string;
    label: string;
    color: string;
    order: number;
    isDefault?: boolean;
    isWonStage?: boolean;
    isLostStage?: boolean;
    isActive: boolean;
  }>;
  customLeadFields: Array<{ key: string; label: string; required?: boolean }>;
}

const DEFAULT_PIPELINE_STAGES = LEAD_STAGES.map((stage, idx) => ({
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
}));

const roundRobinRuleSchema = new Schema<IRoundRobinRule>(
  {
    name: { type: String, required: true, trim: true, default: 'Default Round Robin' },
    isEnabled: { type: Boolean, default: true },
    isPaused: { type: Boolean, default: false },
    autoAssignOnLeadCreate: { type: Boolean, default: true },
    onlyPresentEmployees: { type: Boolean, default: false },
    respectRegion: { type: Boolean, default: true },
    respectArea: { type: Boolean, default: false },
    respectTerritory: { type: Boolean, default: false },
    region: { type: String, trim: true },
    area: { type: String, trim: true },
    territory: { type: String, trim: true },
    teamName: { type: String, trim: true },
    eligibleUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    currentCursorIndex: { type: Number, default: 0 },
    totalAssignedCount: { type: Number, default: 0 },
    preventDuplicateByPhone: { type: Boolean, default: true },
    preventDuplicateByEmail: { type: Boolean, default: true },
    pipelineStages: { type: Schema.Types.Mixed, default: DEFAULT_PIPELINE_STAGES as any },
    customLeadFields: { type: Schema.Types.Mixed, default: [] as any },
  },
  { timestamps: true, collection: 'crmRoundRobinRules' },
);

export interface IRoundRobinDistributionLog extends Document {
  mode: 'ROUND_ROBIN' | 'MANUAL' | 'BULK';
  leadIds: mongoose.Types.ObjectId[];
  leadCount: number;
  employeeBreakdown: Array<{ userId: mongoose.Types.ObjectId; name: string; email: string; count: number }>;
  triggeredById?: mongoose.Types.ObjectId;
  triggeredByName?: string;
  ruleName?: string;
}

const distributionLogSchema = new Schema<IRoundRobinDistributionLog>(
  {
    mode: { type: String, enum: ['ROUND_ROBIN', 'MANUAL', 'BULK'], default: 'ROUND_ROBIN' },
    leadIds: [{ type: Schema.Types.ObjectId, ref: 'Lead' }],
    leadCount: { type: Number, default: 0 },
    employeeBreakdown: [
      {
        userId: Schema.Types.ObjectId,
        name: String,
        email: String,
        count: Number,
      },
    ],
    triggeredById: { type: Schema.Types.ObjectId, ref: 'User' },
    triggeredByName: { type: String },
    ruleName: { type: String },
  },
  { timestamps: true, collection: 'crmDistributionLogs' },
);

export interface ISalesTarget extends Document {
  salesOfficerId: mongoose.Types.ObjectId;
  regionId?: mongoose.Types.ObjectId;
  hierarchyLevel: 'NATIONAL' | 'REGIONAL' | 'AREA' | 'TERRITORY' | 'SALESMAN';
  region?: string;
  area?: string;
  territory?: string;
  periodLabel: string;
  targetRevenue: number;
  achievedRevenue: number;
  targetNewDealers: number;
  achievedNewDealers: number;
  targetLeads: number;
  achievedLeads: number;
  targetVisits: number;
  achievedVisits: number;
}

const salesTargetSchema = new Schema<ISalesTarget>(
  {
    salesOfficerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region' },
    hierarchyLevel: {
      type: String,
      enum: ['NATIONAL', 'REGIONAL', 'AREA', 'TERRITORY', 'SALESMAN'],
      default: 'SALESMAN',
    },
    region: { type: String, trim: true },
    area: { type: String, trim: true },
    territory: { type: String, trim: true },
    periodLabel: { type: String, required: true },
    targetRevenue: { type: Number, required: true },
    achievedRevenue: { type: Number, default: 0 },
    targetNewDealers: { type: Number, default: 5 },
    achievedNewDealers: { type: Number, default: 0 },
    targetLeads: { type: Number, default: 20 },
    achievedLeads: { type: Number, default: 0 },
    targetVisits: { type: Number, default: 30 },
    achievedVisits: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'salesTargets' },
);

export interface ISalesVisit extends Document {
  salesOfficerId: mongoose.Types.ObjectId;
  leadId?: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  dealerId?: mongoose.Types.ObjectId;
  planId?: mongoose.Types.ObjectId;
  customerName: string;
  location: string;
  visitDate: Date;
  purpose: string;
  outcome: string;
  status: 'PLANNED' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';
  remarks?: string;
  nextFollowUpDate?: Date;
  geoLocation?: { lat: number; lng: number; accuracy?: number };
}

const salesVisitSchema = new Schema<ISalesVisit>(
  {
    salesOfficerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'Lead', index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', index: true },
    dealerId: { type: Schema.Types.ObjectId, ref: 'Dealer' },
    planId: { type: Schema.Types.ObjectId, ref: 'SalesPlan' },
    customerName: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    visitDate: { type: Date, default: Date.now, index: true },
    purpose: { type: String, required: true },
    outcome: { type: String, default: 'Pending visit' },
    status: {
      type: String,
      enum: ['PLANNED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED'],
      default: 'COMPLETED',
    },
    remarks: { type: String },
    nextFollowUpDate: { type: Date },
    geoLocation: { lat: Number, lng: Number, accuracy: Number },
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
export const CrmTaskModel = mongoose.model<ICrmTask>('CrmTask', crmTaskSchema);
export const SalesPlanModel = mongoose.model<ISalesPlan>('SalesPlan', salesPlanSchema);
export const RoundRobinRuleModel = mongoose.model<IRoundRobinRule>('RoundRobinRule', roundRobinRuleSchema);
export const RoundRobinDistributionLogModel = mongoose.model<IRoundRobinDistributionLog>(
  'RoundRobinDistributionLog',
  distributionLogSchema,
);
export const SalesTargetModel = mongoose.model<ISalesTarget>('SalesTarget', salesTargetSchema);
export const SalesVisitModel = mongoose.model<ISalesVisit>('SalesVisit', salesVisitSchema);
export const EnquiryModel = mongoose.model<IEnquiry>('Enquiry', enquirySchema);
