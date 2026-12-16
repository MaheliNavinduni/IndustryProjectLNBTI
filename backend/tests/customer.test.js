// Customer module
import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import { app, placeOrder, prisma, request, resetDatabase, signIn, stockOf } from './helpers.js';

let shop;
beforeEach(async () => { shop = await resetDatabase(); });
afterAll(() => prisma.$disconnect());

const day = (offset) => new Date(Date.now() + offset * 86400000);

describe('Catalogue', () => {
  test('guests can search, filter and sort', async () => {
    const names = async (query) => (await request(app).get(`/api/catalogue/products?${query}`).expect(200)).body.data.map((row) => row.name);
    expect(await names('search=herit')).toEqual(['Heritage Red']);
    expect(await names('category=wine-glasses')).toEqual(['White Wine Glass']);
    expect(await names('sort=price-desc')).toEqual(['Heritage Red', 'Classic Blanc', 'White Wine Glass']);
    expect(await names('minPrice=1000&maxPrice=3200')).toEqual(['Classic Blanc']);
    await request(app).get('/api/catalogue/products?sort=hack').expect(400);
  });

  test('a wine suggests its glass', async () => {
    const { body } = await request(app).get('/api/catalogue/products/classic-blanc').expect(200);
    expect(body.data.pairedGlass.name).toBe('White Wine Glass');
  });

  test('a running promotion lowers the price', async () => {
    await prisma.promotion.create({ data: { name: 'Sale', type: 'PERCENTAGE', value: 10, productId: shop.wine.id, startsAt: day(-1), endsAt: day(1) } });
    await prisma.promotion.create({ data: { name: 'Old', type: 'PERCENTAGE', value: 50, startsAt: day(-9), endsAt: day(-2) } });
    const { body } = await request(app).get('/api/catalogue/products/classic-blanc').expect(200);
    expect(body.data).toMatchObject({ listPrice: 3000, price: 2700, promotion: { name: 'Sale' } });
  });
});

describe('Cart and checkout', () => {
  test('placing an order reserves stock, empties the cart and calculates the total', async () => {
    const customer = await signIn('CUSTOMER');
    const { body } = await placeOrder(customer, shop.wine.id, { quantity: 2 });
    expect(body.data).toMatchObject({ total: 6400, redirectUrl: null });
    expect(body.data.orderNumber).toMatch(/^VW-\d{6}-[2-9A-Z]{5}$/);
    expect(await stockOf(shop.wine.id)).toMatchObject({ onHand: 10, reserved: 2 });
    expect((await customer.get('/api/cart')).body.data.items).toHaveLength(0);
    const order = await customer.get(`/api/orders/${body.data.orderNumber}`).expect(200);
    expect(order.body.data).toMatchObject({ status: 'PENDING', paymentStatus: 'PENDING_COLLECTION', canCancel: true });
  });

  test('the price sent by the browser is never trusted', async () => {
    const customer = await signIn('CUSTOMER');
    const response = await placeOrder(customer, shop.wine.id, { expectedTotal: 1 });
    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({ code: 'PRICE_CHANGED', details: { total: 3400 } });
    expect(await prisma.order.count()).toBe(0);
    expect((await stockOf(shop.wine.id)).reserved).toBe(0);
  });

  test('two customers cannot buy the same last bottle', async () => {
    await prisma.inventory.update({ where: { productId: shop.wine.id }, data: { onHand: 1 } });
    const customers = await Promise.all([1, 2, 3, 4, 5].map(() => signIn('CUSTOMER')));
    const results = await Promise.all(customers.map((customer) => placeOrder(customer, shop.wine.id)));
    expect(results.map((result) => result.status).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(await stockOf(shop.wine.id)).toMatchObject({ onHand: 1, reserved: 1 });
    expect(await prisma.order.count()).toBe(1);
  });

  test('a double click creates one order', async () => {
    const customer = await signIn('CUSTOMER');
    await customer.post('/api/cart/items').send({ productId: shop.wine.id, quantity: 1 });
    const order = {
      recipientName: 'A', phone: '0771234567', addressLine1: 'B', city: 'C', district: 'Colombo', paymentMethod: 'COD', expectedTotal: 3400, ageConfirmed: true,
    };
    const results = await Promise.all([customer.post('/api/orders').send(order), customer.post('/api/orders').send(order)]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 400]);
  });

  test('the age confirmation is required', async () => {
    const customer = await signIn('CUSTOMER');
    const response = await placeOrder(customer, shop.wine.id, { ageConfirmed: false });
    expect(response.status).toBe(400);
  });

  test('discount codes respect their minimum, limit and dates', async () => {
    const code = { type: 'FIXED', value: 500, startsAt: day(-1), endsAt: day(1) };
    await prisma.discountCode.create({ data: { code: 'ONCE', ...code, minOrderAmount: 2000, maxUses: 1 } });
    const first = await signIn('CUSTOMER');
    const { body } = await placeOrder(first, shop.wine.id, { discountCode: 'once' });
    expect(body.data.total).toBe(2900);
    const second = await signIn('CUSTOMER');
    await second.post('/api/cart/items').send({ productId: shop.glass.id, quantity: 1 });
    const small = await second.post('/api/checkout/quote').send({ district: 'Colombo', discountCode: 'ONCE' }).expect(400);
    expect(small.body.error.code).toBe('DISCOUNT_MINIMUM_NOT_MET');
    await second.post('/api/cart/items').send({ productId: shop.red.id, quantity: 1 });
    const used = await second.post('/api/checkout/quote').send({ district: 'Colombo', discountCode: 'ONCE' }).expect(400);
    expect(used.body.error.code).toBe('DISCOUNT_USED_UP');
  });
});

describe('Own data only', () => {
  test('a customer cannot open, pay or cancel another customer\'s order', async () => {
    const owner = await signIn('CUSTOMER');
    const other = await signIn('CUSTOMER');
    const { orderNumber } = (await placeOrder(owner, shop.wine.id)).body.data;
    await other.get(`/api/orders/${orderNumber}`).expect(404);
    await other.post(`/api/orders/${orderNumber}/cancel`).send({}).expect(404);
    await other.post(`/api/orders/${orderNumber}/payments`).send({ method: 'VINT_PAY' }).expect(404);
  });

  test('cancelling before confirmation releases the stock', async () => {
    const customer = await signIn('CUSTOMER');
    const { orderNumber } = (await placeOrder(customer, shop.wine.id, { quantity: 3 })).body.data;
    const { body } = await customer.post(`/api/orders/${orderNumber}/cancel`).send({}).expect(200);
    expect(body.data).toMatchObject({ status: 'CANCELLED', paymentStatus: 'CANCELLED' });
    expect(await stockOf(shop.wine.id)).toMatchObject({ onHand: 10, reserved: 0 });
    await customer.post(`/api/orders/${orderNumber}/cancel`).send({}).expect(409);
  });

  test('only products that were delivered can be reviewed, and reviews wait for approval', async () => {
    const customer = await signIn('CUSTOMER');
    const review = { productId: shop.wine.id, rating: 5, comment: 'Very nice wine' };
    const { orderNumber } = (await placeOrder(customer, shop.wine.id)).body.data;
    await customer.put('/api/account/reviews').send(review).expect(403);
    await prisma.order.update({ where: { orderNumber }, data: { status: 'DELIVERED' } });
    await customer.put('/api/account/reviews').send(review).expect(200);
    const list = () => request(app).get('/api/catalogue/products/classic-blanc/reviews');
    expect((await list()).body.data).toHaveLength(0);
    const manager = await signIn('BUSINESS_MANAGER');
    const { id } = await prisma.review.findFirst();
    await manager.put(`/api/business/reviews/${id}`).send({ status: 'APPROVED' }).expect(200);
    expect((await list()).body.data[0]).toMatchObject({ rating: 5, author: 'Test' });
  });
});
