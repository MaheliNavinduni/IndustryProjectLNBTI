// Inventory Manager module
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { PNG, app, prisma, request, resetDatabase, signIn, stockOf } from './helpers.js';

let shop;
let manager;
beforeAll(async () => {
  shop = await resetDatabase();
  manager = await signIn('INVENTORY_MANAGER');
});
afterAll(() => prisma.$disconnect());

const newProduct = () => ({
  sku: 'vw-new', name: 'New Wine', description: 'A new wine', type: 'Red wine', volumeMl: 750, price: 2800,
  categoryId: shop.wines.id, pairedGlassId: shop.glass.id, reorderLevel: 5,
});

describe('Products', () => {
  test('a product can be added, edited and deactivated', async () => {
    const { body } = await manager.post('/api/inventory/products').send(newProduct()).expect(201);
    expect(body.data).toMatchObject({ sku: 'VW-NEW', slug: 'new-wine', available: 0, stockStatus: 'OUT_OF_STOCK' });
    const { id } = body.data;
    await manager.put(`/api/inventory/products/${id}`).send({ ...newProduct(), price: 2900 }).expect(200);
    const log = await prisma.auditLog.findFirst({ where: { action: 'PRICE_CHANGED', entityId: String(id) } });
    expect([log.oldValues.price, log.newValues.price].map(Number)).toEqual([2800, 2900]);

    await request(app).get('/api/catalogue/products/new-wine').expect(200);
    await manager.put(`/api/inventory/products/${id}/status`).send({ isActive: false }).expect(200);
    await request(app).get('/api/catalogue/products/new-wine').expect(404);
  });

  test('a SKU can be used only once', async () => {
    await manager.post('/api/inventory/products').send({ ...newProduct(), sku: 'VW-CLB' }).expect(409);
  });

  test('only real images can be uploaded', async () => {
    const address = `/api/inventory/products/${shop.wine.id}/images`;
    await manager.post(address).attach('image', Buffer.from('<script>alert(1)</script>'), 'photo.png').expect(400);
    const { body } = await manager.post(address).attach('image', PNG, 'photo.png').expect(201);
    await request(app).get(body.data.images[0].url).expect(200).expect('Content-Type', /png/);
    await manager.delete(`${address}/${body.data.images[0].id}`).expect(200);
    await request(app).get(body.data.images[0].url).expect(404);
  });
});

describe('Stock', () => {
  test('a receipt adds stock and records the supplier', async () => {
    const { body } = await manager.post('/api/inventory/suppliers').send({ name: 'Test Supplier' }).expect(201);
    const before = await stockOf(shop.red.id);
    await manager.post('/api/inventory/receipts')
      .send({ productId: shop.red.id, supplierId: body.data.id, quantity: 12, unitCost: 1500 }).expect(201);
    expect((await stockOf(shop.red.id)).onHand).toBe(before.onHand + 12);
    const { body: list } = await manager.get(`/api/inventory/movements?productId=${shop.red.id}`).expect(200);
    expect(list.data[0]).toMatchObject({ type: 'RECEIPT', onHandChange: 12, supplier: { name: 'Test Supplier' } });
  });

  test('breakage removes stock and needs a reason', async () => {
    const before = await stockOf(shop.glass.id);
    await manager.post('/api/inventory/adjustments').send({ productId: shop.glass.id, quantity: 2 }).expect(400);
    await manager.post('/api/inventory/adjustments').send({ productId: shop.glass.id, reason: 'BREAKAGE', quantity: 2 }).expect(201);
    expect((await stockOf(shop.glass.id)).onHand).toBe(before.onHand - 2);
  });

  test('a count correction sets the counted quantity', async () => {
    await manager.post('/api/inventory/adjustments')
      .send({ productId: shop.glass.id, reason: 'COUNT_CORRECTION', countedQuantity: 25 }).expect(201);
    expect((await stockOf(shop.glass.id)).onHand).toBe(25);
  });

  test('stock can never go below the quantity reserved for orders', async () => {
    await prisma.inventory.update({ where: { productId: shop.glass.id }, data: { onHand: 10, reserved: 4 } });
    await manager.post('/api/inventory/adjustments').send({ productId: shop.glass.id, reason: 'DAMAGE', quantity: 7 }).expect(409);
    await manager.post('/api/inventory/adjustments').send({ productId: shop.glass.id, reason: 'DAMAGE', quantity: 6 }).expect(201);
    await expect(prisma.inventory.update({ where: { productId: shop.glass.id }, data: { onHand: 3 } })).rejects.toThrow();
  });

  test('low and empty stock are reported', async () => {
    await prisma.inventory.update({ where: { productId: shop.wine.id }, data: { onHand: 2, reserved: 0 } });
    const { body } = await manager.get('/api/inventory/dashboard').expect(200);
    const alerts = Object.fromEntries(body.data.alerts.map((row) => [row.name, row.status]));
    expect(alerts).toMatchObject({ 'Classic Blanc': 'LOW_STOCK', 'White Wine Glass': 'OUT_OF_STOCK' });
    const { body: low } = await manager.get('/api/inventory/stock?status=LOW_STOCK').expect(200);
    expect(low.data.map((row) => row.name)).toEqual(['Classic Blanc']);
  });
});
