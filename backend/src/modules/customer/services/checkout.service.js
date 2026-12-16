import { prisma } from '../../../core/prisma.js';
import { audit } from '../../../core/audit.js';
import { randomCode } from '../../../core/crypto.js';
import { toDay } from '../../../core/dates.js';
import { badRequest, conflict } from '../../../core/errors.js';
import { quote } from '../../../core/pricing.js';
import { getSettings } from '../../../core/settings.js';
import { reserve } from '../../inventory/services/stock.service.js';
import { createPayment, openVintPay } from '../../payments/services/payment.service.js';
import { sendOrderEmail } from '../../sales/services/notification.service.js';

const cartLines = (tx, userId) =>
  tx.cartItem.findMany({ where: { cart: { userId } }, orderBy: { id: 'asc' }, include: { product: true } });

const totalsOf = (priced) => ({
  subtotal: priced.subtotal,
  discountAmount: priced.discount,
  discountCode: priced.discountCode?.code ?? null,
  deliveryFee: priced.deliveryFee,
  total: priced.total,
});

/** Shows the totals before the customer places the order. */
export async function previewTotals(userId, { district, discountCode }) {
  const lines = await cartLines(prisma, userId);
  if (!lines.length) throw badRequest('Your cart is empty.', undefined, 'CART_EMPTY');
  return totalsOf(await quote({ lines, district, code: discountCode }));
}

/**
 * Places an order. Everything below happens in one database transaction:
 * check prices, reserve the stock, save the order, its items and its payment,
 * and empty the cart. If any step fails, nothing at all is saved.
 */
export async function placeOrder(req, input) {
  const userId = req.user.id;
  if (input.paymentMethod === 'VINT_PAY') {
    const settings = await getSettings('vintpay.');
    if (settings['vintpay.enabled'] !== 'true') throw badRequest('Online payment is not available at the moment.');
  }

  const { order, payment } = await prisma.$transaction(async (tx) => {
    // Locking the cart means a double click cannot create two orders: the
    // second request waits and then finds an empty cart.
    await tx.$queryRaw`SELECT id FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE`;
    const lines = await cartLines(tx, userId);
    if (!lines.length) throw badRequest('Your cart is empty.', undefined, 'CART_EMPTY');
    const inactive = lines.filter((line) => !line.product.isActive).map((line) => line.product.name);
    if (inactive.length) throw conflict(`No longer sold: ${inactive.join(', ')}. Please remove it from your cart.`, undefined, 'PRODUCT_UNAVAILABLE');

    const priced = await quote({ lines, district: input.district, code: input.discountCode }, tx);
    if (!priced.total.equals(input.expectedTotal)) {
      throw conflict('A price has changed since you opened this page. Please check the new total.', totalsOf(priced), 'PRICE_CHANGED');
    }

    const created = await tx.order.create({
      data: {
        orderNumber: `VW-${toDay().slice(2).replaceAll('-', '')}-${randomCode(5)}`,
        userId,
        paymentMethod: input.paymentMethod,
        paymentStatus: 'INITIATED', // replaced by createPayment a few lines below
        subtotal: priced.subtotal,
        discountAmount: priced.discount,
        discountCodeId: priced.discountCode?.id,
        deliveryFee: priced.deliveryFee,
        totalAmount: priced.total,
        recipientName: input.recipientName,
        phone: input.phone,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2,
        city: input.city,
        district: input.district,
        customerNote: input.customerNote,
        ageConfirmedAt: new Date(),
        items: {
          create: priced.items.map((item) => ({
            productId: item.product.id,
            productName: item.product.name,
            sku: item.product.sku,
            listPrice: item.listPrice,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
          })),
        },
        history: { create: { toStatus: 'PENDING', note: 'Order placed', userId } },
      },
    });
    await reserve(tx, lines.map(({ productId, quantity }) => ({ productId, quantity })), { orderId: created.id, userId });
    const newPayment = await createPayment(tx, created, input.paymentMethod);
    await tx.cartItem.deleteMany({ where: { cart: { userId } } });
    if (input.saveAddress) await saveAddress(tx, userId, input);
    await audit(req, {
      action: 'ORDER_PLACED', entity: 'Order', entityId: created.orderNumber,
      newValues: { total: created.totalAmount, paymentMethod: input.paymentMethod },
    }, tx);
    return { order: created, payment: newPayment };
  });

  sendOrderEmail(order.orderNumber, 'PLACED');
  return {
    orderNumber: order.orderNumber,
    total: order.totalAmount,
    paymentMethod: input.paymentMethod,
    redirectUrl: input.paymentMethod === 'VINT_PAY' ? await openGateway(payment) : null,
  };
}

// The order is already saved. If VINT Pay does not open, the customer can
// still pay from the order page, so this must not look like a failed order.
async function openGateway(payment) {
  try {
    return await openVintPay(payment);
  } catch (error) {
    console.error(`VINT Pay session for ${payment.transactionRef} could not be opened:`, error.message);
    return null;
  }
}

async function saveAddress(tx, userId, input) {
  const address = {
    recipientName: input.recipientName, phone: input.phone, line1: input.addressLine1,
    line2: input.addressLine2, city: input.city, district: input.district,
  };
  if (await tx.address.findFirst({ where: { userId, ...address } })) return;
  const count = await tx.address.count({ where: { userId } });
  await tx.address.create({ data: { userId, label: input.city, isDefault: count === 0, ...address } });
}
