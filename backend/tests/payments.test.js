// VINT Pay sandbox, bank transfer and cash on delivery
import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import { PNG, app, placeOrder, prisma, request, resetDatabase, signIn, stockOf, tokenFrom } from './helpers.js';
import { buildCallback } from '../src/modules/payments/vintpay/gateway.service.js';
import { hmac } from '../src/core/crypto.js';
import { env } from '../src/config/env.js';

let shop;
let customer;
let sales;
beforeEach(async () => {
  shop = await resetDatabase();
  customer = await signIn('CUSTOMER');
  sales = await signIn('SALES_STAFF');
});
afterAll(() => prisma.$disconnect());

async function startVintPay() {
  const { orderNumber, redirectUrl } = (await placeOrder(customer, shop.wine.id, { paymentMethod: 'VINT_PAY' })).body.data;
  return { orderNumber, token: tokenFrom(redirectUrl) };
}
const choose = (token, outcome) => request(app).post(`/api/vintpay/sessions/${token}/complete`).send({ outcome });
const orderOf = (orderNumber) => prisma.order.findUnique({ where: { orderNumber }, include: { payments: { orderBy: { id: 'desc' } } } });
const callback = (rawBody, signature) =>
  request(app).post('/api/payments/vintpay/callback').set('Content-Type', 'application/json').set('X-VintPay-Signature', signature).send(rawBody);

describe('VINT Pay', () => {
  test.each([
    ['SUCCESS', 'PAID'], ['FAILED', 'FAILED'], ['CANCELLED', 'CANCELLED'], ['PENDING', 'PENDING'], ['TIMEOUT', 'TIMED_OUT'],
  ])('the outcome %s sets the payment to %s', async (outcome, status) => {
    const { orderNumber, token } = await startVintPay();
    await choose(token, outcome).expect(200);
    const order = await orderOf(orderNumber);
    expect([order.paymentStatus, order.payments[0].status]).toEqual([status, status]);
    expect(order.status).toBe('PENDING');
    expect(Boolean(order.payments[0].paidAt)).toBe(outcome === 'SUCCESS');
  });

  test('after a network error the shop learns the result by asking the gateway', async () => {
    const { orderNumber, token } = await startVintPay();
    await choose(token, 'NETWORK_ERROR').expect(200);
    const order = await orderOf(orderNumber);
    expect(order.paymentStatus).toBe('INITIATED'); // the callback was lost
    const { body } = await customer.get(`/api/payments/${order.payments[0].transactionRef}/result`).expect(200);
    expect(body.data).toMatchObject({ status: 'FAILED', canRetry: true });
  });

  test('a failed payment can be tried again, and the history is kept', async () => {
    const { orderNumber, token } = await startVintPay();
    await choose(token, 'FAILED');
    const { body } = await customer.post(`/api/orders/${orderNumber}/payments`).send({ method: 'VINT_PAY' }).expect(200);
    expect(tokenFrom(body.data.redirectUrl)).not.toBe(token);
    await choose(tokenFrom(body.data.redirectUrl), 'SUCCESS');
    const order = await orderOf(orderNumber);
    expect(order.payments.map((payment) => payment.status)).toEqual(['PAID', 'FAILED']);
    expect(order.paymentStatus).toBe('PAID');
    await customer.post(`/api/orders/${orderNumber}/payments`).send({ method: 'VINT_PAY' }).expect(409);
  });

  test('the customer can switch an unpaid order to another method', async () => {
    const { orderNumber, token } = await startVintPay();
    await customer.post(`/api/orders/${orderNumber}/payments`).send({ method: 'COD' }).expect(200);
    expect(await orderOf(orderNumber)).toMatchObject({ paymentMethod: 'COD', paymentStatus: 'PENDING_COLLECTION' });
    await choose(token, 'SUCCESS').expect(409); // the old page is closed
  });

  test('a pending payment stays pending until the gateway settles it', async () => {
    const { orderNumber, token } = await startVintPay();
    await choose(token, 'PENDING');
    const [payment] = (await orderOf(orderNumber)).payments;
    const check = () => sales.post(`/api/sales/payments/${payment.id}/recheck`).expect(200);
    expect((await check()).body.data).toEqual({ status: 'PENDING', changed: false });
    await customer.post(`/api/orders/${orderNumber}/payments`).send({ method: 'COD' }).expect(409);
    await choose(token, 'SUCCESS').expect(200);
    expect((await orderOf(orderNumber)).paymentStatus).toBe('PAID');
  });

  test('the same callback is processed once, even when copies arrive together', async () => {
    const { orderNumber, token } = await startVintPay();
    // Put the gateway in its final state without the automatic callback.
    await prisma.gatewayTransaction.update({
      where: { sessionToken: token }, data: { status: 'SUCCEEDED', completedAt: new Date(), resultMessage: 'Payment approved' },
    });
    const { rawBody, signature } = await buildCallback(await prisma.gatewayTransaction.findUnique({ where: { sessionToken: token } }));
    const results = await Promise.all([1, 2, 3, 4].map(() => callback(rawBody, signature).expect(200)));
    expect(results.map((result) => result.body.data.status).sort()).toEqual(['DUPLICATE', 'DUPLICATE', 'DUPLICATE', 'PROCESSED']);
    const order = await orderOf(orderNumber);
    expect(order.payments).toHaveLength(1);
    expect(await prisma.paymentEvent.count({ where: { type: 'STATUS_CHANGED' } })).toBe(1);
    expect(await stockOf(shop.wine.id)).toMatchObject({ onHand: 10, reserved: 1 });
  });

  test('forged callbacks are refused and recorded', async () => {
    const { orderNumber, token } = await startVintPay();
    const transaction = await prisma.gatewayTransaction.findUnique({ where: { sessionToken: token } });
    const { rawBody } = await buildCallback({ ...transaction, status: 'SUCCEEDED' });
    await callback(rawBody, 'f'.repeat(64)).expect(401); // wrong signature
    // Even a correct signature is not enough when the gateway says otherwise.
    await callback(rawBody, hmac(rawBody, env.VINTPAY_WEBHOOK_SECRET)).expect(409);
    expect((await orderOf(orderNumber)).paymentStatus).toBe('INITIATED');
    expect(await prisma.paymentEvent.count({ where: { callbackStatus: 'REJECTED' } })).toBe(2);
  });

  test('a session that is too old times out', async () => {
    const { orderNumber, token } = await startVintPay();
    await prisma.gatewayTransaction.update({ where: { sessionToken: token }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const { body } = await request(app).get(`/api/vintpay/sessions/${token}`).expect(200);
    expect(body.data.status).toBe('EXPIRED');
    expect((await orderOf(orderNumber)).paymentStatus).toBe('TIMED_OUT');
    await choose(token, 'SUCCESS').expect(409);
  });

  test('money for an order that was cancelled meanwhile becomes a refund', async () => {
    const { orderNumber, token } = await startVintPay();
    await choose(token, 'PENDING');
    await customer.post(`/api/orders/${orderNumber}/cancel`).send({}).expect(200);
    await choose(token, 'SUCCESS').expect(200);
    const order = await orderOf(orderNumber);
    expect(order).toMatchObject({ status: 'CANCELLED', paymentStatus: 'REFUND_DUE' });
    await sales.post(`/api/sales/payments/${order.payments[0].id}/refund`).send({ note: 'Returned by bank transfer' }).expect(200);
    expect((await orderOf(orderNumber)).paymentStatus).toBe('REFUNDED');
  });

  test('VINT Pay can be switched off', async () => {
    await prisma.systemSetting.create({ data: { key: 'vintpay.enabled', value: 'false' } });
    const response = await placeOrder(customer, shop.wine.id, { paymentMethod: 'VINT_PAY' });
    expect(response.status).toBe(400);
    expect(await prisma.order.count()).toBe(0);
  });
});

describe('Bank transfer', () => {
  test('upload, reject, upload again and approve', async () => {
    const { orderNumber } = (await placeOrder(customer, shop.wine.id, { paymentMethod: 'BANK_TRANSFER' })).body.data;
    const upload = (buffer) => customer.post(`/api/orders/${orderNumber}/slip`).attach('slip', buffer, 'slip.png');
    const confirm = () => sales.put(`/api/sales/orders/${orderNumber}/status`).send({ status: 'CONFIRMED' });

    expect((await confirm()).body.error.code).toBe('PAYMENT_REQUIRED');
    await upload(Buffer.from('not an image')).expect(400);
    await upload(PNG).expect(200);
    const { id } = (await orderOf(orderNumber)).payments[0];

    // Private: staff only, never the public uploads address.
    await customer.get(`/api/sales/payments/${id}/slip`).expect(403);
    await sales.get(`/api/sales/payments/${id}/slip`).expect(200).expect('Content-Type', /png/);

    const review = (body) => sales.post(`/api/sales/payments/${id}/review`).send(body);
    await review({ approve: false }).expect(400); // reason is missing
    await review({ approve: false, reason: 'The photo is not clear' }).expect(200);
    const seen = await customer.get(`/api/orders/${orderNumber}`).expect(200);
    expect(seen.body.data.payments[0].rejectionReason).toBe('The photo is not clear');

    await upload(PNG).expect(200);
    await review({ approve: true }).expect(200);
    await review({ approve: true }).expect(409); // already verified
    await confirm().expect(200);
    const order = await orderOf(orderNumber);
    expect(order).toMatchObject({ status: 'CONFIRMED', paymentStatus: 'PAID' });
    expect(order.payments[0].verifiedById).toBe(sales.user.id);
  });
});
