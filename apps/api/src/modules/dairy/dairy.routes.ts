import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS, ROLES } from '@holstein/constants';
import {
  animalSchema,
  collectionCenterSchema,
  farmerSchema,
  farmSchema,
  milkCollectionSchema,
  milkQualitySchema,
  veterinaryRecordSchema,
} from '@holstein/shared-validation';
import {
  AnimalModel,
  BreedingRecordModel,
  CollectionCenterModel,
  FarmerModel,
  FarmModel,
  MedicineModel,
  MilkCollectionModel,
  MilkQualityRecordModel,
  OrganizationModel,
  PedigreeRecordModel,
  UserModel,
  VeterinaryRecordModel,
} from '../../models';
import { authenticate } from '../../middleware/auth';
import { buildTenantScopeFilter, requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog } from '../../middleware/audit';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { sendSuccess } from '../../utils/apiResponse';
import { generateNextSequenceCode } from '../crm/crm.service';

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
      if (Array.isArray(req.body.assignedUserIds) && req.body.assignedUserIds.length > 0) {
        await UserModel.updateMany(
          { _id: { $in: req.body.assignedUserIds } },
          { $addToSet: { assignedFarmIds: created._id } },
        );
      }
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

dairyRouter.get(
  '/farms/:id',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const scope = buildTenantScopeFilter(req.auth!, {
        branchField: 'branchId',
        regionField: 'regionId',
        farmField: '_id',
      });
      const farm = await FarmModel.findOne({ _id: req.params.id, isDeleted: false, ...scope })
        .populate('farmerId', 'farmerCode name phone email city district state')
        .populate('assignedUserIds', 'name email phone roleCode')
        .lean();
      if (!farm) return next(new AppError('Dairy farm not found', 404, 'FARM_NOT_FOUND'));

      const canViewAnimals =
        req.auth!.roleCode === ROLES.SUPER_ADMIN ||
        Boolean(req.auth!.permissions[MODULES.ANIMALS]?.some((a) => a === 'VIEW' || a === 'MANAGE'));

      const animals = canViewAnimals
        ? await AnimalModel.find({ farmId: farm._id, isDeleted: false }).sort({ createdAt: -1 }).lean()
        : [];
      const totalAnimals = await AnimalModel.countDocuments({ farmId: farm._id, isDeleted: false });

      const assignedUsers = Array.isArray(farm.assignedUserIds)
        ? (farm.assignedUserIds as unknown as Array<{ _id: unknown; name: string; email: string; roleCode: string }>).map(
            (u) => ({
              _id: String(u._id),
              name: u.name,
              email: u.email,
              roleCode: u.roleCode,
            }),
          )
        : [];

      return sendSuccess(res, {
        ...farm,
        totalAnimals,
        assignedUsers,
        assignedUserIds: assignedUsers.map((u) => u._id),
        animals,
        animalsRestricted: !canViewAnimals,
      });
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.patch(
  '/farms/:id',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await FarmModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Farm not found', 404, 'FARM_NOT_FOUND'));
      if (Array.isArray(req.body.assignedUserIds)) {
        await UserModel.updateMany(
          { assignedFarmIds: updated._id, _id: { $nin: req.body.assignedUserIds } },
          { $pull: { assignedFarmIds: updated._id } },
        );
        if (req.body.assignedUserIds.length > 0) {
          await UserModel.updateMany(
            { _id: { $in: req.body.assignedUserIds } },
            { $addToSet: { assignedFarmIds: updated._id } },
          );
        }
      }
      await recordAuditLog({
        req,
        action: 'UPDATE_FARM',
        module: MODULES.FARMS,
        entityType: 'Farm',
        entityId: String(updated._id),
      });
      return sendSuccess(res, updated, 'Farm updated');
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/farms/:id/assign-users',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const userIds: string[] = Array.isArray(req.body.userIds) ? req.body.userIds.map(String) : [];
      const farm = await FarmModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        { $set: { assignedUserIds: userIds } },
        { new: true },
      ).populate('assignedUserIds', 'name email roleCode');
      if (!farm) return next(new AppError('Farm not found', 404, 'FARM_NOT_FOUND'));

      await UserModel.updateMany(
        { assignedFarmIds: farm._id, _id: { $nin: userIds } },
        { $pull: { assignedFarmIds: farm._id } },
      );
      if (userIds.length > 0) {
        await UserModel.updateMany(
          { _id: { $in: userIds } },
          { $addToSet: { assignedFarmIds: farm._id } },
        );
      }
      return sendSuccess(res, farm, 'Farm user assignments updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Farmers (Backed by FarmerModel + Farm Owner synchronization)
// ============================================================================
async function ensureInitialFarmersSynced(orgId?: string) {
  const existingCount = await FarmerModel.countDocuments({ isDeleted: false });
  if (existingCount > 0) return;
  const org = orgId ? { _id: orgId } : await OrganizationModel.findOne({ isDeleted: false }).lean();
  if (!org) return;
  const farms = await FarmModel.find({ isDeleted: false }).lean();
  for (const farm of farms) {
    const existing = await FarmerModel.findOne({ phone: farm.phone, isDeleted: false }).lean();
    if (existing) {
      await FarmModel.updateOne({ _id: farm._id }, { $set: { farmerId: existing._id } });
      continue;
    }
    const farmerCode = await generateNextSequenceCode('FR', FarmerModel, 'farmerCode');
    const created = await FarmerModel.create({
      organizationId: org._id,
      farmerCode,
      name: farm.ownerName,
      phone: farm.phone,
      village: farm.village,
      city: farm.district,
      district: farm.district,
      state: farm.state,
      status: farm.isActive ? 'ACTIVE' : 'INACTIVE',
      assignedUserIds: farm.assignedUserIds || [],
    });
    await FarmModel.updateOne({ _id: farm._id }, { $set: { farmerId: created._id } });
  }
}

dairyRouter.get(
  '/farmers',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      await ensureInitialFarmersSynced(req.auth!.organizationId);
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = { isDeleted: false };
      if (req.query.status) filter.status = String(req.query.status);
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        const matchingFarms = await FarmModel.find({ isDeleted: false, name: rx }).select('farmerId ownerName phone').lean();
        const linkedIds = matchingFarms.map((f) => f.farmerId).filter(Boolean);
        const phones = matchingFarms.map((f) => f.phone).filter(Boolean);
        filter.$or = [
          { name: rx },
          { phone: rx },
          { city: rx },
          { district: rx },
          { village: rx },
          { farmerCode: rx },
          ...(linkedIds.length > 0 ? [{ _id: { $in: linkedIds } }] : []),
          ...(phones.length > 0 ? [{ phone: { $in: phones } }] : []),
        ];
      }

      const [farmers, total] = await Promise.all([
        FarmerModel.find(filter)
          .populate('assignedUserIds', 'name roleCode')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        FarmerModel.countDocuments(filter),
      ]);

      const farmerIds = farmers.map((f) => f._id);
      const farms = await FarmModel.find({
        isDeleted: false,
        $or: [{ farmerId: { $in: farmerIds } }, { phone: { $in: farmers.map((f) => f.phone) } }],
      }).lean();

      const farmIds = farms.map((f) => f._id);
      const animalAgg = await AnimalModel.aggregate([
        { $match: { farmId: { $in: farmIds }, isDeleted: false } },
        { $group: { _id: '$farmId', count: { $sum: 1 } } },
      ]);
      const animalCountByFarm = new Map(animalAgg.map((a) => [String(a._id), a.count as number]));

      const enriched = farmers.map((farmer) => {
        const linkedFarms = farms.filter(
          (f) => String(f.farmerId) === String(farmer._id) || f.phone === farmer.phone,
        );
        const totalAnimals = linkedFarms.reduce(
          (sum, f) => sum + (animalCountByFarm.get(String(f._id)) || 0),
          0,
        );
        const assignedUsers = Array.isArray(farmer.assignedUserIds)
          ? (farmer.assignedUserIds as unknown as Array<{ _id: unknown; name: string; roleCode: string }>).map(
              (u) => ({ _id: String(u._id), name: u.name, roleCode: u.roleCode }),
            )
          : [];
        return {
          ...farmer,
          assignedUsers,
          assignedUserIds: assignedUsers.map((u) => u._id),
          totalFarms: linkedFarms.length,
          totalAnimals,
        };
      });

      return sendSuccess(res, enriched, 'Farmers fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.get(
  '/farmers/:id',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const farmer = await FarmerModel.findOne({ _id: req.params.id, isDeleted: false })
        .populate('assignedUserIds', 'name email roleCode')
        .lean();
      if (!farmer) return next(new AppError('Farmer not found', 404, 'FARMER_NOT_FOUND'));

      const farms = await FarmModel.find({
        isDeleted: false,
        $or: [{ farmerId: farmer._id }, { phone: farmer.phone }],
      }).lean();

      const canViewAnimals =
        req.auth!.roleCode === ROLES.SUPER_ADMIN ||
        Boolean(req.auth!.permissions[MODULES.ANIMALS]?.some((a) => a === 'VIEW' || a === 'MANAGE'));

      const farmIds = farms.map((f) => f._id);
      const animals =
        canViewAnimals && farmIds.length > 0
          ? await AnimalModel.find({ farmId: { $in: farmIds }, isDeleted: false }).lean()
          : [];

      return sendSuccess(res, {
        farmer: {
          ...farmer,
          assignedUsers: Array.isArray(farmer.assignedUserIds)
            ? (farmer.assignedUserIds as unknown as Array<{ _id: unknown; name: string; roleCode: string }>).map(
                (u) => ({ _id: String(u._id), name: u.name, roleCode: u.roleCode }),
              )
            : [],
        },
        farms,
        animals,
        animalsRestricted: !canViewAnimals,
      });
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/farmers',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.CREATE),
  validateBody(farmerSchema),
  async (req, res, next) => {
    try {
      let organizationId = req.auth!.organizationId;
      if (!organizationId) {
        const defaultOrg = await OrganizationModel.findOne({ isDeleted: false }).lean();
        organizationId = defaultOrg ? String(defaultOrg._id) : undefined;
      }
      if (!organizationId) {
        return next(new AppError('Organization is required', 400, 'ORG_REQUIRED'));
      }
      const existing = await FarmerModel.findOne({ phone: req.body.phone, isDeleted: false }).lean();
      if (existing) {
        return next(new AppError('A farmer with this mobile number already exists', 409, 'DUPLICATE_FARMER'));
      }
      const farmerCode = req.body.farmerCode?.trim()
        ? req.body.farmerCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        : await generateNextSequenceCode('FR', FarmerModel, 'farmerCode');
      const created = await FarmerModel.create({
        ...req.body,
        farmerCode,
        email: req.body.email || undefined,
        organizationId,
      });
      await recordAuditLog({
        req,
        action: 'CREATE_FARMER',
        module: MODULES.FARMS,
        entityType: 'Farmer',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Farmer added', 201);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.patch(
  '/farmers/:id',
  authenticate,
  requirePermission(MODULES.FARMS, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await FarmerModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Farmer not found', 404, 'FARMER_NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'UPDATE_FARMER',
        module: MODULES.FARMS,
        entityType: 'Farmer',
        entityId: String(updated._id),
      });
      return sendSuccess(res, updated, 'Farmer updated');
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

dairyRouter.patch(
  '/veterinary/:id',
  authenticate,
  requirePermission(MODULES.VETERINARY, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await VeterinaryRecordModel.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Veterinary record not found', 404, 'VET_NOT_FOUND'));
      const healthMap: Record<string, string> = {
        ISOLATION: 'ISOLATION',
        UNDER_TREATMENT: 'UNDER_TREATMENT',
        TREATMENT_STARTED: 'UNDER_TREATMENT',
        IN_REVIEW: 'ATTENTION_REQUIRED',
        RECOVERED: 'HEALTHY',
        CLOSED: 'HEALTHY',
      };
      if (healthMap[updated.status]) {
        await AnimalModel.updateOne(
          { _id: updated.animalId },
          { $set: { healthStatus: healthMap[updated.status] } },
        );
      }
      return sendSuccess(res, updated, 'Veterinary record updated');
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.patch(
  '/milk-collections/:id',
  authenticate,
  requirePermission(MODULES.MILK_COLLECTION, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await MilkCollectionModel.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Milk collection not found', 404, 'MILK_NOT_FOUND'));
      return sendSuccess(res, updated, 'Milk collection updated');
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.patch(
  '/milk-quality/:id',
  authenticate,
  requirePermission(MODULES.MILK_QUALITY, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await MilkQualityRecordModel.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Milk quality record not found', 404, 'QUALITY_NOT_FOUND'));
      return sendSuccess(res, updated, 'Milk quality test updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Collection Centers
// ============================================================================
async function ensureCollectionCentersBootstrapped(orgId?: string) {
  const count = await CollectionCenterModel.countDocuments({ isDeleted: false });
  if (count > 0) return;
  const org = orgId ? { _id: orgId } : await OrganizationModel.findOne({ isDeleted: false }).lean();
  if (!org) return;
  const existingNames = await MilkCollectionModel.distinct('collectionCenterName', {
    collectionCenterName: { $exists: true, $ne: '' },
  });
  let seq = 101;
  for (const name of existingNames) {
    if (!name) continue;
    await CollectionCenterModel.create({
      organizationId: org._id,
      code: `CC-${seq++}`,
      name: String(name),
      city: 'Chandigarh',
      state: 'Punjab',
      capacityLitres: 2000,
    });
  }
}

dairyRouter.get(
  '/collection-centers',
  authenticate,
  requirePermission(MODULES.MILK_COLLECTION, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      await ensureCollectionCentersBootstrapped(req.auth!.organizationId);
      const filter: Record<string, unknown> = { isDeleted: false };
      if (req.query.search) {
        const rx = new RegExp(String(req.query.search).trim(), 'i');
        filter.$or = [{ name: rx }, { code: rx }, { city: rx }, { village: rx }];
      }
      const centers = await CollectionCenterModel.find(filter)
        .populate('inchargeUserId', 'name email')
        .sort({ createdAt: -1 })
        .lean();
      const mapped = centers.map((c) => {
        const inc = c.inchargeUserId as unknown as { _id?: unknown; name?: string } | null;
        return {
          ...c,
          inchargeUserId: inc && '_id' in inc ? String(inc._id) : c.inchargeUserId,
          inchargeUserName: inc?.name,
        };
      });
      return sendSuccess(res, mapped);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.post(
  '/collection-centers',
  authenticate,
  requirePermission(MODULES.MILK_COLLECTION, PERMISSION_ACTIONS.CREATE),
  validateBody(collectionCenterSchema),
  async (req, res, next) => {
    try {
      let organizationId = req.auth!.organizationId;
      if (!organizationId) {
        const defaultOrg = await OrganizationModel.findOne({ isDeleted: false }).lean();
        organizationId = defaultOrg ? String(defaultOrg._id) : undefined;
      }
      if (!organizationId) {
        return next(new AppError('Organization is required', 400, 'ORG_REQUIRED'));
      }
      const count = await CollectionCenterModel.countDocuments();
      const created = await CollectionCenterModel.create({
        ...req.body,
        code: req.body.code || `CC-${count + 101}`,
        organizationId,
      });
      return sendSuccess(res, created, 'Collection center created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

dairyRouter.patch(
  '/collection-centers/:id',
  authenticate,
  requirePermission(MODULES.MILK_COLLECTION, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const updated = await CollectionCenterModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Collection center not found', 404, 'CENTER_NOT_FOUND'));
      return sendSuccess(res, updated, 'Collection center updated');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Dairy, Farm & Veterinary Operational Reports
// ============================================================================
dairyRouter.get(
  '/dairy/reports',
  authenticate,
  requirePermission(MODULES.REPORTS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const farmId = req.query.farmId ? String(req.query.farmId) : undefined;
      const status = req.query.status ? String(req.query.status) : undefined;
      const dateFilter: Record<string, Date> = {};
      if (req.query.startDate) dateFilter.$gte = new Date(String(req.query.startDate));
      if (req.query.endDate) {
        const end = new Date(String(req.query.endDate));
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }

      const farmScope = buildTenantScopeFilter(req.auth!, { farmField: '_id' });
      const childScope = buildTenantScopeFilter(req.auth!, { farmField: 'farmId' });

      const animalFilter: Record<string, unknown> = { isDeleted: false, ...childScope };
      if (farmId) animalFilter.farmId = farmId;
      if (status) animalFilter.healthStatus = status;

      const vetFilter: Record<string, unknown> = { ...childScope };
      if (farmId) vetFilter.farmId = farmId;
      if (status) vetFilter.status = status;
      if (dateFilter.$gte || dateFilter.$lte) vetFilter.visitDate = dateFilter;

      const milkFilter: Record<string, unknown> = { ...childScope };
      if (farmId) milkFilter.farmId = farmId;
      if (dateFilter.$gte || dateFilter.$lte) milkFilter.collectionDate = dateFilter;

      const [farms, farmers, animals, breedingRecords, pedigreeRecords, vetRecords, milkCollections] =
        await Promise.all([
          FarmModel.find({ isDeleted: false, ...farmScope }).sort({ createdAt: -1 }).lean(),
          FarmerModel.find({ isDeleted: false }).sort({ createdAt: -1 }).lean(),
          AnimalModel.find(animalFilter).populate('farmId', 'name code').sort({ createdAt: -1 }).lean(),
          BreedingRecordModel.find(childScope)
            .populate('animalId', 'animalCode name')
            .populate('farmId', 'name')
            .sort({ breedingDate: -1 })
            .lean(),
          PedigreeRecordModel.find().populate('animalId', 'animalCode name breed').lean(),
          VeterinaryRecordModel.find(vetFilter)
            .populate('animalId', 'animalCode name')
            .populate('farmId', 'name')
            .sort({ visitDate: -1 })
            .lean(),
          MilkCollectionModel.find(milkFilter)
            .populate('farmId', 'name')
            .sort({ collectionDate: -1 })
            .limit(100)
            .lean(),
        ]);

      const totalMilkLitres = milkCollections.reduce((sum, m) => sum + (m.quantityLitres || 0), 0);

      return sendSuccess(res, {
        summary: {
          totalFarms: farms.length,
          activeFarms: farms.filter((f) => f.isActive).length,
          totalFarmers: farmers.length,
          activeFarmers: farmers.filter((f) => f.status === 'ACTIVE').length,
          totalAnimals: animals.length,
          healthyAnimals: animals.filter((a) => a.healthStatus === 'HEALTHY').length,
          totalVetVisits: vetRecords.length,
          pendingVetVisits: vetRecords.filter((v) => !['RECOVERED', 'CLOSED'].includes(v.status)).length,
          breedingEventsCount: breedingRecords.length,
          totalMilkLitres,
        },
        farms,
        farmers,
        animals,
        breedingRecords,
        pedigreeRecords,
        vetRecords,
        milkCollections,
      });
    } catch (err) {
      return next(err);
    }
  },
);
