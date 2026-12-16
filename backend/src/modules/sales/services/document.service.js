// Printable PDFs: the invoice shows prices, the packing slip does not.
import { prisma } from '../../../core/prisma.js';
import { toDay } from '../../../core/dates.js';
import { notFound } from '../../../core/errors.js';
import { getSettings } from '../../../core/settings.js';
import { COLOURS, buildPdf, heading, rupees, table } from '../../../core/pdf.js';

const METHODS = { COD: 'Cash on delivery', BANK_TRANSFER: 'Bank transfer', VINT_PAY: 'VINT Pay (simulated online payment)' };

async function load(orderNumber) {
  const order = await prisma.order.findUnique({
    where: { orderNumber }, include: { items: true, delivery: true, user: { select: { name: true, email: true } } },
  });
  if (!order) throw notFound('Order');
  return { order, business: await getSettings('business.') };
}

function addresses(doc, order, business) {
  const top = doc.y;
  const block = (title, lines, x) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(COLOURS.muted).text(title, x, top, { width: 235 });
    doc.font('Helvetica').fontSize(10).fillColor(COLOURS.body);
    for (const line of lines.filter(Boolean)) doc.text(line, x, doc.y, { width: 235 });
    return doc.y;
  };
  const left = block('From', [business['business.name'], business['business.address'], business['business.phone'], business['business.email']], 48);
  const right = block('Deliver to', [
    order.recipientName, order.addressLine1, order.addressLine2, `${order.city}, ${order.district}`, order.phone,
  ], 312);
  doc.x = 48;
  doc.y = Math.max(left, right) + 18;
}

export async function invoicePdf(orderNumber) {
  const { order, business } = await load(orderNumber);
  return buildPdf((doc) => {
    heading(doc, 'Invoice', [`Order ${orderNumber}`, `Date ${toDay(order.createdAt)}`]);
    addresses(doc, order, business);
    table(doc, [
      { label: 'Product', width: 5, value: (item) => item.productName },
      { label: 'SKU', width: 2.4, value: (item) => item.sku },
      { label: 'Price', width: 2.2, align: 'right', value: (item) => rupees(item.unitPrice) },
      { label: 'Qty', width: 1, align: 'right', value: (item) => item.quantity },
      { label: 'Amount', width: 2.4, align: 'right', value: (item) => rupees(item.lineTotal) },
    ], order.items);
    const line = (label, value, bold) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10).fillColor(COLOURS.body);
      const y = doc.y;
      doc.text(label, 320, y, { width: 100 });
      doc.text(value, 420, y, { width: doc.page.width - 48 - 420 - 6, align: 'right' });
      doc.moveDown(0.4);
    };
    line('Subtotal', rupees(order.subtotal));
    if (Number(order.discountAmount)) line('Discount', `- ${rupees(order.discountAmount)}`);
    line('Delivery', rupees(order.deliveryFee));
    line('Total', rupees(order.totalAmount), true);
    doc.moveDown(1).font('Helvetica').fontSize(9).fillColor(COLOURS.muted)
      .text(`Payment method: ${METHODS[order.paymentMethod]}`, 48)
      .text(`Payment status: ${order.paymentStatus.replaceAll('_', ' ').toLowerCase()}`);
  });
}

export async function packingSlipPdf(orderNumber) {
  const { order, business } = await load(orderNumber);
  return buildPdf((doc) => {
    heading(doc, 'Packing slip', [`Order ${orderNumber}`, `Date ${toDay(order.createdAt)}`]);
    addresses(doc, order, business);
    table(doc, [
      { label: 'Packed', width: 1.2, value: () => '[   ]' },
      { label: 'Product', width: 6, value: (item) => item.productName },
      { label: 'SKU', width: 3, value: (item) => item.sku },
      { label: 'Quantity', width: 1.6, align: 'right', value: (item) => item.quantity },
    ], order.items);
    doc.font('Helvetica').fontSize(10).fillColor(COLOURS.body);
    if (order.paymentMethod === 'COD' && order.paymentStatus === 'PENDING_COLLECTION') {
      doc.font('Helvetica-Bold').text(`Collect on delivery: ${rupees(order.totalAmount)}`).font('Helvetica');
    }
    if (order.delivery) doc.text(`Courier: ${order.delivery.courierName}   Tracking: ${order.delivery.trackingNumber}`);
    if (order.customerNote) doc.moveDown(0.5).text(`Customer note: ${order.customerNote}`);
  });
}
