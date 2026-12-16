import { Link, useParams } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useTitle } from '../../../app/hooks.js';
import { dateTime } from '../../../lib/format.js';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { Card, Details, StatusBadge } from '../../../components/display.jsx';
import { Alert, Loaded } from '../../../components/states.jsx';
import { BankTransfer, PayAgain } from '../components/payment.jsx';
import { OrderItems, Progress } from '../components/order.jsx';

function Order({ orderNumber }) {
  useTitle(`Order ${orderNumber}`);
  const { confirm, success, error } = useFeedback();
  const result = useApi(`/orders/${orderNumber}`);
  const { reload, setData } = result;

  const cancel = async () => {
    if (!await confirm({ title: 'Cancel this order?', message: 'The items go back to the shop. You cannot undo this.', action: 'Cancel order', cancel: 'Keep order', danger: true })) return;
    try { setData(await api.post(`/orders/${orderNumber}/cancel`)); success('Your order was cancelled.'); } catch (problem) { error(problem); reload(); }
  };

  return (
    <Loaded {...result}>
      {(order) => {
        const [payment] = order.payments;
        const unpaid = ['FAILED', 'CANCELLED', 'TIMED_OUT', 'INITIATED'].includes(payment.status);
        const ended = order.status === 'CANCELLED' || order.status === 'RETURNED';
        return (
          <div className="space-y-6">
            <div>
              <Link to="/account" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-burgundy"><ChevronLeft size={16} aria-hidden />All orders</Link>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-2xl">Order {order.orderNumber}</h2><p className="mt-1 text-muted">Placed {dateTime(order.createdAt)}</p></div>
                <div className="flex flex-wrap items-center gap-2"><StatusBadge map={ORDER_STATUS} value={order.status} /><StatusBadge map={PAYMENT_STATUS} value={order.paymentStatus} />{order.canCancel && <Button variant="ghost" size="sm" onClick={cancel}>Cancel order</Button>}</div>
              </div>
            </div>
            {ended ? <Alert tone="warning" title={order.status === 'RETURNED' ? 'This order was returned' : 'This order was cancelled'}>{order.returnReason ?? order.cancelReason}{order.paymentStatus === 'REFUND_DUE' && ' We will return your payment.'}</Alert> : <Card><Progress order={order} /></Card>}
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <div className="space-y-6">
                {(order.canUploadSlip || order.bank) && <Card title="Pay by bank transfer"><BankTransfer order={order} onDone={reload} /></Card>}
                {order.canPayAgain && unpaid && <Card title="Finish your payment"><PayAgain key={payment.transactionRef} order={order} onDone={reload} /></Card>}
                <Card title="Items"><OrderItems order={order} /></Card>
                {order.canPayAgain && !unpaid && <details className="rounded-md border border-line bg-white p-5 sm:p-6"><summary className="font-bold text-burgundy">Change the payment method</summary><div className="mt-5"><PayAgain key={payment.transactionRef} order={order} onDone={reload} /></div></details>}
              </div>
              <div className="space-y-6">
                {order.delivery && <Card title="Delivery"><Details items={[['Courier', order.delivery.courierName], ['Tracking number', order.delivery.trackingNumber], ['Delivered', order.delivery.deliveredAt && dateTime(order.delivery.deliveredAt)]]} /></Card>}
                <Card title="Deliver to"><Details items={[['Name', order.recipientName], ['Phone', order.phone], ['Address', [order.addressLine1, order.addressLine2, order.city, order.district].filter(Boolean).join(', ')], ['Your message', order.customerNote]]} /></Card>
                <Card title="Payments">
                  <ul className="space-y-4">{order.payments.map((item) => <li key={item.transactionRef} className="border-t border-line pt-4 text-sm first:border-0 first:pt-0"><div className="flex flex-wrap justify-between gap-2"><span className="font-bold">{PAYMENT_METHOD[item.method].label}</span><StatusBadge map={PAYMENT_STATUS} value={item.status} /></div><p className="mt-1 break-all text-muted">{item.transactionRef}</p><p className="text-muted">{dateTime(item.paidAt ?? item.createdAt)}</p>{item.failureReason && <p className="mt-1">{item.failureReason}</p>}</li>)}</ul>
                </Card>
                {order.status === 'DELIVERED' && <Card title="How was it?"><p className="mb-4 text-muted">Your review helps other customers.</p><Button variant="secondary" to="/account/reviews">Write a review</Button></Card>}
              </div>
            </div>
          </div>
        );
      }}
    </Loaded>
  );
}

export default function OrderPage() {
  const { orderNumber } = useParams();
  return <Order key={orderNumber} orderNumber={orderNumber} />;
}
