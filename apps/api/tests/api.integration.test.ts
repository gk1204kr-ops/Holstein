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

  it('supports HRM-linked salesman onboarding, concurrent round-robin assignment, duplicate prevention, lead conversion & CRM tasks', async () => {
    // 1. Create two regional salesmen via unified CRM Sales Team endpoint (auto-creates User + Employee)
    const s1Res = await request(app)
      .post('/api/v1/crm/sales-team')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Aarav West Sales',
        email: 'rr.alpha@holstein.in',
        phone: '9822000101',
        password: 'Password@123',
        roleCode: 'SALES_OFFICER',
        region: 'West',
        area: 'Pune',
        territory: 'Maharashtra West',
        teamName: 'West Zone Dairy',
        crmAssignmentEligible: true,
        isActive: true,
      });
    expect(s1Res.status).toBe(201);
    const s1UserId = s1Res.body.data.userId;
    const s1EmpId = s1Res.body.data.employeeId;
    expect(s1EmpId).toBeTruthy();

    const s2Res = await request(app)
      .post('/api/v1/crm/sales-team')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Bhavesh West Sales',
        email: 'rr.beta@holstein.in',
        phone: '9822000102',
        password: 'Password@123',
        roleCode: 'SALES_OFFICER',
        region: 'West',
        area: 'Pune',
        territory: 'Maharashtra West',
        teamName: 'West Zone Dairy',
        crmAssignmentEligible: true,
        isActive: true,
      });
    expect(s2Res.status).toBe(201);
    const s2UserId = s2Res.body.data.userId;

    // 2. Configure Round-Robin rule to respect region so West leads isolate to West salesmen
    const settingsRes = await request(app)
      .put('/api/v1/crm/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        isEnabled: true,
        isPaused: false,
        autoAssignOnLeadCreate: true,
        respectRegion: true,
        preventDuplicateByPhone: true,
        preventDuplicateByEmail: true,
      });
    expect(settingsRes.status).toBe(200);

    // 3. Concurrent batch creation of 4 West leads must distribute evenly across s1 & s2 without race collisions
    const concurrentLeads = await Promise.all(
      [1, 2, 3, 4].map((idx) =>
        request(app)
          .post('/api/v1/leads')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            name: `Sahyadri Farm ${idx}`,
            phone: `982211000${idx}`,
            email: `sahyadri${idx}@example.in`,
            region: 'West',
            area: 'Pune',
            territory: 'Maharashtra West',
            source: 'WEBSITE',
            priority: 'HIGH',
          }),
      ),
    );
    for (const r of concurrentLeads) {
      expect(r.status).toBe(201);
      expect(r.body.data.stage).toBe('ASSIGNED');
      expect([s1UserId, s2UserId]).toContain(String(r.body.data.assignedToId));
    }
    const counts = concurrentLeads.reduce<Record<string, number>>((acc, r) => {
      const id = String(r.body.data.assignedToId);
      acc[id] = (acc[id] || 0) + 1;
      return acc;
    }, {});
    expect(counts[s1UserId]).toBe(2);
    expect(counts[s2UserId]).toBe(2);

    // 4. Duplicate lead by phone is blocked
    const dupRes = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Duplicate Sahyadri',
        phone: '9822110001',
        region: 'West',
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_LEAD');

    // 5. Deactivate s2 via HRM/Sales Team -> new West leads must all go to s1
    const disableS2 = await request(app)
      .patch(`/api/v1/crm/sales-team/${s2UserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ crmAssignmentEligible: false });
    expect(disableS2.status).toBe(200);

    const onlyS1Lead = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Deccan Dairy Hub',
        phone: '9822110099',
        region: 'West',
      });
    expect(onlyS1Lead.status).toBe(201);
    expect(String(onlyS1Lead.body.data.assignedToId)).toBe(s1UserId);

    // 6. Unmatched region falls back cleanly to UNASSIGNED
    const eastLead = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Assam Dairy Co-op',
        phone: '9822110088',
        region: 'East',
      });
    expect(eastLead.status).toBe(201);
    expect(eastLead.body.data.stage).toBe('UNASSIGNED');
    expect(eastLead.body.data.assignedToId).toBeUndefined();

    // 7. Lead notes + conversion creates Customer without duplicating on repeat conversion
    const targetLeadId = onlyS1Lead.body.data._id;
    const noteRes = await request(app)
      .post(`/api/v1/leads/${targetLeadId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Requested 50-bag monthly ration schedule' });
    expect(noteRes.status).toBe(200);

    const conv1 = await request(app)
      .post(`/api/v1/leads/${targetLeadId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ customerType: 'DIRECT_FARM' });
    expect(conv1.status).toBe(200);
    expect(conv1.body.data.customer._id).toBeTruthy();
    expect(String(conv1.body.data.customer.sourceLeadId)).toBe(targetLeadId);

    const conv2 = await request(app)
      .post(`/api/v1/leads/${targetLeadId}/convert`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ customerType: 'DIRECT_FARM' });
    expect(conv2.status).toBe(200);
    expect(String(conv2.body.data.customer._id)).toBe(String(conv1.body.data.customer._id));

    // 8. CRM Task creation (past due triggers OVERDUE sync) and completion
    const taskRes = await request(app)
      .post('/api/v1/crm/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Onboarding Ration Review',
        taskType: 'FOLLOW_UP',
        relatedType: 'LEAD',
        leadId: targetLeadId,
        assignedToId: s1UserId,
        priority: 'HIGH',
        dueDate: new Date(Date.now() - 86400000 * 2).toISOString(),
        followUpRequired: true,
      });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data._id;

    const listTasks = await request(app)
      .get('/api/v1/crm/tasks?tab=overdue')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listTasks.status).toBe(200);
    expect(listTasks.body.data.some((t: { _id: string; status: string }) => t._id === taskId && t.status === 'OVERDUE')).toBe(true);

    const doneTask = await request(app)
      .patch(`/api/v1/crm/tasks/${taskId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'COMPLETED', remarks: 'Completed visit' });
    expect(doneTask.status).toBe(200);
    expect(doneTask.body.data.status).toBe('COMPLETED');
  });

  it('executes HRM Attendance Check-In/Out CSV metrics, Regularization, Holidays & Leave balance sync', async () => {
    const hrLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'hr@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(hrLogin.status).toBe(200);
    const hrToken = hrLogin.body.data.tokens.accessToken;

    const salesLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'sales@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(salesLogin.status).toBe(200);
    const salesToken = salesLogin.body.data.tokens.accessToken;

    // 1. Check-in & Check-out as salesman
    const checkInRes = await request(app)
      .post('/api/v1/hrm/attendance/check-in')
      .set('Authorization', `Bearer ${salesToken}`)
      .send({ source: 'Mobile App' });
    expect(checkInRes.status).toBe(200);
    expect(checkInRes.body.data.inSource).toBe('Mobile App');
    expect(checkInRes.body.data.timezone).toBe('India Standard Time');
    expect(checkInRes.body.data.displayDate).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);

    const checkOutRes = await request(app)
      .post('/api/v1/hrm/attendance/check-out')
      .set('Authorization', `Bearer ${salesToken}`)
      .send({ source: 'Mobile App' });
    expect(checkOutRes.status).toBe(200);
    expect(checkOutRes.body.data.outSource).toBe('Mobile App');
    expect(checkOutRes.body.data.durationFormatted).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    const attId = checkOutRes.body.data._id;

    // 2. Submit attendance correction and approve via HR Manager
    const corrRes = await request(app)
      .post(`/api/v1/hrm/attendance/${attId}/correction`)
      .set('Authorization', `Bearer ${salesToken}`)
      .send({ reason: 'Field client call before network connectivity' });
    expect(corrRes.status).toBe(200);
    expect(corrRes.body.data.status).toBe('REGULARIZATION_PENDING');

    const reviewRes = await request(app)
      .patch(`/api/v1/hrm/attendance/${attId}/review`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'APPROVED', remarks: 'Verified field visit' });
    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.data.status).toBe('PRESENT');

    // 3. Create a holiday and apply for leave spanning that holiday (holiday must be excluded from day count)
    // Pick a fixed non-Sunday weekday pair: Mon 2027-05-10 & Tue 2027-05-11 with Tue 2027-05-11 as Holiday -> 1 working day
    const holRes = await request(app)
      .post('/api/v1/hrm/holidays')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        name: 'Founders Dairy Day',
        date: '2027-05-11',
        holidayType: 'COMPANY',
        isMandatory: true,
        isActive: true,
      });
    expect(holRes.status).toBe(201);

    const leaveApply = await request(app)
      .post('/api/v1/hrm/leaves')
      .set('Authorization', `Bearer ${salesToken}`)
      .send({
        leaveTypeCode: 'CL',
        startDate: '2027-05-10',
        endDate: '2027-05-11',
        dayMode: 'FULL_DAY',
        reason: 'Family function out of station',
      });
    expect(leaveApply.status).toBe(201);
    expect(leaveApply.body.data.daysCount).toBe(1);
    const leaveId = leaveApply.body.data._id;

    const leaveApprove = await request(app)
      .patch(`/api/v1/hrm/leaves/${leaveId}/status`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'APPROVED', remarks: 'Approved' });
    expect(leaveApprove.status).toBe(200);
    expect(leaveApprove.body.data.status).toBe('APPROVED');

    // 4. Verify leave balance updated & LEAVE attendance record created for 2027-05-10
    const attOnLeave = await request(app)
      .get('/api/v1/hrm/attendance?startDate=2027-05-10&endDate=2027-05-10')
      .set('Authorization', `Bearer ${salesToken}`);
    expect(attOnLeave.status).toBe(200);
    expect(attOnLeave.body.data.some((r: { status: string; date: string }) => r.date === '2027-05-10' && r.status === 'LEAVE')).toBe(true);

    const hrmDash = await request(app)
      .get('/api/v1/hrm/dashboard')
      .set('Authorization', `Bearer ${salesToken}`);
    expect(hrmDash.status).toBe(200);
    expect(hrmDash.body.data.myLeaveSummary.taken).toBeGreaterThanOrEqual(1);
  });

  it('allows CRM_MANAGER persona to manage CRM and assign any lead directly to a SALESMAN persona', async () => {
    const crmLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'crm@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(crmLogin.status).toBe(200);
    expect(crmLogin.body.data.user.roleCode).toBe('CRM_MANAGER');
    const crmToken = crmLogin.body.data.tokens.accessToken;

    const salesmanLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'salesman@holstein.in',
      password: 'Password@123',
      portal: 'EMPLOYEE',
    });
    expect(salesmanLogin.status).toBe(200);
    expect(salesmanLogin.body.data.user.roleCode).toBe('SALESMAN');
    const salesmanToken = salesmanLogin.body.data.tokens.accessToken;
    const salesmanUserId = salesmanLogin.body.data.user._id;

    // CRM Manager sees seeded sales team including SALESMAN
    const teamRes = await request(app)
      .get('/api/v1/crm/sales-team')
      .set('Authorization', `Bearer ${crmToken}`);
    expect(teamRes.status).toBe(200);
    expect(teamRes.body.data.some((m: { userId: string; roleCode: string }) => m.userId === salesmanUserId && m.roleCode === 'SALESMAN')).toBe(true);

    // CRM Manager creates an unassigned East lead and explicitly assigns it to SALESMAN
    const newLeadRes = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', `Bearer ${crmToken}`)
      .send({
        name: 'Patiala Progressive Dairy',
        phone: '9822990011',
        region: 'East',
        priority: 'HIGH',
        source: 'PHONE',
      });
    expect(newLeadRes.status).toBe(201);
    const leadId = newLeadRes.body.data._id;

    const assignRes = await request(app)
      .post(`/api/v1/leads/${leadId}/assign`)
      .set('Authorization', `Bearer ${crmToken}`)
      .send({ assignedToId: salesmanUserId, reason: 'Assigned by CRM Manager' });
    expect(assignRes.status).toBe(200);
    expect(String(assignRes.body.data.assignedToId)).toBe(salesmanUserId);
    expect(assignRes.body.data.stage).toBe('ASSIGNED');

    // SALESMAN sees the assigned lead in their scoped view
    const salesmanLeads = await request(app)
      .get('/api/v1/leads')
      .set('Authorization', `Bearer ${salesmanToken}`);
    expect(salesmanLeads.status).toBe(200);
    expect(salesmanLeads.body.data.some((l: { _id: string }) => l._id === leadId)).toBe(true);
  });

  it('validates and creates enterprise user with auto-linked Employee profile from /users', async () => {
    const badRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '', email: 'not-an-email', phone: '123', roleCode: 'SALESMAN' });
    expect(badRes.status).toBe(422);
    expect(badRes.body.message).toContain('Validation failed:');
    expect(badRes.body.message).toContain('name');

    const goodRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Gurmeet Salesman',
        email: 'gurmeet.sales@holstein.in',
        phone: '+91 98100 00199',
        roleCode: 'SALESMAN',
      });
    expect(goodRes.status).toBe(201);
    expect(goodRes.body.data.phone).toBe('9810000199');
    expect(goodRes.body.data.roleCode).toBe('SALESMAN');
  });
});
