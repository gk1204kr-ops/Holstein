import { Router } from 'express';
import { MODULES, PERMISSION_ACTIONS } from '@holstein/constants';
import {
  applyCouponSchema,
  categorySchema,
  productSchema,
  promotionSchema,
  stockAdjustmentSchema,
} from '@holstein/shared-validation';
import { slugify } from '@holstein/shared-utils';
import {
  CategoryModel,
  ProductBatchModel,
  ProductModel,
  PromotionModel,
  StockMovementModel,
} from '../../models';
import { authenticate, optionalAuthenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog, sanitizeAuditSnapshot } from '../../middleware/audit';
import { AppError } from '../../utils/AppError';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination';
import { sendSuccess } from '../../utils/apiResponse';
import { withTransaction } from '../../utils/transactions';
import { computeCartBreakdown, evaluateCouponForCart } from '../commerce/commerce.service';
import { generateNextSequenceCode } from '../crm/crm.service';

export const catalogRouter: Router = Router();

// ============================================================================
// Categories
// ============================================================================
catalogRouter.get('/categories', async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const filter: Record<string, unknown> = { isDeleted: false };
    if (!includeInactive) filter.isActive = true;
    const categories = await CategoryModel.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
    return sendSuccess(res, categories);
  } catch (err) {
    return next(err);
  }
});

catalogRouter.post(
  '/categories',
  authenticate,
  requirePermission(MODULES.CATEGORIES, PERMISSION_ACTIONS.CREATE),
  validateBody(categorySchema),
  async (req, res, next) => {
    try {
      const slug = req.body.slug || slugify(req.body.name);
      const code = req.body.code?.trim()
        ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        : await generateNextSequenceCode('C', CategoryModel, 'code');
      const created = await CategoryModel.create({ ...req.body, code, slug });
      await recordAuditLog({
        req,
        action: 'CREATE_CATEGORY',
        module: MODULES.CATEGORIES,
        entityType: 'Category',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Category created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.patch(
  '/categories/:id',
  authenticate,
  requirePermission(MODULES.CATEGORIES, PERMISSION_ACTIONS.UPDATE),
  async (req, res, next) => {
    try {
      const existing = await CategoryModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('Category not found', 404, 'NOT_FOUND'));

      const payload = { ...req.body };
      if (payload.name && !payload.slug) {
        payload.slug = slugify(payload.name);
      }
      const updated = await CategoryModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        payload,
        { new: true },
      );
      if (!updated) return next(new AppError('Category not found', 404, 'NOT_FOUND'));
      const prevFields: Record<string, unknown> = {};
      for (const k of Object.keys(payload)) {
        prevFields[k] = (existing as Record<string, unknown>)[k];
      }
      await recordAuditLog({
        req,
        action: 'UPDATE_CATEGORY',
        module: MODULES.CATEGORIES,
        entityType: 'Category',
        entityId: String(updated._id),
        entityLabel: updated.name,
        summary: `Updated category ${updated.name}`,
        previousState: prevFields,
        nextState: payload,
      });
      return sendSuccess(res, updated, 'Category updated');
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.delete(
  '/categories/:id',
  authenticate,
  requirePermission(MODULES.CATEGORIES, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const existing = await CategoryModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('Category not found', 404, 'NOT_FOUND'));
      const deleted = await CategoryModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        { isDeleted: true, isActive: false },
        { new: true },
      );
      if (!deleted) return next(new AppError('Category not found', 404, 'NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'DELETE_CATEGORY',
        module: MODULES.CATEGORIES,
        entityType: 'Category',
        entityId: String(deleted._id),
        entityLabel: existing.name,
        summary: `Deleted category ${existing.name}`,
        reversible: true,
        previousState: sanitizeAuditSnapshot(existing),
      });
      return sendSuccess(res, null, 'Category deleted');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Products
// ============================================================================
catalogRouter.get('/products', optionalAuthenticate, async (req, res, next) => {
  try {
    const { page, limit, skip, sort } = parsePagination(req.query as Record<string, unknown>);
    const filter: Record<string, unknown> = { isDeleted: false };

    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (req.query.status === 'ACTIVE') filter.isActive = true;
    if (req.query.status === 'INACTIVE') filter.isActive = false;
    if (req.query.status === 'LOW_STOCK') {
      filter.$expr = { $lte: ['$stockQuantity', '$reorderLevel'] };
    }
    if (req.query.categoryId) {
      filter.categoryId = req.query.categoryId;
    }
    if (req.query.featured === 'true') {
      filter.isFeatured = true;
    }
    if (req.query.animalType) {
      filter.animalTypes = { $in: [String(req.query.animalType)] };
    }
    if (req.query.startDate || req.query.endDate) {
      const dateFilter: Record<string, Date> = {};
      if (req.query.startDate) dateFilter.$gte = new Date(String(req.query.startDate));
      if (req.query.endDate) {
        const end = new Date(String(req.query.endDate));
        end.setHours(23, 59, 59, 999);
        dateFilter.$lte = end;
      }
      filter.createdAt = dateFilter;
    }
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim(), 'i');
      filter.$or = [{ name: rx }, { sku: rx }, { shortDescription: rx }, { description: rx }];
    }

    const [items, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name slug')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    const mapped = items.map((p) => ({
      ...p,
      categoryName:
        typeof p.categoryId === 'object' && p.categoryId !== null && 'name' in p.categoryId
          ? (p.categoryId as { name: string }).name
          : undefined,
      categoryId:
        typeof p.categoryId === 'object' && p.categoryId !== null && '_id' in p.categoryId
          ? String((p.categoryId as { _id: unknown })._id)
          : String(p.categoryId),
    }));

    return sendSuccess(res, mapped, 'Products fetched', 200, buildPaginationMeta(page, limit, total));
  } catch (err) {
    return next(err);
  }
});

catalogRouter.get('/products/:idOrSlug', async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);
    const product = await ProductModel.findOne({
      ...(isObjectId ? { _id: idOrSlug } : { slug: idOrSlug }),
      isDeleted: false,
    })
      .populate('categoryId', 'name slug')
      .lean();

    if (!product) {
      return next(new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND'));
    }
    return sendSuccess(res, {
      ...product,
      categoryName:
        typeof product.categoryId === 'object' && product.categoryId !== null && 'name' in product.categoryId
          ? (product.categoryId as { name: string }).name
          : undefined,
      categoryId:
        typeof product.categoryId === 'object' && product.categoryId !== null && '_id' in product.categoryId
          ? String((product.categoryId as { _id: unknown })._id)
          : String(product.categoryId),
    });
  } catch (err) {
    return next(err);
  }
});

catalogRouter.post(
  '/products',
  authenticate,
  requirePermission(MODULES.PRODUCTS, PERMISSION_ACTIONS.CREATE),
  validateBody(productSchema),
  async (req, res, next) => {
    try {
      const cleanSku = req.body.sku?.trim()
        ? req.body.sku.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        : await generateNextSequenceCode('P', ProductModel, 'sku');
      const slug = req.body.slug || slugify(`${req.body.name}-${cleanSku}`);
      const product = await withTransaction(async (session) => {
        const [created] = await ProductModel.create([{ ...req.body, sku: cleanSku, slug }], {
          session: session || undefined,
        });
        if (created.stockQuantity > 0) {
          await StockMovementModel.create(
            [
              {
                productId: created._id,
                movementType: 'OPENING',
                quantityDelta: created.stockQuantity,
                previousStock: 0,
                newStock: created.stockQuantity,
                referenceType: 'Product',
                referenceId: String(created._id),
                note: 'Initial product opening stock',
                createdBy: req.auth!.userId,
              },
            ],
            { session: session || undefined },
          );
        }
        return created;
      });
      await recordAuditLog({
        req,
        action: 'CREATE_PRODUCT',
        module: MODULES.PRODUCTS,
        entityType: 'Product',
        entityId: String(product._id),
      });
      return sendSuccess(res, product, 'Product created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.patch(
  '/products/:id',
  authenticate,
  requirePermission(MODULES.PRODUCTS, PERMISSION_ACTIONS.UPDATE),
  validateBody(productSchema.partial()),
  async (req, res, next) => {
    try {
      const existing = await ProductModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND'));

      const updated = await ProductModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        req.body,
        { new: true },
      ).populate('categoryId', 'name slug');
      if (!updated) return next(new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND'));

      const prevFields: Record<string, unknown> = {};
      for (const k of Object.keys(req.body || {})) {
        prevFields[k] = (existing as Record<string, unknown>)[k];
      }
      await recordAuditLog({
        req,
        action: 'UPDATE_PRODUCT',
        module: MODULES.PRODUCTS,
        entityType: 'Product',
        entityId: String(updated._id),
        entityLabel: `${updated.name} (${updated.sku})`,
        summary: `Updated product ${updated.name}`,
        previousState: prevFields,
        nextState: req.body,
      });
      return sendSuccess(res, updated, 'Product updated');
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.delete(
  '/products/:id',
  authenticate,
  requirePermission(MODULES.PRODUCTS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const existing = await ProductModel.findOne({ _id: req.params.id, isDeleted: false }).lean();
      if (!existing) return next(new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND'));
      const deleted = await ProductModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: false },
        { isDeleted: true, isActive: false },
        { new: true },
      );
      if (!deleted) return next(new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'SOFT_DELETE_PRODUCT',
        module: MODULES.PRODUCTS,
        entityType: 'Product',
        entityId: String(deleted._id),
        entityLabel: `${existing.name} (${existing.sku})`,
        summary: `Deleted product ${existing.name} (${existing.sku})`,
        reversible: true,
        previousState: sanitizeAuditSnapshot(existing),
      });
      return sendSuccess(res, null, 'Product archived');
    } catch (err) {
      return next(err);
    }
  },
);

// ============================================================================
// Inventory & Stock Movements
// ============================================================================
catalogRouter.get(
  '/inventory/movements',
  authenticate,
  requirePermission(MODULES.STOCK_MOVEMENTS, PERMISSION_ACTIONS.VIEW),
  async (req, res, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = {};
      if (req.query.productId) filter.productId = req.query.productId;
      if (req.query.movementType) filter.movementType = req.query.movementType;
      if (req.query.startDate || req.query.endDate) {
        const dateFilter: Record<string, Date> = {};
        if (req.query.startDate) dateFilter.$gte = new Date(String(req.query.startDate));
        if (req.query.endDate) {
          const end = new Date(String(req.query.endDate));
          end.setHours(23, 59, 59, 999);
          dateFilter.$lte = end;
        }
        filter.createdAt = dateFilter;
      }
      const [items, total] = await Promise.all([
        StockMovementModel.find(filter)
          .populate('productId', 'name sku')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        StockMovementModel.countDocuments(filter),
      ]);
      const mapped = items.map((m) => ({
        ...m,
        productName:
          typeof m.productId === 'object' && m.productId && 'name' in m.productId
            ? (m.productId as { name: string }).name
            : undefined,
        sku:
          typeof m.productId === 'object' && m.productId && 'sku' in m.productId
            ? (m.productId as { sku: string }).sku
            : undefined,
      }));
      return sendSuccess(res, mapped, 'Stock movements fetched', 200, buildPaginationMeta(page, limit, total));
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.post(
  '/inventory/adjust',
  authenticate,
  requirePermission(MODULES.INVENTORY, PERMISSION_ACTIONS.UPDATE),
  validateBody(stockAdjustmentSchema),
  async (req, res, next) => {
    try {
      const { productId, movementType, quantityDelta, note, idempotencyKey } = req.body;
      if (idempotencyKey) {
        const existing = await StockMovementModel.findOne({ idempotencyKey });
        if (existing) {
          const prod = await ProductModel.findById(productId);
          return sendSuccess(res, prod, 'Stock adjustment already processed (idempotent replay)');
        }
      }

      const { product: updatedProduct, previousStock, newStock } = await withTransaction(async (session) => {
        const product = await ProductModel.findOne({ _id: productId, isDeleted: false }).session(
          session || null,
        );
        if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

        const computedStock = product.stockQuantity + quantityDelta;
        if (computedStock < 0) {
          throw new AppError('Insufficient stock for this adjustment', 400, 'INSUFFICIENT_STOCK');
        }

        const prevStock = product.stockQuantity;
        product.stockQuantity = computedStock;
        await product.save({ session: session || undefined });

        await StockMovementModel.create(
          [
            {
              productId: product._id,
              movementType,
              quantityDelta,
              previousStock: prevStock,
              newStock: computedStock,
              referenceType: 'ManualAdjustment',
              note,
              idempotencyKey,
              createdBy: req.auth!.userId,
            },
          ],
          { session: session || undefined },
        );

        return { product, previousStock: prevStock, newStock: computedStock };
      });

      await recordAuditLog({
        req,
        action: 'ADJUST_STOCK',
        module: MODULES.INVENTORY,
        entityType: 'Product',
        entityId: String(productId),
        entityLabel: `${updatedProduct.name} (${updatedProduct.sku})`,
        summary: `Stock adjusted by ${quantityDelta >= 0 ? `+${quantityDelta}` : quantityDelta} (${previousStock} -> ${newStock})`,
        reversible: true,
        previousState: { stockQuantity: previousStock },
        nextState: { stockQuantity: newStock },
        metadata: { movementType, quantityDelta, previousStock, newStock },
      });

      return sendSuccess(res, updatedProduct, 'Stock adjusted');
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.get(
  '/inventory/batches',
  authenticate,
  requirePermission(MODULES.INVENTORY, PERMISSION_ACTIONS.VIEW),
  async (_req, res, next) => {
    try {
      const batches = await ProductBatchModel.find()
        .populate('productId', 'name sku')
        .sort({ expiryDate: 1 })
        .lean();
      return sendSuccess(res, batches);
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.get('/promotions', optionalAuthenticate, async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.auth?.userType === 'EMPLOYEE';
    const filter: Record<string, unknown> = { isDeleted: { $ne: true } };
    if (!includeInactive) {
      filter.isActive = true;
    }
    if (req.query.isPopup === 'true') filter.isPopup = true;
    if (req.query.isPopup === 'false') filter.isPopup = false;
    if (req.query.search) {
      const rx = new RegExp(String(req.query.search).trim(), 'i');
      filter.$or = [{ code: rx }, { title: rx }, { popupTitle: rx }];
    }
    const promos = await PromotionModel.find(filter).sort({ priority: -1, createdAt: -1 }).lean();
    return sendSuccess(res, promos);
  } catch (err) {
    return next(err);
  }
});

catalogRouter.get('/promotions/active-popup', async (_req, res, next) => {
  try {
    const now = new Date();
    const popups = await PromotionModel.find({
      isDeleted: { $ne: true },
      isActive: true,
      isPopup: true,
      popupFrequency: { $ne: 'DISABLED' },
      validFrom: { $lte: now },
      validTo: { $gte: now },
    })
      .sort({ priority: -1, createdAt: -1 })
      .lean();
    return sendSuccess(res, popups);
  } catch (err) {
    return next(err);
  }
});

catalogRouter.post(
  '/promotions/validate',
  authenticate,
  validateBody(applyCouponSchema),
  async (req, res, next) => {
    try {
      const ownerType = req.auth!.userType === 'DEALER' ? 'DEALER' : 'CUSTOMER';
      const breakdown = await computeCartBreakdown(req.auth!.userId, ownerType);
      const result = await evaluateCouponForCart({
        ownerId: req.auth!.userId,
        couponCode: req.body.code,
        items: breakdown.items,
        subtotal: breakdown.subtotal,
      });
      return sendSuccess(
        res,
        {
          valid: result.valid,
          code: result.valid ? result.code : req.body.code,
          message: result.message,
          discountAmount: result.discountAmount,
          promotion: result.valid ? result.promotion : undefined,
        },
        result.message,
      );
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.post(
  '/promotions',
  authenticate,
  requirePermission(MODULES.PROMOTIONS, PERMISSION_ACTIONS.CREATE),
  validateBody(promotionSchema),
  async (req, res, next) => {
    try {
      const existing = await PromotionModel.findOne({
        code: String(req.body.code).toUpperCase(),
        isDeleted: { $ne: true },
      });
      if (existing) {
        return next(new AppError('A promotion with this coupon code already exists', 409, 'CODE_EXISTS'));
      }
      const created = await PromotionModel.create(req.body);
      await recordAuditLog({
        req,
        action: 'CREATE_PROMOTION',
        module: MODULES.PROMOTIONS,
        entityType: 'Promotion',
        entityId: String(created._id),
      });
      return sendSuccess(res, created, 'Promotion created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.patch(
  '/promotions/:id',
  authenticate,
  requirePermission(MODULES.PROMOTIONS, PERMISSION_ACTIONS.UPDATE),
  validateBody(promotionSchema.partial()),
  async (req, res, next) => {
    try {
      const existing = await PromotionModel.findOne({
        _id: req.params.id,
        isDeleted: { $ne: true },
      }).lean();
      if (!existing) return next(new AppError('Promotion not found', 404, 'NOT_FOUND'));

      const updated = await PromotionModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: { $ne: true } },
        req.body,
        { new: true },
      );
      if (!updated) return next(new AppError('Promotion not found', 404, 'NOT_FOUND'));

      const prevFields: Record<string, unknown> = {};
      for (const k of Object.keys(req.body || {})) {
        prevFields[k] = (existing as Record<string, unknown>)[k];
      }
      await recordAuditLog({
        req,
        action: 'UPDATE_PROMOTION',
        module: MODULES.PROMOTIONS,
        entityType: 'Promotion',
        entityId: String(updated._id),
        entityLabel: `${updated.title} (${updated.code})`,
        summary: `Updated promotion ${updated.code}`,
        previousState: prevFields,
        nextState: req.body,
      });
      return sendSuccess(res, updated, 'Promotion updated');
    } catch (err) {
      return next(err);
    }
  },
);

catalogRouter.delete(
  '/promotions/:id',
  authenticate,
  requirePermission(MODULES.PROMOTIONS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const existing = await PromotionModel.findOne({
        _id: req.params.id,
        isDeleted: { $ne: true },
      }).lean();
      if (!existing) return next(new AppError('Promotion not found', 404, 'NOT_FOUND'));
      const deleted = await PromotionModel.findOneAndUpdate(
        { _id: req.params.id, isDeleted: { $ne: true } },
        { isDeleted: true, isActive: false },
        { new: true },
      );
      if (!deleted) return next(new AppError('Promotion not found', 404, 'NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'DELETE_PROMOTION',
        module: MODULES.PROMOTIONS,
        entityType: 'Promotion',
        entityId: String(deleted._id),
        entityLabel: `${existing.title} (${existing.code})`,
        summary: `Deleted promotion ${existing.code}`,
        reversible: true,
        previousState: sanitizeAuditSnapshot(existing),
      });
      return sendSuccess(res, null, 'Promotion deleted');
    } catch (err) {
      return next(err);
    }
  },
);
