import mongoose, { Schema, Document } from 'mongoose';
import {
  ANIMAL_CATEGORIES,
  ANIMAL_HEALTH_STATUSES,
  AnimalCategory,
  AnimalHealthStatus,
  CASE_SEVERITIES,
  CaseSeverity,
  MILK_SHIFTS,
  MilkShift,
} from '@holstein/constants';

export interface IFarmer extends Document {
  organizationId: mongoose.Types.ObjectId;
  farmerCode: string;
  name: string;
  phone: string;
  email?: string;
  village?: string;
  city: string;
  district: string;
  state: string;
  status: 'ACTIVE' | 'INACTIVE';
  assignedUserIds: mongoose.Types.ObjectId[];
  isDeleted: boolean;
}

const farmerSchema = new Schema<IFarmer>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    farmerCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true },
    village: { type: String, trim: true },
    city: { type: String, required: true, trim: true, index: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true },
    assignedUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'farmers' },
);

export interface ICollectionCenter extends Document {
  organizationId: mongoose.Types.ObjectId;
  code: string;
  name: string;
  village?: string;
  city: string;
  district?: string;
  state: string;
  phone?: string;
  inchargeUserId?: mongoose.Types.ObjectId;
  assignedUserIds: mongoose.Types.ObjectId[];
  capacityLitres: number;
  isActive: boolean;
  isDeleted: boolean;
}

const collectionCenterSchema = new Schema<ICollectionCenter>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    village: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    district: { type: String, trim: true },
    state: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    inchargeUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    capacityLitres: { type: Number, default: 1000, min: 1 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'collectionCenters' },
);

export interface IFarm extends Document {
  organizationId: mongoose.Types.ObjectId;
  branchId?: mongoose.Types.ObjectId;
  regionId?: mongoose.Types.ObjectId;
  farmerId?: mongoose.Types.ObjectId;
  ownerUserId?: mongoose.Types.ObjectId;
  assignedUserIds: mongoose.Types.ObjectId[];
  code: string;
  name: string;
  ownerName: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  capacity: number;
  isActive: boolean;
  isDeleted: boolean;
}

const farmSchema = new Schema<IFarm>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', index: true },
    regionId: { type: Schema.Types.ObjectId, ref: 'Region', index: true },
    farmerId: { type: Schema.Types.ObjectId, ref: 'Farmer', index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    village: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    capacity: { type: Number, default: 100 },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'farms' },
);

export interface IAnimal extends Document {
  farmId: mongoose.Types.ObjectId;
  animalCode: string;
  earTag: string;
  rfidTag?: string;
  name: string;
  breed: string;
  category: AnimalCategory;
  gender: 'FEMALE' | 'MALE';
  dateOfBirth: Date;
  weightKg: number;
  heightCm?: number;
  bodyConditionScore?: number;
  healthStatus: AnimalHealthStatus;
  lactationStage?: string;
  daysInLactation?: number;
  expectedDryDate?: Date;
  avgDailyMilkLitres?: number;
  photoUrl?: string;
  transferHistory: Array<{
    fromFarmName?: string;
    toFarmName: string;
    transferredAt: Date;
    note?: string;
  }>;
  isActive: boolean;
  isDeleted: boolean;
}

const animalSchema = new Schema<IAnimal>(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    animalCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    earTag: { type: String, required: true, unique: true, trim: true },
    rfidTag: { type: String, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    breed: { type: String, required: true, trim: true },
    category: { type: String, enum: ANIMAL_CATEGORIES, required: true, index: true },
    gender: { type: String, enum: ['FEMALE', 'MALE'], required: true },
    dateOfBirth: { type: Date, required: true },
    weightKg: { type: Number, required: true },
    heightCm: { type: Number },
    bodyConditionScore: { type: Number, min: 1, max: 5 },
    healthStatus: { type: String, enum: ANIMAL_HEALTH_STATUSES, default: 'HEALTHY', index: true },
    lactationStage: { type: String },
    daysInLactation: { type: Number },
    expectedDryDate: { type: Date },
    avgDailyMilkLitres: { type: Number, default: 0 },
    photoUrl: { type: String },
    transferHistory: [
      {
        fromFarmName: String,
        toFarmName: String,
        transferredAt: { type: Date, default: Date.now },
        note: String,
      },
    ],
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'animals' },
);

export interface IPedigreeRecord extends Document {
  animalId: mongoose.Types.ObjectId;
  sireCode?: string;
  sireBreed?: string;
  damCode?: string;
  damBreed?: string;
  generationNotes?: string;
  geneticMeritScore?: number;
}

const pedigreeSchema = new Schema<IPedigreeRecord>(
  {
    animalId: { type: Schema.Types.ObjectId, ref: 'Animal', required: true, unique: true },
    sireCode: { type: String, trim: true },
    sireBreed: { type: String, trim: true },
    damCode: { type: String, trim: true },
    damBreed: { type: String, trim: true },
    generationNotes: { type: String },
    geneticMeritScore: { type: Number },
  },
  { timestamps: true, collection: 'pedigreeRecords' },
);

export interface IBreedingRecord extends Document {
  animalId: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  breedingDate: Date;
  method: 'ARTIFICIAL_INSEMINATION' | 'NATURAL';
  sireBatchCode?: string;
  expectedCalvingDate?: Date;
  pregnancyConfirmed?: boolean;
  calvingOutcome?: string;
  recordedBy?: mongoose.Types.ObjectId;
}

const breedingSchema = new Schema<IBreedingRecord>(
  {
    animalId: { type: Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    breedingDate: { type: Date, required: true },
    method: { type: String, enum: ['ARTIFICIAL_INSEMINATION', 'NATURAL'], default: 'ARTIFICIAL_INSEMINATION' },
    sireBatchCode: { type: String },
    expectedCalvingDate: { type: Date },
    pregnancyConfirmed: { type: Boolean, default: false },
    calvingOutcome: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'breedingRecords' },
);

export interface IMedicine extends Document {
  name: string;
  code: string;
  manufacturer?: string;
  category: string;
  unit: string;
  stockQuantity: number;
  reorderLevel: number;
  expiryDate?: Date;
  isActive: boolean;
}

const medicineSchema = new Schema<IMedicine>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    manufacturer: { type: String, trim: true },
    category: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
    stockQuantity: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 10, min: 0 },
    expiryDate: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'medicines' },
);

export interface IVeterinaryRecord extends Document {
  animalId: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  veterinaryOfficerId?: mongoose.Types.ObjectId;
  caseType: 'CHECKUP' | 'DISEASE' | 'VACCINATION' | 'TREATMENT' | 'FOLLOW_UP';
  issue: string;
  severity: CaseSeverity;
  diagnosis?: string;
  treatmentGiven?: string;
  medicineId?: mongoose.Types.ObjectId;
  dosage?: string;
  notes?: string;
  visitDate: Date;
  followUpDate?: Date;
  status: 'IN_REVIEW' | 'UNDER_TREATMENT' | 'TREATMENT_STARTED' | 'ISOLATION' | 'RECOVERED' | 'CLOSED';
  createdAt?: Date;
  updatedAt?: Date;
}

const veterinarySchema = new Schema<IVeterinaryRecord>(
  {
    animalId: { type: Schema.Types.ObjectId, ref: 'Animal', required: true, index: true },
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    veterinaryOfficerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    caseType: {
      type: String,
      enum: ['CHECKUP', 'DISEASE', 'VACCINATION', 'TREATMENT', 'FOLLOW_UP'],
      required: true,
    },
    issue: { type: String, required: true, trim: true },
    severity: { type: String, enum: CASE_SEVERITIES, default: 'MEDIUM' },
    diagnosis: { type: String },
    treatmentGiven: { type: String },
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine' },
    dosage: { type: String },
    notes: { type: String },
    visitDate: { type: Date, default: Date.now, index: true },
    followUpDate: { type: Date, index: true },
    status: {
      type: String,
      enum: ['IN_REVIEW', 'UNDER_TREATMENT', 'TREATMENT_STARTED', 'ISOLATION', 'RECOVERED', 'CLOSED'],
      default: 'UNDER_TREATMENT',
      index: true,
    },
  },
  { timestamps: true, collection: 'veterinaryRecords' },
);

export interface IMilkCollection extends Document {
  farmId?: mongoose.Types.ObjectId;
  collectionCenterName?: string;
  sourceType: 'FARM' | 'CENTER';
  collectorId: mongoose.Types.ObjectId;
  collectionDate: Date;
  shift: MilkShift;
  quantityLitres: number;
  fatPercent?: number;
  snfPercent?: number;
  proteinPercent?: number;
  clientRequestId?: string;
  notes?: string;
  status: 'RECORDED' | 'VERIFIED' | 'REJECTED';
}

const milkCollectionSchema = new Schema<IMilkCollection>(
  {
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', index: true },
    collectionCenterName: { type: String, trim: true },
    sourceType: { type: String, enum: ['FARM', 'CENTER'], default: 'FARM', index: true },
    collectorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    collectionDate: { type: Date, required: true, index: true },
    shift: { type: String, enum: MILK_SHIFTS, required: true },
    quantityLitres: { type: Number, required: true, min: 0.1 },
    fatPercent: { type: Number, min: 0, max: 15 },
    snfPercent: { type: Number, min: 0, max: 15 },
    proteinPercent: { type: Number, min: 0, max: 10 },
    clientRequestId: { type: String, sparse: true, unique: true },
    notes: { type: String },
    status: { type: String, enum: ['RECORDED', 'VERIFIED', 'REJECTED'], default: 'RECORDED' },
  },
  { timestamps: true, collection: 'milkCollections' },
);

export interface IMilkQualityRecord extends Document {
  milkCollectionId?: mongoose.Types.ObjectId;
  farmId: mongoose.Types.ObjectId;
  animalId?: mongoose.Types.ObjectId;
  fatPercent: number;
  snfPercent: number;
  proteinPercent: number;
  temperatureC?: number;
  adulterationFree: boolean;
  result: 'PASSED' | 'RETEST_REQUIRED' | 'FAILED';
  testedBy: string;
  testedById?: mongoose.Types.ObjectId;
  testedAt: Date;
  notes?: string;
}

const milkQualitySchema = new Schema<IMilkQualityRecord>(
  {
    milkCollectionId: { type: Schema.Types.ObjectId, ref: 'MilkCollection' },
    farmId: { type: Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    animalId: { type: Schema.Types.ObjectId, ref: 'Animal', index: true },
    fatPercent: { type: Number, required: true },
    snfPercent: { type: Number, required: true },
    proteinPercent: { type: Number, required: true },
    temperatureC: { type: Number },
    adulterationFree: { type: Boolean, default: true },
    result: { type: String, enum: ['PASSED', 'RETEST_REQUIRED', 'FAILED'], default: 'PASSED', index: true },
    testedBy: { type: String, required: true },
    testedById: { type: Schema.Types.ObjectId, ref: 'User' },
    testedAt: { type: Date, default: Date.now, index: true },
    notes: { type: String },
  },
  { timestamps: true, collection: 'milkQualityRecords' },
);

export const FarmerModel = mongoose.model<IFarmer>('Farmer', farmerSchema);
export const CollectionCenterModel = mongoose.model<ICollectionCenter>(
  'CollectionCenter',
  collectionCenterSchema,
);
export const FarmModel = mongoose.model<IFarm>('Farm', farmSchema);
export const AnimalModel = mongoose.model<IAnimal>('Animal', animalSchema);
export const PedigreeRecordModel = mongoose.model<IPedigreeRecord>('PedigreeRecord', pedigreeSchema);
export const BreedingRecordModel = mongoose.model<IBreedingRecord>('BreedingRecord', breedingSchema);
export const MedicineModel = mongoose.model<IMedicine>('Medicine', medicineSchema);
export const VeterinaryRecordModel = mongoose.model<IVeterinaryRecord>('VeterinaryRecord', veterinarySchema);
export const MilkCollectionModel = mongoose.model<IMilkCollection>('MilkCollection', milkCollectionSchema);
export const MilkQualityRecordModel = mongoose.model<IMilkQualityRecord>('MilkQualityRecord', milkQualitySchema);
