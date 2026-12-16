// Emails the customer when an order is placed or its status changes.
import { env } from '../../../config/env.js';
import { prisma } from '../../../core/prisma.js';
import { button, escapeHtml, sendMail } from '../../../core/mailer.js';
import { getSettings } from '../../../core/settings.js';
import { bankDetails } from '../../payments/services/payment.service.js';

const rupees = (value) => `LKR ${Number(value).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`;

const MESSAGES = {
  PLACED: ['We received your order', 'Thank you for your order. We will let you know as soon as it is confirmed.'],
  CONFIRMED: ['Your order is confirmed', 'Good news! Your order is confirmed and we are preparing it.'],
  PACKED: ['Your order is packed', 'Your order is packed and waiting for the courier.'],
  DISPATCHED: ['Your order is on its way', 'Your order was handed to the courier.'],
  DELIVERED: ['Your order was delivered', 'We hope you enjoy it. You can now review the products you bought.'],
  CANCELLED: ['Your order was cancelled', 'Your order was cancelled. If you already paid, we will contact you about the refund.'],
  RETURNED: ['Your return was recorded', 'We recorded the return of your order. If you paid, we will contact you about the refund.'],
};

/** Never throws, so a mail problem cannot undo an order that is already saved. */
export async function sendOrderEmail(orderNumber, event) {
  try {
    const order = await prisma.order.findUniqueOrThrow({
      where: { orderNumber }, include: { items: true, delivery: true, user: { select: { name: true, email: true } } },
    });
    const [subject, message] = MESSAGES[event];
    const items = order.items
      .map((item) => `<tr><td style="padding:6px 0">${escapeHtml(item.productName)} x ${item.quantity}</td><td align="right">${rupees(item.lineTotal)}</td></tr>`)
      .join('');
    await sendMail({
      to: order.user.email,
      subject: `${subject} (${orderNumber})`,
      heading: subject,
      body: `<p>Hello ${escapeHtml(order.user.name)},</p><p>${message}</p>
        <p><strong>Order number: ${orderNumber}</strong></p>
        ${event === 'DISPATCHED' ? `<p>Courier: ${escapeHtml(order.delivery.courierName)}<br>Tracking number: ${escapeHtml(order.delivery.trackingNumber)}</p>` : ''}
        ${event === 'PLACED' && order.paymentMethod === 'BANK_TRANSFER' ? await bankInstructions() : ''}
        <table width="100%" style="border-collapse:collapse;border-top:1px solid #e6dccb;margin-top:12px">${items}
          <tr><td style="padding:6px 0">Delivery</td><td align="right">${rupees(order.deliveryFee)}</td></tr>
          <tr><td style="padding:6px 0"><strong>Total</strong></td><td align="right"><strong>${rupees(order.totalAmount)}</strong></td></tr>
        </table>${button(`${env.CLIENT_URL}/account/orders/${orderNumber}`, 'View my order')}`,
    });
  } catch (error) {
    console.error(`Order email for ${orderNumber} failed:`, error.message);
  }
}

async function bankInstructions() {
  const bank = bankDetails(await getSettings('bank.'));
  if (!bank.ready) return '';
  return `<p><strong>Bank transfer details</strong><br>${escapeHtml(bank.bankName)}, ${escapeHtml(bank.branch)}<br>
    ${escapeHtml(bank.accountName)}<br>${escapeHtml(bank.accountNumber)}</p><p>${escapeHtml(bank.instructions)}</p>`;
}
