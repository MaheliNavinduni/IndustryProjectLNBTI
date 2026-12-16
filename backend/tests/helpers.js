// Shared by all test files. Every file starts with an empty database.
import bcrypt from 'bcrypt';
import request from 'supertest';
import { prisma } from '../src/core/prisma.js';
import { DISTRICTS, PERMISSIONS, ROLES } from '../src/core/constants.js';
import { app } from '../src/app.js';

export { app, prisma, request };

export const PASSWORD = 'TestPass123';
const passwordHash = await bcrypt.hash(PASSWORD, 4);

export async function resetDatabase() {
  if (!/test/.test(new URL(process.env.DATABASE_URL).pathname)) throw new Error('Refusing to empty a database that is not a test database.');
  const tables = await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((table) => `"${table.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);

  await prisma.permission.createMany({ data: PERMISSIONS.map(([code, module, description]) => ({ code, module, description })) });
  for (const [code, name, level, description, module] of ROLES) {
    const permissions = await prisma.permission.findMany({ where: { module } });
    await prisma.role.create({
      data: { code, name, level, description, permissions: { create: permissions.map(({ id }) => ({ permissionId: id })) } },
    });
  }
  await prisma.deliveryCharge.createMany({ data: DISTRICTS.map((district) => ({ district, fee: 400 })) });
  const wines = await prisma.category.create({ data: { name: 'Wines', slug: 'wines', kind: 'WINE' } });
  const glasses = await prisma.category.create({ data: { name: 'Wine Glasses', slug: 'wine-glasses', kind: 'GLASS' } });
  const glass = await createProduct({ sku: 'VG-WHI', name: 'White Wine Glass', price: 600, categoryId: glasses.id, type: 'White wine' });
  const wine = await createProduct({ sku: 'VW-CLB', name: 'Classic Blanc', price: 3000, categoryId: wines.id, type: 'White wine', pairedGlassId: glass.id });
  const red = await createProduct({ sku: 'VW-HER', name: 'Heritage Red', price: 3500, categoryId: wines.id, type: 'Strawberry wine' });
  return { wine, glass, red, wines, glasses };
}

export const createProduct = ({ onHand = 10, ...data }) =>
  prisma.product.create({
    data: {
      slug: data.name.toLowerCase().replace(/\s/g, '-'), description: 'Test product', ...data,
      inventory: { create: { onHand, reorderLevel: 3 } },
    },
  });

let counter = 0;

/** Creates an account and returns a signed-in client for it. */
export async function signIn(roleCode, { email = `user${(counter += 1)}@vint.test` } = {}) {
  const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
  const user = await prisma.user.create({
    data: {
      name: `Test ${roleCode}`, email, passwordHash, phone: '0771234567', roleId: role.id,
      ...(roleCode === 'CUSTOMER'
        ? { customerProfile: { create: { dateOfBirth: new Date('1990-01-01'), ageConfirmedAt: new Date() } }, cart: { create: {} } }
        : {}),
    },
  });
  const client = request.agent(app);
  await client.post('/api/auth/login').send({ email, password: PASSWORD }).expect(200);
  return Object.assign(client, { user });
}

export const stockOf = (productId) => prisma.inventory.findUniqueOrThrow({ where: { productId } });

const ADDRESS = {
  recipientName: 'Test Person', phone: '0771234567', addressLine1: '1 Test Road', city: 'Avissawella', district: 'Colombo', ageConfirmed: true,
};

/** Puts one product in the cart and places the order. */
export async function placeOrder(client, productId, { quantity = 1, paymentMethod = 'COD', ...extra } = {}) {
  await client.post('/api/cart/items').send({ productId, quantity }).expect(200);
  const { body } = await client.post('/api/checkout/quote').send({ district: 'Colombo', discountCode: extra.discountCode }).expect(200);
  return client.post('/api/orders').send({ ...ADDRESS, paymentMethod, expectedTotal: body.data.total, ...extra });
}

export const tokenFrom = (redirectUrl) => redirectUrl.split('/').pop();

// The smallest valid PNG picture.
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64',
);
