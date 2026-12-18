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

const DEFAULT_HERO_SLIDES = [
  {
    id: 'hero-1',
    title: 'Feed The Future — Precision Dairy Nutrition',
    subtitle: 'MMC GROUP SISTER CONCERN • EST. 2001',
    description:
      'Scientifically balanced cattle & buffalo feeds engineered for peak milk yield, herd fertility, and metabolic health.',
    imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
    imageFit: 'CONTAIN',
    imagePosition: 'center',
    ctaText: 'Explore Holstein India',
    ctaLink: '/about',
    isActive: true,
  },
  {
    id: 'hero-2',
    title: 'Xtra Milk 8000 — Built for High-Yield Dairy Herds',
    subtitle: 'HIGH LACTATION PERFORMANCE FORMULA',
    description:
      'Enriched with bypass protein, live yeast probiotics, and chelated trace minerals. Order online with GST invoicing.',
    imageUrl: 'https://hihello-iota.vercel.app/ab3.png',
    imageFit: 'CONTAIN',
    imagePosition: 'center',
    ctaText: 'Shop Xtra Milk Range',
    ctaLink: '/products',
    isActive: true,
  },
  {
    id: 'hero-3',
    title: 'Stage-Specific Cattle Ration & Calf Growth Care',
    subtitle: 'NUTRITIOUS FEED • HEALTHY CATTLE',
    description:
      'Dedicated nutritional programs covering calves, transition dry cows, high-yielding HF cows, and Murrah buffaloes.',
    imageUrl: 'https://hihello-iota.vercel.app/sl.png',
    imageFit: 'CONTAIN',
    imagePosition: 'center',
    ctaText: 'View Feed Programs',
    ctaLink: '/nutritious-feed',
    isActive: true,
  },
  {
    id: 'hero-4',
    title: 'Partner With Holstein Across North India',
    subtitle: 'DEALERSHIP & INSTITUTIONAL SUPPLY',
    description:
      'Join 200+ progressive dairy farms and authorized dealers receiving reliable mill-fresh cattle feed logistics.',
    imageUrl: 'https://hihello-iota.vercel.app/ab1.png',
    imageFit: 'CONTAIN',
    imagePosition: 'center',
    ctaText: 'Apply for Dealership',
    ctaLink: '/dealer-enquiry',
    isActive: true,
  },
];

function hydrateHeroSlidesOnSection(
  heroSection: Record<string, unknown> | undefined,
  legacyBanners: Array<Record<string, unknown>>,
) {
  if (!heroSection) return;
  const meta = { ...((heroSection.metadata as Record<string, unknown>) || {}) };
  const existingSlides = Array.isArray(meta.heroBanners) ? meta.heroBanners : [];
  if (existingSlides.length > 0) return;

  const firstBannerUrl =
    typeof heroSection.imageUrl === 'string' && heroSection.imageUrl
      ? heroSection.imageUrl
      : DEFAULT_HERO_SLIDES[0].imageUrl;

  const merged: Array<Record<string, unknown>> = [
    {
      ...DEFAULT_HERO_SLIDES[0],
      title: heroSection.title || DEFAULT_HERO_SLIDES[0].title,
      subtitle: meta.badge || DEFAULT_HERO_SLIDES[0].subtitle,
      description: heroSection.subtitle || DEFAULT_HERO_SLIDES[0].description,
      imageUrl: firstBannerUrl,
      ctaText: heroSection.ctaLabel || DEFAULT_HERO_SLIDES[0].ctaText,
      ctaLink: heroSection.ctaHref || DEFAULT_HERO_SLIDES[0].ctaLink,
    },
  ];

  for (const lb of legacyBanners) {
    if (merged.length >= 4) break;
    if (lb.placement === 'HERO' && lb.imageUrl && !merged.some((m) => m.imageUrl === lb.imageUrl)) {
      merged.push({
        id: String(lb._id || `banner-${merged.length + 1}`),
        title: String(lb.title || `Homepage Banner ${merged.length + 1}`),
        subtitle: String(lb.subtitle || ''),
        description: String(lb.description || ''),
        imageUrl: String(lb.imageUrl),
        mobileImageUrl: lb.mobileImageUrl ? String(lb.mobileImageUrl) : '',
        imageFit: lb.imageFit === 'COVER' ? 'COVER' : 'CONTAIN',
        imagePosition: typeof lb.imagePosition === 'string' ? lb.imagePosition : 'center',
        ctaText: String(lb.ctaText || 'Shop Products'),
        ctaLink: String(lb.ctaLink || '/products'),
        isActive: lb.isActive !== false,
      });
    }
  }

  for (const def of DEFAULT_HERO_SLIDES.slice(1)) {
    if (merged.length >= 4) break;
    if (!merged.some((m) => m.imageUrl === def.imageUrl)) {
      merged.push(def);
    }
  }

  meta.heroBanners = merged.slice(0, 4);
  heroSection.metadata = meta;
}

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

    const sections: Record<string, Record<string, unknown>> = {};
    for (const sec of sectionsList) {
      sections[sec.sectionKey] = sec as unknown as Record<string, unknown>;
    }
    hydrateHeroSlidesOnSection(
      sections['HERO_BANNER'],
      banners as unknown as Array<Record<string, unknown>>,
    );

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
    const [sections, banners] = await Promise.all([
      WebsiteContentModel.find().sort({ sectionKey: 1 }).lean(),
      BannerModel.find({ placement: 'HERO' }).sort({ sortOrder: 1 }).lean(),
    ]);
    const mapped = sections.map((s) => s as unknown as Record<string, unknown>);
    const hero = mapped.find((s) => s.sectionKey === 'HERO_BANNER');
    hydrateHeroSlidesOnSection(hero, banners as unknown as Array<Record<string, unknown>>);
    return sendSuccess(res, mapped);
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
