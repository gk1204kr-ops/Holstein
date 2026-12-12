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
        isPublished: true,
      });
    expect(updateCms.status).toBe(200);

    const publicCms = await request(app).get('/api/v1/cms/public');
    expect(publicCms.status).toBe(200);
    expect(publicCms.body.data.sections.HERO_BANNER.title).toBe(
      'Enterprise Dairy Nutrition Updated Live',
    );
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
});
