import { useState } from 'react';
import { useParams } from 'react-router';
import { FileText, PackageCheck } from 'lucide-react';
import { useAuth } from '../../../app/auth.jsx';
import { useApi, useTitle } from '../../../app/hooks.js';
import { dateTime, money, words } from '../../../lib/format.js';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { Card, Details, PageHeader, StatusBadge, Thumb, Totals } from '../../../components/display.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { Alert, Loaded } from '../../../components/states.jsx';
import { CourierForm, OrderActions } from '../components/OrderActions.jsx';
import { PaymentActions } from '../components/PaymentActions.jsx';

const Items = ({ order }) => (
  <Card title="Items">
    <ul className="mb-5 divide-y divide-line">
      {order.items.map((item) => (
        <li key={item.id} className="flex items-center gap-4 py-3">
          <Thumb image={item.product.images[0]} />
          <div className="min-w-0 grow"><p className="font-bold">{item.productName}</p><p className="text-sm text-muted">{item.sku}, {money(item.unitPrice)} each{item.listPrice > item.unitPrice && ` (normally ${money(item.listPrice)})`}</p></div>
          <p className="whitespace-nowrap text-right"><span className="text-muted">{item.quantity} ×</span><span className="block font-bold tabular-nums">{money(item.lineTotal)}</span></p>
        </li>
      ))}
    </ul>
    <div className="ml-auto max-w-xs"><Totals {...order} discountCode={order.discountCode?.code} total={order.totalAmount} /></div>
  </Card>
);

function Payments({ order, onDone }) {
  return (
    <Card title="Payment attempts">
      <ul className="space-y-5">
        {order.payments.map((payment) => (
          <li key={payment.id} className="space-y-3 border-t border-line pt-4 first:border-0 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{PAYMENT_METHOD[payment.method].label}</p><StatusBadge map={PAYMENT_STATUS} value={payment.status} /></div>
            <Details
              className="sm:grid-cols-2"
              items={[
                ['Amount', money(payment.amount)], ['Started', dateTime(payment.createdAt)], ['Reference', payment.transactionRef],
                ['VINT Pay transaction', payment.gatewayTransaction?.id], ['Paid', payment.paidAt && dateTime(payment.paidAt)],
                ['Checked by', payment.verifiedBy?.name], ['Slip rejected because', payment.rejectionReason], ['Problem', payment.failureReason],
                ['Refund', payment.refundNote],
              ]}
            />
            <PaymentActions payment={payment} orderStatus={order.status} onDone={onDone} />
            {payment.events.length > 0 && (
              <details className="text-sm">
                <summary className="font-semibold text-muted">What happened ({payment.events.length})</summary>
                <ul className="mt-2 space-y-1.5 text-muted">{payment.events.map((event) => <li key={event.id}><span className="font-semibold text-body">{words(event.type)}</span>, {dateTime(event.createdAt)}{event.message && <span className="block break-words">{event.message}</span>}</li>)}</ul>
              </details>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

const History = ({ order }) => (
  <Card title="History">
    <ol className="space-y-4">
      {order.history.map((entry) => (
        <li key={entry.id} className="border-l-2 border-gold/60 pl-4 text-sm">
          <p className="font-bold">{ORDER_STATUS[entry.toStatus].label}</p>
          <p className="text-muted">{dateTime(entry.createdAt)}, {entry.user?.name ?? 'System'}</p>
          {entry.note && <p className="mt-0.5">{entry.note}</p>}
        </li>
      ))}
    </ol>
  </Card>
);

function Order({ orderNumber }) {
  useTitle(`Order ${orderNumber}`);
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const result = useApi(`/sales/orders/${orderNumber}`);
  const file = (name) => `/api/sales/orders/${orderNumber}/${name}`;
  return (
    <Loaded {...result}>
      {(order) => (
        <>
          <PageHeader back={{ to: '/staff/sales/orders', label: 'Orders' }} title={`Order ${order.orderNumber}`} description={<>Placed {dateTime(order.createdAt)} <span className="ml-2 inline-flex gap-1.5 align-middle"><StatusBadge map={ORDER_STATUS} value={order.status} /><StatusBadge map={PAYMENT_STATUS} value={order.paymentStatus} /></span></>}>
            <OrderActions order={order} onDone={result.reload} />
          </PageHeader>
          {order.status === 'PENDING' && order.paymentMethod !== 'COD' && order.paymentStatus !== 'PAID' && <Alert tone="info" className="mb-6">This order can be confirmed after the payment is verified.</Alert>}
          {(order.cancelReason || order.returnReason) && <Alert tone="warning" title={order.returnReason ? 'Returned' : 'Cancelled'} className="mb-6">{order.returnReason ?? order.cancelReason}</Alert>}
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="space-y-6"><Items order={order} /><Payments order={order} onDone={result.reload} /></div>
            <div className="space-y-6">
              <Card title="Deliver to">
                <Details items={[['Name', order.recipientName], ['Phone', <a key="phone" className="link" href={`tel:${order.phone}`}>{order.phone}</a>], ['Address', [order.addressLine1, order.addressLine2, order.city, order.district].filter(Boolean).join(', ')], ['Account', `${order.user.name}, ${order.user.email}`], ['Message from the customer', order.customerNote]]} />
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon={PackageCheck} href={file('packing-slip')} target="_blank" rel="noreferrer">Packing slip</Button>
                  <Button size="sm" variant="secondary" icon={FileText} href={file('invoice')} target="_blank" rel="noreferrer">Invoice</Button>
                </div>
              </Card>
              {order.delivery && (
                <Card title="Delivery" action={can('deliveries.manage') && order.status === 'DISPATCHED' && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit</Button>}>
                  <Details items={[['Courier', order.delivery.courierName], ['Tracking number', order.delivery.trackingNumber], ['Dispatched', order.delivery.dispatchedAt && dateTime(order.delivery.dispatchedAt)], ['Delivered', order.delivery.deliveredAt && dateTime(order.delivery.deliveredAt)], ['Note', order.delivery.note]]} />
                </Card>
              )}
              <History order={order} />
            </div>
          </div>
          <Modal open={editing} title="Delivery details" onClose={() => setEditing(false)} size="sm"><CourierForm order={order} onDone={() => { setEditing(false); result.reload(); }} /></Modal>
        </>
      )}
    </Loaded>
  );
}

export default function OrderPage() {
  const { orderNumber } = useParams();
  return <Order key={orderNumber} orderNumber={orderNumber} />;
}
