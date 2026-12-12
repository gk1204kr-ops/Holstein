import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS } from '@holstein/constants';
import {
  animalSchema,
  farmSchema,
  milkCollectionSchema,
  milkQualitySchema,
  veterinaryRecordSchema,
} from '@holstein/shared-validation';
import {
  AnimalModel,
  BreedingRecordModel,
  FarmModel,
  MedicineModel,
  MilkCollectionModel,
  MilkQualityRecordModel,
  OrganizationModel,
  PedigreeRecordModel,
  VeterinaryRecordModel,
} from '../../models';
import { authenticate } from '../../middleware/auth';
import { buildTenantScopeFilter, requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog } from '../../middleware/audit';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { sendSuccess } from '../../utils/apiResponse';

export const dairyRouter: Router = Router();

// ============================================================================
// Farms
// ============================================================================
dairyRouter.get(
  '/farms',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const scope = buildTenantScopeFilter(req.auth!, {
        branchField: 'branchId',
        regionField: 'regionId',
        farmField: '_id',
      });
      const filter: Record<string, unknown> = { isDeleted: false, ...scope };
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ name: rx }, { code: rx }, { ownerName: rx }, { district: rx }];
      }

      const [farms, total] = await Promise.all([
        FarmModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        FarmModel.countDocuments(filter),
      ]);

      const farmIds = farms.map((f) => f._id);
      const counts = await AnimalModel.aggregate([
        { $match: { farmId: { $in: farmIds }, isDeleted: false } },
        { $group: { _id: '$farmId', count: { $sum: 1 } } },
      ]);
      const countMap = new Map(counts.map((c) => [String(c._id), c.count as number]));

      const enriched = farms.map((f) => ({
        ...f,
        totalAnimals: countMap.get(String(f._id)) || 0,
      }));

      return sendSuccess(res, enriched, 'Farms fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/farms',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.CREATE),
  validateBody(farmSchema),
  async (req, res, next) => {
    try {
      let organizationId = req.auth!.organizationId;
      if (!organizationId) {
        const defaultOrg = await OrganizationModel.findOne({ isDeleted: false }).lean();
        organizationId = defaultOrg ? String(defaultOrg._id) : undefined;
      }
      if (!organizationId) {
        return next(new AppError('Organization is required to create a farm', 400, 'ORG_REQUIRED'));
      }
      const created = await FarmModel.create({ ...req.body, organizationId });
      await recordAuditLog({
        req,
        action: 'CREATE_FARM',
        module: MODULES.FARMS,
        entityType: 'Farm',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Farm created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Animals, Pedigree & Breeding
// ============================================================================
dairyRouter.get(
  '/animals',
  authenticate,
  requirePermission(MODULES.ANIMALS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const scope = buildTenantScopeFilter(req.auth!, { farmField: 'farmId' });
      const filter: Record<string, unknown> = { isDeleted: false, ...scope };

      if (req.query.farmId) filter.farmId = req.query.farmId;
      if (req.query.category) filter.category = req.query.category;
      if (req.query.healthStatus) filter.healthStatus = req.query.healthStatus;
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ animalCode: rx }, { earTag: rx }, { rfidTag: rx }, { name: rx }, { breed: rx }];
      }

      const [animals, total] = await Promise.all([
        AnimalModel.find(filter)
          .populate('farmId', 'name code')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        AnimalModel.countDocuments(filter),
      ]);

      const mapped = animals.map((a) => ({
        ...a,
        farmName:
          typeof a.farmId === 'object' && a.farmId && 'name' in a.farmId
            ? (a.farmId as { name: string }).name
            : undefined,
        farmId:
          typeof a.farmId === 'object' && a.farmId && '_id' in a.farmId
            ? String((a.farmId as { _id: unknown })._id)
            : String(a.farmId),
      }));

      return sendSuccess(res, mapped, 'Animals fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.get(
  '/animals/:id',
  authenticate,
  requirePermission(MODULES.ANIMALS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const animal = await AnimalModel.findOne({ _id: req.params.id, isDeleted: false })
        .populate('farmId', 'name code village district')
        .lean();
      if (!animal) return next(new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND'));
      return sendSuccess(res, animal);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/animals',
  authenticate,
  requirePermission(MODULES.ANIMALS, PERMISSION_ACTIONS.CREATE),
  validateBody(animalSchema),
  async (req, res, next) => {
    try {
      const farm = await FarmModel.findOne({ _id: req.body.farmId, isDeleted: false });
      if (!farm) return next(new AppError('Target farm not found', 404, 'FARM_NOT_FOUND'));

      const created = await AnimalModel.create({
        ...req.body,
        transferHistory: [
          {
            toFarmName: farm.name,
            transferredAt: new Date(),
            note: 'Initial registration',
          },
        ],
      });
      await recordAuditLog({
        req,
        action: 'REGISTER_ANIMAL',
        module: MODULES.ANIMALS,
        entityType: 'Animal',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Animal registered', 201);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.patch(
  '/animals/:id',
  authenticate,
  requirePermission(MODULES.ANIMALS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await AnimalModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Animal not found', 404, 'ANIMAL_NOT_FOUND'));
      return sendSuccess(res, updated, 'Animal updated');
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.get(
  '/pedigree',
  authenticate,
  requirePermission(MODULES.PEDIGREE, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const records = await PedigreeRecordModel.find()
        .populate('animalId', 'animalCode name earTag breed')
        .lean();
      return sendSuccess(res, records);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/pedigree',
  authenticate,
  requirePermission(MODULES.PEDIGREE, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const record = await PedigreeRecordModel.findOneAndUpdate(
        { animalId: req.body.animalId },
        req.body,
        { upsert: true, new: true },
      );
      return sendSuccess(res, record, 'Pedigree record saved', 201);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.get(
  '/breeding',
  authenticate,
  requirePermission(MODULES.BREEDING, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const records = await BreedingRecordModel.find()
        .populate('animalId', 'animalCode name earTag breed')
        .populate('farmId', 'name')
        .sort({ breedingDate: -1 })
        .lean();
      return sendSuccess(res, records);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/breeding',
  authenticate,
  requirePermission(MODULES.BREEDING, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await BreedingRecordModel.create({
        ...req.body,
        recordedBy: req.auth!.userId,
      });
      return sendSuccess(res, created, 'Breeding record created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Veterinary & Medicines
// ============================================================================
dairyRouter.get(
  '/veterinary',
  authenticate,
  requirePermission(MODULES.VETERINARY, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const scope = buildTenantScopeFilter(req.auth!, { farmField: 'farmId' });
      const filter: Record<string, unknown> = { ...scope };
      if (req.query.status) filter.status = req.query.status;
      if (req.query.farmId) filter.farmId = req.query.farmId;
      if (req.query.animalId) filter.animalId = req.query.animalId;

      const [records, total] = await Promise.all([
        VeterinaryRecordModel.find(filter)
          .populate('animalId', 'animalCode name earTag')
          .populate('medicineId', 'name code')
          .sort({ visitDate: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        VeterinaryRecordModel.countDocuments(filter),
      ]);

      const mapped = records.map((r) => ({
        ...r,
        animalCode:
          typeof r.animalId === 'object' && r.animalId && 'animalCode' in r.animalId
            ? (r.animalId as { animalCode: string }).animalCode
            : undefined,
        animalName:
          typeof r.animalId === 'object' && r.animalId && 'name' in r.animalId
            ? (r.animalId as { name: string }).name
            : undefined,
        medicineName:
          typeof r.medicineId === 'object' && r.medicineId && 'name' in r.medicineId
            ? (r.medicineId as { name: string }).name
            : undefined,
      }));

      return sendSuccess(
        res,
        mapped,
        'Veterinary records fetched',
        200,
        buildPaginationMeta(page, limit, total),
      );
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/veterinary',
  authenticate,
  requirePermission(MODULES.VETERINARY, PERMISSION_ACTIONS.CREATE),
  validateBody(veterinaryRecordSchema),
  async (req, res, next) => {
    try {
      const created = await VeterinaryRecordModel.create({
        ...req.body,
        veterinaryOfficerId: req.auth!.userId,
      });

      // Sync animal health status when case indicates treatment/isolation/recovery
      const healthMap: Record<string, string> = {
        ISOLATION: 'ISOLATION',
        UNDER_TREATMENT: 'UNDER_TREATMENT',
        TREATMENT_STARTED: 'UNDER_TREATMENT',
        IN_REVIEW: 'ATTENTION_REQUIRED',
        RECOVERED: 'HEALTHY',
        CLOSED: 'HEALTHY',
      };
      if (healthMap[created.status]) {
        await AnimalModel.updateOne(
          { _id: created.animalId },
          { $set: { healthStatus: healthMap[created.status] } },
        );
      }

      await recordAuditLog({
        req,
        action: 'CREATE_VET_RECORD',
        module: MODULES.VETERINARY,
        entityType: 'VeterinaryRecord',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Veterinary record logged', 201);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.get(
  '/medicines',
  authenticate,
  requirePermission(MODULES.MEDICINES, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const meds = await MedicineModel.find({ isActive: true }).sort({ name: 1 }).lean();
      return sendSuccess(res, meds);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/medicines',
  authenticate,
  requirePermission(MODULES.MEDICINES, PERMISSION_ACTIONS.CREATE),
  async (req, res, next) => {
    try {
      const created = await MedicineModel.create(req.body);
      return sendSuccess(res, created, 'Medicine added', 201);
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Milk Collection & Milk Quality
// ============================================================================
dairyRouter.get(
  '/milk-collections',
  authenticate,
  requirePermission(MODULES.MILK_COLLECTION, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const scope = buildTenantScopeFilter(req.auth!, { farmField: 'farmId' });
      const filter: Record<string, unknown> = { ...scope };
      if (req.query.shift) filter.shift = req.query.shift;
      if (req.query.farmId) filter.farmId = req.query.farmId;

      const [records, total] = await Promise.all([
        MilkCollectionModel.find(filter)
          .populate('farmId', 'name code')
          .populate('collectorId', 'name')
          .sort({ collectionDate: -1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        MilkCollectionModel.countDocuments(filter),
      ]);

      const mapped = records.map((r) => ({
        ...r,
        farmName:
          typeof r.farmId === 'object' && r.farmId && 'name' in r.farmId
            ? (r.farmId as { name: string }).name
            : r.collectionCenterName,
        collectorName:
          typeof r.collectorId === 'object' && r.collectorId && 'name' in r.collectorId
            ? (r.collectorId as { name: string }).name
            : undefined,
      }));

      return sendSuccess(
        res,
        mapped,
        'Milk collections fetched',
        200,
        buildPaginationMeta(page, limit, total),
      );
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/milk-collections',
  authenticate,
  requirePermission(MODULES.MILK_COLLECTION, PERMISSION_ACTIONS.CREATE),
  validateBody(milkCollectionSchema),
  async (req, res, next) => {
    try {
      // Idempotency protection for offline mobile queue sync
      if (req.body.clientRequestId) {
        const existing = await MilkCollectionModel.findOne({
          clientRequestId: req.body.clientRequestId,
        }).lean();
        if (existing) {
          return sendSuccess(res, existing, 'Milk collection already synced (idempotent replay)');
        }
      }

      const created = await MilkCollectionModel.create({
        ...req.body,
        collectorId: req.auth!.userId,
        status: 'RECORDED',
      });
      await recordAuditLog({
        req,
        action: 'CREATE_MILK_COLLECTION',
        module: MODULES.MILK_COLLECTION,
        entityType: 'MilkCollection',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Milk collection recorded', 201);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.get(
  '/milk-quality',
  authenticate,
  requirePermission(MODULES.MILK_QUALITY, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const scope = buildTenantScopeFilter(req.auth!, { farmField: 'farmId' });
      const [records, total] = await Promise.all([
        MilkQualityRecordModel.find(scope)
          .populate('animalId', 'animalCode name')
          .sort({ testedAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        MilkQualityRecordModel.countDocuments(scope),
      ]);

      const mapped = records.map((r) => ({
        ...r,
        animalCode:
          typeof r.animalId === 'object' && r.animalId && 'animalCode' in r.animalId
            ? (r.animalId as { animalCode: string }).animalCode
            : undefined,
      }));
      return sendSuccess(
        res,
        mapped,
        'Milk quality records fetched',
        200,
        buildPaginationMeta(page, limit, total),
      );
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/milk-quality',
  authenticate,
  requirePermission(MODULES.MILK_QUALITY, PERMISSION_ACTIONS.CREATE),
  validateBody(milkQualitySchema),
  async (req, res, next) => {
    try {
      const created = await MilkQualityRecordModel.create({
        ...req.body,
        testedBy: req.auth!.name,
        testedById: req.auth!.userId,
        testedAt: new Date(),
      });
      return sendSuccess(res, created, 'Milk quality test recorded', 201);
    } catch (err) {
      return next(err);
    }
  },
);
