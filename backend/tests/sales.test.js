// Sales / Order Staff module
import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import { placeOrder, prisma, resetDatabase, signIn, stockOf } from './helpers.js';

let shop;
let customer;
let sales;
let orderNumber;
beforeEach(async () => {
  shop = await resetDatabase();
  customer = await signIn('CUSTOMER');
  sales = await signIn('SALES_STAFF');
  ({ orderNumber } = (await placeOrder(customer, shop.wine.id, { quantity: 2 })).body.data);
});
afterAll(() => prisma.$disconnect());

const move = (status, extra = {}) => sales.put(`/api/sales/orders/${orderNumber}/status`).send({ status, ...extra });
const courier = { courierName: 'Test Courier', trackingNumber: 'TC-1' };

describe('Order stages', () => {
  test('an order goes from pending to delivered', async () => {
    await move('CONFIRMED').expect(200);
    expect(await stockOf(shop.wine.id)).toMatchObject({ onHand: 8, reserved: 0 });
    await move('PACKED').expect(200);
    await move('DISPATCHED').expect(400); // courier details are required
    await move('DISPATCHED', courier).expect(200);
    const { body } = await move('DELIVERED').expect(200);
    expect(body.data).toMatchObject({ status: 'DELIVERED', delivery: { trackingNumber: 'TC-1' }, nextStatuses: ['RETURNED'] });
    expect(body.data.history.map((row) => row.toStatus)).toEqual(['PENDING', 'CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED']);

    const { id } = body.data.payments[0];
    await sales.post(`/api/sales/payments/${id}/collect`).expect(200);
    await sales.post(`/api/sales/payments/${id}/collect`).expect(409);
  });

  test('stages cannot be skipped or reversed', async () => {
    await move('PACKED').expect(409);
    await move('DELIVERED').expect(409);
    await move('CONFIRMED').expect(200);
    await move('CONFIRMED').expect(409);
    expect((await stockOf(shop.wine.id)).onHand).toBe(8);
  });

  test('two staff members confirming together deduct stock once', async () => {
    const results = await Promise.all([move('CONFIRMED'), move('CONFIRMED'), move('CONFIRMED')]);
    expect(results.map((result) => result.status).sort()).toEqual([200, 409, 409]);
    expect(await stockOf(shop.wine.id)).toMatchObject({ onHand: 8, reserved: 0 });
  });
});

describe('Cancellations and returns', () => {
  test('cancelling a confirmed order puts the stock back', async () => {
    await move('CONFIRMED');
    await sales.post(`/api/sales/orders/${orderNumber}/cancel`).send({}).expect(400);
    await sales.post(`/api/sales/orders/${orderNumber}/cancel`).send({ reason: 'Customer asked' }).expect(200);
    expect(await stockOf(shop.wine.id)).toMatchObject({ onHand: 10, reserved: 0 });
    await move('PACKED').expect(409);
  });

  test('a returned and paid order becomes a refund', async () => {
    await move('CONFIRMED');
    await move('PACKED');
    const { body } = await move('DISPATCHED', courier);
    await sales.post(`/api/sales/payments/${body.data.payments[0].id}/collect`).expect(200);
    await move('DELIVERED');
    const returned = await sales.post(`/api/sales/orders/${orderNumber}/return`).send({ reason: 'Wrong item' }).expect(200);
    expect(returned.body.data).toMatchObject({ status: 'RETURNED', paymentStatus: 'REFUND_DUE' });
    expect((await stockOf(shop.wine.id)).onHand).toBe(10);
    const types = (await prisma.stockMovement.findMany({ orderBy: { id: 'asc' } })).map((row) => row.type);
    expect(types).toEqual(['RESERVATION', 'DEDUCTION', 'RETURN']);
  });
});

describe('Lists and documents', () => {
  test('orders can be filtered and searched', async () => {
    const count = async (query) => (await sales.get(`/api/sales/orders?${query}`).expect(200)).body.meta.total;
    expect(await count('status=PENDING,CONFIRMED&paymentMethod=COD')).toBe(1);
    expect(await count('status=DELIVERED')).toBe(0);
    expect(await count(`search=${orderNumber.toLowerCase()}`)).toBe(1);
    expect(await count('search=Nobody')).toBe(0);
    await sales.get('/api/sales/orders?status=WRONG').expect(400);
  });

  test('invoices and packing slips are PDF files', async () => {
    for (const name of ['invoice', 'packing-slip']) {
      const response = await sales.get(`/api/sales/orders/${orderNumber}/${name}`).buffer(true)
        .parse((res, done) => { const parts = []; res.on('data', (part) => parts.push(part)); res.on('end', () => done(null, Buffer.concat(parts))); });
      expect(response.body.subarray(0, 5).toString()).toBe('%PDF-');
    }
  });
});
