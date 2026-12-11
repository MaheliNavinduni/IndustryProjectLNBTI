// Fills an empty database with what the system needs to start:
// roles, permissions, the nine products from the proposal, the districts and
// one sample account for each role. It is safe to run more than once.
//   npm run db:seed
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { DISTRICTS, PERMISSIONS, ROLES } from '../src/core/constants.js';

const prisma = new PrismaClient();

// The real delivery charges are not known yet. This starting value is shown as
// "not confirmed" until the Business Manager saves the client's own charges.
const STARTING_DELIVERY_FEE = 400;

// The real stock count is not known yet either.
const SAMPLE_STOCK = { WINE: 40, GLASS: 60 };

const CATEGORIES = [
  { name: 'Wines', slug: 'wines', kind: 'WINE', description: 'Four wines, each in a 750 ml bottle.' },
  { name: 'Wine Glasses', slug: 'wine-glasses', kind: 'GLASS', description: 'Five glass shapes, sold one by one.' },
];

const GLASSES = [
  ['VG-BUR', 'Burgundy Wine Glass', 'Burgundy', 600, 'A large, rounded bowl that gives red wine plenty of space to breathe.'],
  ['VG-COU', 'Coupe Wine Glass', 'Coupe', 650, 'A wide, shallow bowl for sparkling wine.'],
  ['VG-RIB', 'Ribbed Wine Glass', 'Ribbed', 650, 'A glass with vertical ridges for a textured look.'],
  ['VG-STE', 'Stemless Wine Glass', 'Stemless', 500, 'A modern, rounded glass without a stem.'],
  ['VG-WHI', 'White Wine Glass', 'White wine', 600, 'A tall, narrow bowl that helps keep white wine cool.'],
];

const WINES = [
  ['VW-CLB', 'Classic Blanc', 'White wine', 3000, 'VG-WHI',
    'Bright and aromatic, with zesty citrus and white floral notes. Serve it slightly chilled with grilled seafood, roast chicken or a fresh salad.'],
  ['VW-EST', 'Estate Grape', 'Red wine', 3500, 'VG-BUR',
    'A deep crimson wine with dark cherry and a velvety finish. A good match for grilled steak, aged cheese or dark chocolate.'],
  ['VW-HER', 'Heritage Red', 'Strawberry wine', 3500, 'VG-RIB',
    'Rich strawberry notes with a smooth, refreshing finish. Lovely after dinner with berry desserts or dark chocolate.'],
  ['VW-ISL', 'Island King', 'King coconut wine', 2500, 'VG-STE',
    'Crisp and lightly sweet, with the fresh taste of Sri Lankan king coconut. Made for island food and warm evenings.'],
];

const ACCOUNTS = [
  ['CUSTOMER', 'Sample Customer', 'customer@vint.test'],
  ['SALES_STAFF', 'Sample Sales Staff', 'sales@vint.test'],
  ['INVENTORY_MANAGER', 'Sample Inventory Manager', 'inventory@vint.test'],
  ['BUSINESS_MANAGER', 'Sample Business Manager', 'manager@vint.test'],
  ['SYSTEM_ADMIN', 'Sample Administrator', 'admin@vint.test'],
];

const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

async function seedRoles() {
  for (const [code, module, description] of PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: { module, description }, create: { code, module, description } });
  }
  for (const [code, name, level, description, module] of ROLES) {
    const existing = await prisma.role.findUnique({ where: { code } });
    if (existing) continue; // keep the permissions chosen by the administrator
    const permissions = await prisma.permission.findMany({ where: { module } });
    await prisma.role.create({
      data: { code, name, level, description, permissions: { create: permissions.map(({ id }) => ({ permissionId: id })) } },
    });
  }
}

async function seedProducts() {
  const categories = {};
  for (const category of CATEGORIES) {
    categories[category.kind] = await prisma.category.upsert({ where: { slug: category.slug }, update: {}, create: category });
  }
  const ids = {};
  const add = async (sku, name, kind, data) => {
    const existing = await prisma.product.findUnique({ where: { sku } });
    if (existing) { ids[sku] = existing.id; return; }
    const quantity = SAMPLE_STOCK[kind];
    const product = await prisma.product.create({
      data: {
        sku, name, slug: slug(name), categoryId: categories[kind].id, ...data,
        images: { create: { url: `/images/products/${slug(name)}.webp`, altText: `${name} by VINT` } },
        inventory: { create: { onHand: quantity, reorderLevel: 10 } },
        stockMovements: {
          create: {
            type: 'ADJUSTMENT', reason: 'COUNT_CORRECTION', onHandChange: quantity, onHandAfter: quantity, reservedAfter: 0,
            note: 'Sample opening stock. Replace it with a real count.',
          },
        },
      },
    });
    ids[sku] = product.id;
  };
  for (const [sku, name, type, price, description] of GLASSES) {
    await add(sku, name, 'GLASS', { type, price, description });
  }
  for (const [sku, name, type, price, glass, description] of WINES) {
    await add(sku, name, 'WINE', { type, price, description, volumeMl: 750, isFeatured: true, pairedGlassId: ids[glass] });
  }
}

async function seedAccounts() {
  const password = process.env.SEED_ACCOUNT_PASSWORD;
  if (process.env.NODE_ENV === 'production') {
    await seedFirstAdministrator(password);
    return;
  }
  if (!password) throw new Error('Set SEED_ACCOUNT_PASSWORD in .env first.');
  const passwordHash = await bcrypt.hash(password, 12);
  for (const [roleCode, name, email] of ACCOUNTS) {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: roleCode } });
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name, email, passwordHash, phone: '0770000000', roleId: role.id,
        ...(roleCode === 'CUSTOMER'
          ? { customerProfile: { create: { dateOfBirth: new Date('1995-05-15'), ageConfirmedAt: new Date() } }, cart: { create: {} } }
          : {}),
      },
    });
    console.log(`  ${email} (${roleCode})`);
  }
  console.log('  Password: the SEED_ACCOUNT_PASSWORD value in your .env file');
}

// A live website must not have sample accounts with a password that is printed
// in a public repository. It gets one administrator, chosen in its settings.
async function seedFirstAdministrator(password) {
  const email = process.env.FIRST_ADMIN_EMAIL?.toLowerCase();
  if (!email || !password || password.length < 12 || password.startsWith('VintDemo')) {
    console.log('  Skipped. Set FIRST_ADMIN_EMAIL and a new SEED_ACCOUNT_PASSWORD (12+ characters) to create an administrator.');
    return;
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { code: 'SYSTEM_ADMIN' } });
  await prisma.user.upsert({
    where: { email }, update: {},
    create: { name: 'Administrator', email, passwordHash: await bcrypt.hash(password, 12), roleId: role.id },
  });
  console.log(`  ${email} (SYSTEM_ADMIN)`);
}

try {
  await seedRoles();
  console.log('Roles and permissions are ready.');
  await seedProducts();
  console.log('Products and stock are ready.');
  await prisma.deliveryCharge.createMany({
    data: DISTRICTS.map((district) => ({ district, fee: STARTING_DELIVERY_FEE })), skipDuplicates: true,
  });
  console.log('Delivery districts are ready.');
  console.log('Accounts:');
  await seedAccounts();
} finally {
  await prisma.$disconnect();
}
