import crypto from 'crypto';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { env } from '../src/config/env';
import { createApp } from '../src/app';
import { runSeed } from '../src/seed/seed';
import { AnimalModel, FarmModel, ProductModel } from '../src/models';

let mongod: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await runSeed();
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongod) {
    await mongod.stop();
  }
});

describe('Holstein Centralized API Integration Suite', () => {
  let customerToken = '';
  let adminToken = '';
  let collectorToken = '';
  let vetToken = '';

  it('GET /api/v1/health returns OK and integration statuses', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.integrations).toHaveProperty('razorpay');
  });

  it('registers a customer, logs in across portals, and enforces portal isolation', async () => {
    const reg = await request(app).post('/api/v1/auth/customer/register').send({
      name: 'Test Dairy Customer',
      email: 'newfarmer@holstein.in',
      phone: '9876543219',
      password: 'Password@123',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.roleCode).toBe('CUSTOMER');
    customerToken = reg.body.data.tokens.accessToken;

    // Customer cannot log into EMPLOYEE portal
    const badPortal = await request(app).post('/api/v1/auth/login').send({
      email: 'newfarmer@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(badPortal.status).toBe(401);

    // Admin login
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.tokens.accessToken;

    // Milk Collector login
    const collectorLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'collector@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(collectorLogin.status).toBe(200);
    collectorToken = collectorLogin.body.data.tokens.accessToken;

    // Vet Officer login
    const vetLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'vet@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(vetLogin.status).toBe(200);
    vetToken = vetLogin.body.data.tokens.accessToken;
  });

  it('enforces RBAC permissions on product mutations', async () => {
    const prod = await ProductModel.findOne({ sku: 'HN-XTRA-8000' });
    expect(prod).toBeTruthy();

    const forbiddenRes = await request(app)
      .delete(`/api/v1/products/${prod!._id}`)
      .set('Authorization', `Bearer ${collectorToken}`);
    expect(forbiddenRes.status).toBe(403);
  });

  it('completes cart -> quotation -> idempotent order -> Razorpay signature verification -> admin stock deduction', async () => {
    const prod = await ProductModel.findOne({ sku: 'HN-XTRA-8000' });
    const initialStock = prod!.stockQuantity;

    // 1. Add to cart
    const cartRes = await request(app)
      .put('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: String(prod!._id), quantity: 2 });
    expect(cartRes.status).toBe(200);
    expect(cartRes.body.data.items).toHaveLength(1);

    // 2. Add delivery address
    const addrRes = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        label: 'Farm Gate',
        recipientName: 'Test Dairy Customer',
        phone: '9876543219',
        line1: 'Plot 12, Mullanpur Road',
        city: 'Ludhiana',
        state: 'Punjab',
        pincode: '141101',
        isDefault: true,
      });
    expect(addrRes.status).toBe(201);
    const addressId = addrRes.body.data._id;

    // 3. Request quotation
    const quoteRes = await request(app)
      .post('/api/v1/orders/quotation')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ addressId });
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.subtotal).toBe(prod!.sellingPrice * 2);

    // 4. Create order with idempotency key & replay check
    const idemKey = 'test_order_idem_001';
    const orderRes1 = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ addressId, idempotencyKey: idemKey, orderSource: 'WEBSITE', paymentMethod: 'RAZORPAY' });
    expect(orderRes1.status).toBe(201);
    const orderId = orderRes1.body.data.order._id;

    const orderRes2 = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ addressId, idempotencyKey: idemKey, orderSource: 'WEBSITE', paymentMethod: 'RAZORPAY' });
    expect(orderRes2.status).toBe(201);
    expect(orderRes2.body.data.order._id).toBe(orderId);

    // Verify reservedQuantity is 2 (not 4!)
    const prodAfterOrder = await ProductModel.findById(prod!._id);
    expect(prodAfterOrder!.reservedQuantity).toBe(2);

    // 5. Razorpay signature verification
    env.razorpayKeySecret = 'test_razorpay_secret';
    const rpOrderId = 'order_test_123';
    const rpPayId = 'pay_test_456';
    const badVerify = await request(app)
      .post('/api/v1/payments/razorpay/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId,
        razorpayOrderId: rpOrderId,
        razorpayPaymentId: rpPayId,
        razorpaySignature: 'invalid_signature_value',
      });
    expect(badVerify.status).toBe(400);

    const validSignature = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${rpOrderId}|${rpPayId}`)
      .digest('hex');

    const goodVerify = await request(app)
      .post('/api/v1/payments/razorpay/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId,
        razorpayOrderId: rpOrderId,
        razorpayPaymentId: rpPayId,
        razorpaySignature: validSignature,
      });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.order.paymentStatus).toBe('PAID');
    expect(goodVerify.body.data.order.orderStatus).toBe('PENDING_REVIEW');

    // 6. Admin confirms order -> stock deducted once
    const confirmRes = await request(app)
      .patch(`/api/v1/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CONFIRMED', note: 'Verified & approved' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.stockDeducted).toBe(true);

    const prodAfterConfirm = await ProductModel.findById(prod!._id);
    expect(prodAfterConfirm!.stockQuantity).toBe(initialStock - 2);
    expect(prodAfterConfirm!.reservedQuantity).toBe(0);

    // Confirming/processing again does NOT deduct stock twice
    await request(app)
      .patch(`/api/v1/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PROCESSING', note: 'Packing' });

    const prodAfterProcessing = await ProductModel.findById(prod!._id);
    expect(prodAfterProcessing!.stockQuantity).toBe(initialStock - 2);
  });

  it('prevents duplicate milk collections via clientRequestId and updates animal health via veterinary log', async () => {
    const farm = await FarmModel.findOne({ code: 'GV-01' });
    const reqId = 'mobile_offline_milk_999';

    const mc1 = await request(app)
      .post('/api/v1/milk-collections')
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({
        farmId: String(farm!._id),
        sourceType: 'FARM',
        shift: 'MORNING',
        quantityLitres: 145,
        fatPercent: 4.3,
        snfPercent: 8.8,
        clientRequestId: reqId,
      });
    expect(mc1.status).toBe(201);

    const mc2 = await request(app)
      .post('/api/v1/milk-collections')
      .set('Authorization', `Bearer ${collectorToken}`)
      .send({
        farmId: String(farm!._id),
        sourceType: 'FARM',
        shift: 'MORNING',
        quantityLitres: 145,
        fatPercent: 4.3,
        snfPercent: 8.8,
        clientRequestId: reqId,
      });
    expect(mc2.status).toBe(200);
    expect(mc2.body.data._id).toBe(mc1.body.data._id);

    const animal = await AnimalModel.findOne({ animalCode: 'ANI-002' });
    const vetRes = await request(app)
      .post('/api/v1/veterinary')
      .set('Authorization', `Bearer ${vetToken}`)
      .send({
        animalId: String(animal!._id),
        farmId: String(farm!._id),
        caseType: 'TREATMENT',
        issue: 'Routine Post-Partum Check',
        severity: 'LOW',
        status: 'RECOVERED',
      });
    expect(vetRes.status).toBe(201);
  });

  it('updates CMS sections via Admin and reflects immediately on public website endpoint', async () => {
    const updateCms = await request(app)
      .put('/api/v1/cms/sections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sectionKey: 'HERO_BANNER',
        title: 'Enterprise Dairy Nutrition Updated Live',
        subtitle: 'Managed directly via Admin CMS',
        metadata: {
          heroBanners: [
            {
              id: 'hero-primary',
              title: 'Enterprise Dairy Nutrition Updated Live',
              imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
              isActive: true,
            },
          ],
        },
        isPublished: true,
      });
    expect(updateCms.status).toBe(200);

    const adminSections = await request(app)
      .get('/api/v1/cms/sections')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminSections.status).toBe(200);
    const whyChooseAdmin = adminSections.body.data.find(
      (s: { sectionKey: string }) => s.sectionKey === 'WHY_CHOOSE_HOLSTEIN',
    );
    const feedAdmin = adminSections.body.data.find(
      (s: { sectionKey: string }) => s.sectionKey === 'NUTRITIOUS_FEED',
    );
    expect(whyChooseAdmin.subtitle).toBe('HOLISTIC DAIRY CARE');
    expect(feedAdmin.subtitle).toBe('BALANCED RATION PROGRAMS');

    const publicCms = await request(app).get('/api/v1/cms/public');
    expect(publicCms.status).toBe(200);
    expect(publicCms.body.data.sections.HERO_BANNER.title).toBe(
      'Enterprise Dairy Nutrition Updated Live',
    );
    expect(publicCms.body.data.sections.HERO_BANNER.metadata.heroBanners).toHaveLength(4);
    const heroTitles = publicCms.body.data.sections.HERO_BANNER.metadata.heroBanners.map(
      (b: { title: string }) => b.title,
    );
    expect(new Set(heroTitles).size).toBe(4);
    expect(publicCms.body.data.sections.WHY_CHOOSE_HOLSTEIN.subtitle).toBe('HOLISTIC DAIRY CARE');
    expect(publicCms.body.data.sections.NUTRITIOUS_FEED.subtitle).toBe('BALANCED RATION PROGRAMS');

    const clearFeedSubtitle = await request(app)
      .put('/api/v1/cms/sections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sectionKey: 'NUTRITIOUS_FEED',
        title: 'Nutritious Feed - Healthy Cattle',
        subtitle: '',
        isPublished: true,
      });
    expect(clearFeedSubtitle.status).toBe(200);
    const afterClear = await request(app).get('/api/v1/cms/public');
    expect(afterClear.body.data.sections.NUTRITIOUS_FEED.subtitle).toBe('');
  });

  it('creates, updates, lists, and deletes a category dynamically via Admin API', async () => {
    const created = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Mineral Supplements', description: 'Trace mineral blends', sortOrder: 10 });
    expect(created.status).toBe(201);
    const catId = created.body.data._id;

    const updated = await request(app)
      .patch(`/api/v1/categories/${catId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Chelated Minerals' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Chelated Minerals');

    const deleted = await request(app)
      .delete(`/api/v1/categories/${catId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);

    const list = await request(app).get('/api/v1/categories');
    expect(list.status).toBe(200);
    expect(list.body.data.some((c: { _id: string }) => c._id === catId)).toBe(false);
  });

  it('validates registration username and special-character password rules', async () => {
    const weakPw = await request(app).post('/api/v1/auth/customer/register').send({
      name: 'Weak User',
      username: 'validuser1',
      email: 'weakpw@holstein.in',
      phone: '9876543211',
      password: 'Password123', // missing special char
    });
    expect(weakPw.status).toBe(422);

    const shortUser = await request(app).post('/api/v1/auth/customer/register').send({
      name: 'Short Username',
      username: 'abc',
      email: 'shortuser@holstein.in',
      phone: '9876543212',
      password: 'Password@123',
    });
    expect(shortUser.status).toBe(422);

    const validReg = await request(app).post('/api/v1/auth/customer/register').send({
      name: 'Harpreet Farm',
      username: 'harpreet_farm',
      email: 'harpreet_valid@holstein.in',
      phone: '9876543213',
      password: 'Password@123',
    });
    expect(validReg.status).toBe(201);
    expect(validReg.body.data.user.username).toBe('harpreet_farm');
  });

  it('manages banners, testimonials, and multi-image nutritious feed CMS dynamically', async () => {
    const bannerCreate = await request(app)
      .post('/api/v1/banners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Monsoon Nutrition Campaign',
        description: 'Minerals and buffers for humid monsoon lactation.',
        imageUrl: 'https://hihello-iota.vercel.app/hb1.png',
        imageFit: 'CONTAIN',
        imagePosition: 'center',
        ctaText: 'Shop Now',
        ctaLink: '/products',
        placement: 'HERO',
        sortOrder: 5,
        isActive: true,
      });
    expect(bannerCreate.status).toBe(201);
    expect(bannerCreate.body.data.imageFit).toBe('CONTAIN');
    const bannerId = bannerCreate.body.data._id;

    const feedUpdate = await request(app)
      .put('/api/v1/cms/sections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sectionKey: 'NUTRITIOUS_FEED',
        title: 'Nutritious Feed - Healthy Cattle',
        subtitle: 'DYNAMIC NUTRITION',
        body: '<p><strong>Precision</strong> balanced feed stages.</p>',
        images: ['https://hihello-iota.vercel.app/images/feed/feed-1.png'],
        items: [{ title: 'Transition Care', href: '/nutritious-feed#transition-care', isEnabled: true }],
        isPublished: true,
      });
    expect(feedUpdate.status).toBe(200);

    const publicRes = await request(app).get('/api/v1/cms/public');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.sections.NUTRITIOUS_FEED.images).toHaveLength(1);
    expect(publicRes.body.data.banners.filter((b: { placement: string }) => b.placement === 'HERO').length).toBeGreaterThanOrEqual(4);
    expect(
      publicRes.body.data.testimonials.some(
        (t: { authorRole?: string; videoUrl?: string }) =>
          t.authorRole === 'Haryana Dairy Farmers' || String(t.videoUrl || '').includes('Lkdp34kR5_U'),
      ),
    ).toBe(false);
    expect(publicRes.body.data.banners.some((b: { _id: string }) => b._id === bannerId)).toBe(true);

    const delBanner = await request(app)
      .delete(`/api/v1/banners/${bannerId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delBanner.status).toBe(200);
  });

  it('creates popup promotion and enforces single-use coupon per customer on checkout', async () => {
    const createPromo = await request(app)
      .post('/api/v1/promotions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'ONCEONLY20',
        title: '₹200 Flat Off Single Use',
        discountType: 'FLAT',
        discountValue: 200,
        minOrderAmount: 500,
        validFrom: new Date(Date.now() - 86400000).toISOString(),
        validTo: new Date(Date.now() + 86400000 * 30).toISOString(),
        singleUsePerCustomer: true,
        isPopup: true,
        popupTitle: 'Flat ₹200 Welcome Discount',
        popupFrequency: 'ONCE_PER_SESSION',
        showAfterLogin: true,
        isActive: true,
      });
    expect(createPromo.status).toBe(201);

    const popupRes = await request(app).get('/api/v1/promotions/active-popup');
    expect(popupRes.status).toBe(200);
    expect(popupRes.body.data.some((p: { code: string }) => p.code === 'ONCEONLY20')).toBe(true);

    const products = await ProductModel.find({ isDeleted: false, isActive: true });
    const product = products[0];
    expect(product).toBeDefined();

    // Customer adds product and places order using single-use coupon
    const addCart1 = await request(app)
      .put('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: String(product._id), quantity: 1 });
    expect(addCart1.status).toBe(200);

    const apply1 = await request(app)
      .post('/api/v1/cart/coupon')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: 'ONCEONLY20' });
    expect(apply1.status).toBe(200);
    expect(apply1.body.data.couponCode).toBe('ONCEONLY20');
    expect(apply1.body.data.discountAmount).toBeGreaterThan(0);

    const addrRes = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        label: 'Dairy Barn',
        recipientName: 'Harpreet',
        phone: '9876543210',
        line1: 'Plot 12, Model Town',
        city: 'Ludhiana',
        state: 'Punjab',
        pincode: '141002',
        isDefault: true,
      });
    expect(addrRes.status).toBe(201);

    const order1 = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        addressId: addrRes.body.data._id,
        couponCode: 'ONCEONLY20',
        idempotencyKey: `once_order_${Date.now()}`,
        orderSource: 'WEBSITE',
        paymentMethod: 'OFFLINE',
      });
    expect(order1.status).toBe(201);
    expect(order1.body.data.order.couponCode).toBe('ONCEONLY20');

    // Second attempt by same customer must be rejected
    await request(app)
      .put('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: String(product._id), quantity: 1 });

    const apply2 = await request(app)
      .post('/api/v1/cart/coupon')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: 'ONCEONLY20' });
    expect(apply2.status).toBe(400);
    expect(apply2.body.code).toBe('COUPON_INVALID');
  });
});
