// OPTIONAL. Adds invented orders and reviews from the last four months, so the
// dashboards and reports have something to show in a demonstration.
// Never run this on the real system. To remove it all: npm run db:reset
//   npm run db:seed:demo
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const DAYS = 120;
const NAMES = ['Demo Nimal', 'Demo Kavya', 'Demo Ruwan', 'Demo Sachi', 'Demo Dilan', 'Demo Amaya'];
const PLACES = [['Avissawella', 'Colombo'], ['Kandy', 'Kandy'], ['Negombo', 'Gampaha'], ['Galle', 'Galle'], ['Ratnapura', 'Ratnapura']];
const COMMENTS = [[5, 'Lovely taste and careful packing.'], [4, 'Very good, will order again.'], [5, 'A perfect gift for my parents.'], [3, 'Nice, but delivery took a few days.']];

// Always produces the same numbers, so every team member sees the same demo.
let state = 2026;
const random = () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
const pick = (list) => list[Math.floor(random() * list.length)];

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data cannot be added to the live system.');
  process.exit(1);
}

try {
  if (await prisma.order.count({ where: { orderNumber: { startsWith: 'DEMO-' } } })) {
    console.log('The demo data is already there.');
    process.exit(0);
  }
  const sample = await prisma.user.findUnique({ where: { email: 'customer@vint.test' } });
  if (!sample) throw new Error('Run "npm run db:seed" first.');
  const staff = await prisma.user.findUniqueOrThrow({ where: { email: 'sales@vint.test' } });

  const customers = [];
  for (const [index, name] of NAMES.entries()) {
    customers.push(await prisma.user.create({
      data: {
        name, email: `demo${index + 1}@vint.test`, phone: '0770000000', roleId: sample.roleId, passwordHash: sample.passwordHash,
        customerProfile: { create: { dateOfBirth: new Date('1990-01-01'), ageConfirmedAt: new Date() } }, cart: { create: {} },
      },
    }));
  }
  const products = await prisma.product.findMany({ where: { isActive: true }, include: { category: true, inventory: true } });
  const wines = products.filter((product) => product.category.kind === 'WINE');
  const glasses = products.filter((product) => product.category.kind === 'GLASS');
  const stock = new Map(products.map((product) => [product.id, product.inventory.onHand]));

  // Enough stock must arrive before the first demo order is sold.
  const supplier = await prisma.supplier.create({ data: { name: 'Demo Supplier (sample)', contactPerson: 'Demo Person', phone: '0770000000' } });
  const firstDay = new Date(Date.now() - (DAYS + 1) * 86400000);
  for (const product of products) {
    const quantity = product.category.kind === 'WINE' ? 260 : 160;
    stock.set(product.id, stock.get(product.id) + quantity);
    await prisma.stockMovement.create({
      data: {
        productId: product.id, type: 'RECEIPT', onHandChange: quantity, onHandAfter: stock.get(product.id), reservedAfter: 0,
        supplierId: supplier.id, referenceNo: 'DEMO-INV-1', note: 'Demo data', createdAt: firstDay,
      },
    });
  }

  let number = 0;
  const reviewed = new Set();
  for (let daysAgo = DAYS; daysAgo >= 1; daysAgo -= 1) {
    const ordersToday = Math.floor(random() * 2.4 + (DAYS - daysAgo) / DAYS);
    for (let n = 0; n < ordersToday; n += 1) {
      number += 1;
      const createdAt = new Date(Date.now() - daysAgo * 86400000 + Math.floor(random() * 6 * 3600000));
      const chosen = new Map([[pick(wines).id, 1 + Math.floor(random() * 3)]]);
      if (random() > 0.6) chosen.set(pick(wines).id, 1);
      if (random() > 0.45) chosen.set(pick(glasses).id, 2 + Math.floor(random() * 3));
      const items = [...chosen].map(([id, quantity]) => {
        const product = products.find((row) => row.id === id);
        return {
          productId: id, productName: product.name, sku: product.sku, listPrice: product.price, unitPrice: product.price,
          quantity, lineTotal: product.price.mul(quantity),
        };
      });
      const subtotal = items.reduce((sum, item) => sum + Number(item.lineTotal), 0);
      const [city, district] = pick(PLACES);
      const method = pick(['COD', 'COD', 'BANK_TRANSFER', 'VINT_PAY']);
      const customer = pick(customers);
      const later = (hours) => new Date(Math.min(Date.now(), createdAt.getTime() + hours * 3600000)); // never in the future
      const orderNumber = `DEMO-${String(number).padStart(4, '0')}`;

      const order = await prisma.order.create({
        data: {
          orderNumber, userId: customer.id, status: 'DELIVERED', paymentMethod: method, paymentStatus: 'PAID',
          subtotal, deliveryFee: 400, totalAmount: subtotal + 400, recipientName: customer.name, phone: '0770000000',
          addressLine1: 'Demo address', city, district, ageConfirmedAt: createdAt, createdAt, confirmedAt: later(3),
          items: { create: items },
          delivery: { create: { courierName: 'Demo Courier', trackingNumber: `DC${10000 + number}`, dispatchedAt: later(10), deliveredAt: later(20) } },
          payments: {
            create: {
              method, status: 'PAID', amount: subtotal + 400, transactionRef: `DEMO-VTX-${number}`, createdAt,
              paidAt: method === 'COD' ? later(20) : later(1),
              events: { create: { type: 'STATUS_CHANGED', message: 'Demo data', createdAt: later(1) } },
            },
          },
          history: {
            create: ['PENDING', 'CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED'].map((toStatus, step, all) => ({
              fromStatus: all[step - 1] ?? null, toStatus, userId: step ? staff.id : customer.id, createdAt: later([0, 3, 6, 10, 20][step]),
            })),
          },
        },
      });
      for (const { productId, quantity } of items) {
        const before = stock.get(productId);
        stock.set(productId, before - quantity);
        await prisma.stockMovement.createMany({
          data: [
            { productId, type: 'RESERVATION', reservedChange: quantity, onHandAfter: before, reservedAfter: quantity, orderId: order.id, userId: customer.id, createdAt },
            { productId, type: 'DEDUCTION', onHandChange: -quantity, reservedChange: -quantity, onHandAfter: before - quantity, reservedAfter: 0, orderId: order.id, userId: staff.id, createdAt: later(3) },
          ],
        });
        const key = `${customer.id}-${productId}`;
        if (random() > 0.6 && !reviewed.has(key)) {
          reviewed.add(key);
          const [rating, comment] = pick(COMMENTS);
          await prisma.review.create({
            data: { userId: customer.id, productId, rating, comment, status: random() > 0.25 ? 'APPROVED' : 'PENDING', createdAt: later(40) },
          });
        }
      }
    }
  }
  for (const [productId, onHand] of stock) await prisma.inventory.update({ where: { productId }, data: { onHand } });
  console.log(`Added ${number} demo orders, ${reviewed.size} reviews and ${NAMES.length} demo customers.`);
} finally {
  await prisma.$disconnect();
}
