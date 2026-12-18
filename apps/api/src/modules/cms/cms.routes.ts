import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { MODULES, PERMISSION_ACTIONS } from '@holstein/constants';
import { bannerSchema, cmsSectionUpdateSchema, testimonialSchema } from '@holstein/shared-validation';
import {
  AnimalModel,
  BannerModel,
  CategoryModel,
  DealerModel,
  FarmModel,
  ProductModel,
  TestimonialModel,
  WebsiteContentModel,
} from '../../models';
import { authenticate } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { recordAuditLog } from '../../middleware/audit';
import { getCloudinaryClient } from '../../config/integrations';
import { AppError } from '../../utils/AppError';
import { sendSuccess } from '../../utils/apiResponse';

export const cmsRouter: Router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Public bootstrap for Next.js website & Mobile storefront
cmsRouter.get('/cms/public', async (_req, res, next) => {
  try {
    const [
      sectionsList,
      banners,
      testimonials,
      featuredProducts,
      categories,
      farmsCount,
      animalsCount,
      dealersCount,
      productsCount,
    ] = await Promise.all([
      WebsiteContentModel.find({ isPublished: true }).lean(),
      BannerModel.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
      TestimonialModel.find({
        isActive: true,
        videoUrl: { $not: /Lkdp34kR5_U/i },
        authorRole: { $ne: 'Haryana Dairy Farmers' },
      })
        .sort({ sortOrder: 1, isFeatured: -1, createdAt: -1 })
        .lean(),
      ProductModel.find({ isDeleted: false, isActive: true, isFeatured: true }).limit(8).lean(),
      CategoryModel.find({ isDeleted: false, isActive: true }).sort({ sortOrder: 1 }).lean(),
      FarmModel.countDocuments({ isDeleted: false }),
      AnimalModel.countDocuments({ isDeleted: false }),
      DealerModel.countDocuments({ isDeleted: false, status: 'APPROVED' }),
      ProductModel.countDocuments({ isDeleted: false, isActive: true }),
    ]);

    const sections: Record<string, unknown> = {};
    for (const sec of sectionsList) {
      sections[sec.sectionKey] = sec;
    }

    return sendSuccess(res, {
      sections,
      banners,
      testimonials,
      featuredProducts,
      categories,
      liveStats: { farmsCount, animalsCount, dealersCount, productsCount },
    });
  } catch (err) {
    return next(err);
  }
});

cmsRouter.get('/cms/sections', async (_req, res, next) => {
  try {
    const sections = await WebsiteContentModel.find().sort({ sectionKey: 1 }).lean();
    return sendSuccess(res, sections);
  } catch (err) {
    return next(err);
  }
});

cmsRouter.put(
  '/cms/sections',
  authenticate,
  requirePermission(MODULES.CMS, PERMISSION_ACTIONS.UPDATE),
  validateBody(cmsSectionUpdateSchema),
  async (req, res, next) => {
    try {
      const updated = await WebsiteContentModel.findOneAndUpdate(
        { sectionKey: req.body.sectionKey },
        { ...req.body, updatedBy: req.auth!.userId },
        { upsert: true, new: true },
      );
      await recordAuditLog({
        req,
        action: 'UPDATE_CMS_SECTION',
        module: MODULES.CMS,
        entityType: 'WebsiteContent',
        entityId: req.body.sectionKey,
      });
      return sendSuccess(res, updated, 'CMS section updated');
    } catch (err) {
      return next(err);
    }
  },
);

cmsRouter.get('/banners', async (_req, res, next) => {
  try {
    const banners = await BannerModel.find().sort({ sortOrder: 1 }).lean();
    return sendSuccess(res, banners);
  } catch (err) {
    return next(err);
  }
});

cmsRouter.post(
  '/banners',
  authenticate,
  requirePermission(MODULES.BANNERS, PERMISSION_ACTIONS.CREATE),
  validateBody(bannerSchema),
  async (req, res, next) => {
    try {
      const created = await BannerModel.create(req.body);
      return sendSuccess(res, created, 'Banner created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

cmsRouter.patch(
  '/banners/:id',
  authenticate,
  requirePermission(MODULES.BANNERS, PERMISSION_ACTIONS.UPDATE),
  validateBody(bannerSchema.partial()),
  async (req, res, next) => {
    try {
      const updated = await BannerModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!updated) return next(new AppError('Banner not found', 404, 'NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'UPDATE_BANNER',
        module: MODULES.BANNERS,
        entityType: 'Banner',
        entityId: String(updated._id),
      });
      return sendSuccess(res, updated, 'Banner updated');
    } catch (err) {
      return next(err);
    }
  },
);

cmsRouter.delete(
  '/banners/:id',
  authenticate,
  requirePermission(MODULES.BANNERS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const deleted = await BannerModel.findByIdAndDelete(req.params.id);
      if (!deleted) return next(new AppError('Banner not found', 404, 'NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'DELETE_BANNER',
        module: MODULES.BANNERS,
        entityType: 'Banner',
        entityId: String(deleted._id),
      });
      return sendSuccess(res, null, 'Banner deleted');
    } catch (err) {
      return next(err);
    }
  },
);

cmsRouter.get('/testimonials', async (_req, res, next) => {
  try {
    const items = await TestimonialModel.find({
      videoUrl: { $not: /Lkdp34kR5_U/i },
      authorRole: { $ne: 'Haryana Dairy Farmers' },
    })
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean();
    return sendSuccess(res, items);
  } catch (err) {
    return next(err);
  }
});

cmsRouter.post(
  '/testimonials',
  authenticate,
  requirePermission(MODULES.TESTIMONIALS, PERMISSION_ACTIONS.CREATE),
  validateBody(testimonialSchema),
  async (req, res, next) => {
    try {
      const created = await TestimonialModel.create(req.body);
      return sendSuccess(res, created, 'Testimonial created', 201);
    } catch (err) {
      return next(err);
    }
  },
);

cmsRouter.patch(
  '/testimonials/:id',
  authenticate,
  requirePermission(MODULES.TESTIMONIALS, PERMISSION_ACTIONS.UPDATE),
  validateBody(testimonialSchema.partial()),
  async (req, res, next) => {
    try {
      const updated = await TestimonialModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
      if (!updated) return next(new AppError('Testimonial not found', 404, 'NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'UPDATE_TESTIMONIAL',
        module: MODULES.TESTIMONIALS,
        entityType: 'Testimonial',
        entityId: String(updated._id),
      });
      return sendSuccess(res, updated, 'Testimonial updated');
    } catch (err) {
      return next(err);
    }
  },
);

cmsRouter.delete(
  '/testimonials/:id',
  authenticate,
  requirePermission(MODULES.TESTIMONIALS, PERMISSION_ACTIONS.DELETE),
  async (req, res, next) => {
    try {
      const deleted = await TestimonialModel.findByIdAndDelete(req.params.id);
      if (!deleted) return next(new AppError('Testimonial not found', 404, 'NOT_FOUND'));
      await recordAuditLog({
        req,
        action: 'DELETE_TESTIMONIAL',
        module: MODULES.TESTIMONIALS,
        entityType: 'Testimonial',
        entityId: String(deleted._id),
      });
      return sendSuccess(res, null, 'Testimonial deleted');
    } catch (err) {
      return next(err);
    }
  },
);

// Image Upload Endpoint (Cloudinary when configured, local disk fallback otherwise)
cmsRouter.post('/uploads/image', authenticate, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return next(new AppError('Image file is required', 400, 'FILE_REQUIRED'));
    }
    if (!req.file.mimetype.startsWith('image/')) {
      return next(new AppError('Only image files are allowed', 400, 'INVALID_FILE_TYPE'));
    }

    const cloudinary = getCloudinaryClient();
    const folder = typeof req.body.folder === 'string' ? req.body.folder : 'holstein-enterprise';

    if (cloudinary) {
      const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream({ folder }, (err, resUpload) => {
          if (err || !resUpload) return reject(err || new Error('Upload failed'));
          resolve({ secure_url: resUpload.secure_url, public_id: resUpload.public_id });
        });
        stream.end(req.file!.buffer);
      });
      return sendSuccess(res, { ...result, provider: 'CLOUDINARY' }, 'Image uploaded to Cloudinary', 201);
    }

    const uploadsDir = path.resolve(process.cwd(), 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });
    const ext = path.extname(req.file.originalname || '.png').toLowerCase() || '.png';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    fs.writeFileSync(path.join(uploadsDir, safeName), req.file.buffer);
    const origin = `${req.protocol}://${req.get('host')}`;
    const secure_url = `${origin}/uploads/${safeName}`;

    return sendSuccess(
      res,
      { secure_url, public_id: safeName, provider: 'LOCAL_STORAGE' },
      'Image uploaded to server storage',
      201,
    );
  } catch (err) {
    return next(err);
  }
});
