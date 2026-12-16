// Business Manager module
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { placeOrder, prisma, resetDatabase, signIn } from './helpers.js';
import { parseOcrLine } from '../src/modules/business/services/import/parse.js';
import { matchProduct, normaliseAmount, normaliseDate } from '../src/modules/business/services/import/validate.js';
import { toDay } from '../src/core/dates.js';

let shop;
let manager;
beforeAll(async () => {
  shop = await resetDatabase();
  manager = await signIn('BUSINESS_MANAGER');
});
afterAll(() => prisma.$disconnect());

const upload = (text, isSample = 'false') =>
  manager.post('/api/business/imports').field('isSample', isSample).attach('file', Buffer.from(text), 'sales.csv');

describe('Reports', () => {
  test('only confirmed orders count as sales', async () => {
    const customer = await signIn('CUSTOMER');
    const sales = await signIn('SALES_STAFF');
    await placeOrder(customer, shop.wine.id, { quantity: 1 }); // stays pending
    const { orderNumber } = (await placeOrder(customer, shop.glass.id, { quantity: 2 })).body.data;
    await sales.put(`/api/sales/orders/${orderNumber}/status`).send({ status: 'CONFIRMED' }).expect(200);

    const { body } = await manager.get(`/api/business/reports/sales?from=${toDay()}&to=${toDay()}`).expect(200);
    expect(body.data.totals).toMatchObject({ orders: 1, units: 2, revenue: 1200, deliveryFees: 400, received: 1600 });
    expect(body.data.byProduct.map((row) => row.name)).toEqual(['White Wine Glass']);

    const inventory = await manager.get(`/api/business/reports/inventory?from=${toDay()}&to=${toDay()}`).expect(200);
    const glass = inventory.body.data.products.find((row) => row.id === shop.glass.id);
    expect(glass).toMatchObject({ onHand: 8, sold: 2, stockValue: 4800 });
    await manager.get('/api/business/dashboard').expect(200);
  });

  test('an order just after midnight belongs to the new Sri Lankan day', async () => {
    const order = await prisma.order.findFirstOrThrow({ where: { status: 'CONFIRMED' } });
    const orders = async (day) =>
      (await manager.get(`/api/business/reports/sales?from=${day}&to=${day}`).expect(200)).body.data.totals.orders;
    // 00:30 and 23:30 on 10 March in Sri Lanka
    for (const time of ['2026-03-09T19:00:00Z', '2026-03-10T18:00:00Z']) {
      await prisma.order.update({ where: { id: order.id }, data: { createdAt: new Date(time) } });
      expect([await orders('2026-03-09'), await orders('2026-03-10'), await orders('2026-03-11')]).toEqual([0, 1, 0]);
    }
    await prisma.order.update({ where: { id: order.id }, data: { createdAt: new Date() } });
  });

  test('reports download as CSV and PDF', async () => {
    const period = `from=${toDay()}&to=${toDay()}`;
    const csv = await manager.get(`/api/business/reports/sales/export?${period}&format=csv`).expect(200);
    expect(csv.text).toContain('"White Wine Glass","VG-WHI","Wine Glasses",1,2,1200');
    for (const name of ['sales', 'inventory']) {
      await manager.get(`/api/business/reports/${name}/export?${period}&format=pdf`).expect(200).expect('Content-Type', 'application/pdf');
    }
    await manager.get('/api/business/reports/sales?from=2026-02-01&to=2026-01-01').expect(400);
  });
});

describe('Prices, promotions and delivery', () => {
  test('promotions and codes are checked', async () => {
    const offer = { name: 'New Year', type: 'PERCENTAGE', value: 10, startDay: toDay(), endDay: toDay(), scope: 'ALL' };
    await manager.post('/api/business/promotions').send({ ...offer, value: 95 }).expect(400);
    await manager.post('/api/business/promotions').send({ ...offer, scope: 'PRODUCT' }).expect(400);
    const { body } = await manager.post('/api/business/promotions').send(offer).expect(201);
    expect((await manager.get('/api/business/promotions')).body.data[0].state).toBe('RUNNING');
    await manager.put(`/api/business/promotions/${body.data.id}`).send({ ...offer, isActive: false }).expect(200);
    const code = { code: 'vint10', type: 'PERCENTAGE', value: 10, startDay: toDay(), endDay: toDay() };
    expect((await manager.post('/api/business/discount-codes').send(code).expect(201)).body.data.code).toBe('VINT10');
    await manager.post('/api/business/discount-codes').send(code).expect(409);
  });

  test('saving delivery charges confirms them', async () => {
    const { body } = await manager.get('/api/business/delivery-charges').expect(200);
    const colombo = body.data.find((row) => row.district === 'Colombo');
    expect(colombo.isConfirmed).toBe(false);
    const saved = await manager.put('/api/business/delivery-charges').send({ charges: [{ id: colombo.id, fee: 350, isActive: true }] }).expect(200);
    expect(saved.body.data.find((row) => row.id === colombo.id)).toMatchObject({ fee: 350, isConfirmed: true });
  });
});

describe('Reading historical records', () => {
  test('dates, amounts and product names are understood', () => {
    expect(['2025-03-12', '12/03/2025', '12.3.25', '12 March 2025'].map(normaliseDate)).toEqual(Array(4).fill('2025-03-12'));
    expect(['31/02/2025', '', 'soon'].map(normaliseDate)).toEqual([null, null, null]);
    expect(['7,000.00', 'Rs. 7000/=', 'LKR 7 000'].map(normaliseAmount)).toEqual([7000, 7000, 7000]);
    const products = [{ id: 1, name: 'Heritage Red', sku: 'VW-HER' }, { id: 2, name: 'Classic Blanc', sku: 'VW-CLB' }];
    expect(matchProduct('Herltage Red', products)).toMatchObject({ product: { id: 1 }, exact: false });
    expect(matchProduct('vw-clb', products)).toMatchObject({ product: { id: 2 }, exact: true });
    expect(matchProduct('Orange juice', products)).toBeNull();
  });

  test('a scanned line is split into its fields', () => {
    expect(parseOcrLine('| VW-014 12/03/2025 Heritage Red 2 7,000.00')).toMatchObject({
      orderReference: 'VW-014', orderDate: '12/03/2025', productText: 'Heritage Red', quantity: '2', amount: '7,000.00',
    });
    expect(parseOcrLine('Date Product Qty Amount')).toBeNull();
  });

  test('rows with mistakes must be corrected before saving', async () => {
    const { body } = await upload([
      'Date,Product,Qty,Amount,Order No',
      '2025-01-05,Classic Blanc,2,"6,000.00",A1',
      '05/01/2025,Clasic Blanc,1,3000,A2', // small spelling mistake
      '2025-13-40,Heritage Red,1,3500,A3', // impossible date
      '2025-01-06,Unknown drink,1,3500,A4',
      '2025-01-05,Classic Blanc,2,6000,A1', // repeated order
      '2025-01-07,Heritage Red,0,3500,A5', // no quantity
    ].join('\n')).expect(201);
    const { id, rows, summary } = body.data;
    expect(summary).toMatchObject({ total: 6, withErrors: 4, ready: 2 });
    expect(rows[1].warnings[0]).toMatch(/read as Classic Blanc/);
    expect(rows[4].errors[0]).toMatch(/Duplicate/);
    await manager.post(`/api/business/imports/${id}/commit`).expect(400);

    const fix = (index, data) => manager.put(`/api/business/imports/${id}/rows/${rows[index].id}`).send(data).expect(200);
    await fix(2, { orderDate: '2025-01-08' });
    await fix(3, { productId: shop.red.id });
    await fix(4, { isExcluded: true });
    const last = await fix(5, { quantity: '1' });
    expect(last.body.data.summary).toMatchObject({ withErrors: 0, excluded: 1, ready: 5 });
    const saved = await manager.post(`/api/business/imports/${id}/commit`).expect(200);
    expect(saved.body.data.records).toBe(5);
    await manager.post(`/api/business/imports/${id}/commit`).expect(409);

    // The same file again: every row is now a duplicate.
    const again = await upload('Date,Product,Qty,Amount,Order No\n2025-01-05,Classic Blanc,2,6000,A1').expect(201);
    expect(again.body.data.summary.withErrors).toBe(1);
    await manager.delete(`/api/business/imports/${id}`).expect(200);
    expect(await prisma.historicalSalesRecord.count()).toBe(0);
  });

  test('files without the right columns are refused', async () => {
    await upload('name,colour\na,b').expect(400);
  });
});

describe('Predictions', () => {
  test('too little data is reported instead of an unreliable forecast', async () => {
    const { body } = await manager.post('/api/business/predictions').send({ source: 'REAL' }).expect(400);
    expect(body.error.code).toBe('NOT_ENOUGH_DATA');
    const page = await manager.get('/api/business/predictions').expect(200);
    expect(page.body.data.prediction).toBeNull();
  });
});
