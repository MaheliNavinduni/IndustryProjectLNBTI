import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CircleCheck, CircleX, Clock } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useTitle } from '../../../app/hooks.js';
import { dateTime, money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Details } from '../../../components/display.jsx';
import { ErrorState, Loaded } from '../../../components/states.jsx';

const WAITING = { icon: Clock, tone: 'text-warning', title: 'Your payment is being processed', text: 'This page checks again by itself. You can also leave and look at the order later.' };
const VIEWS = {
  PAID: { icon: CircleCheck, tone: 'text-success', title: 'Payment received', text: 'Thank you. We will confirm and pack your order.' },
  PENDING: WAITING,
  INITIATED: { icon: Clock, tone: 'text-warning', title: 'The payment is not finished', text: 'You left the payment page before choosing a result. Your items are still reserved.' },
  FAILED: { icon: CircleX, tone: 'text-danger', title: 'The payment failed', text: 'No money was taken. Your items are still reserved, so you can try again.' },
  CANCELLED: { icon: CircleX, tone: 'text-danger', title: 'You cancelled the payment', text: 'No money was taken. Your items are still reserved, so you can try again.' },
  TIMED_OUT: { icon: CircleX, tone: 'text-danger', title: 'The payment took too long', text: 'No money was taken. Your items are still reserved, so you can try again.' },
  REFUND_DUE: { icon: Clock, tone: 'text-warning', title: 'A refund is due', text: 'The payment arrived after the order was cancelled. Our team will return it to you.' },
  REFUNDED: { icon: CircleCheck, tone: 'text-success', title: 'Refunded', text: 'This payment was returned to you.' },
};

function Result({ payment }) {
  const { error } = useFeedback();
  const [busy, setBusy] = useState(false);
  const { icon: Icon, tone, title, text } = VIEWS[payment.status] ?? WAITING;
  const retry = async () => {
    setBusy(true);
    try { window.location.assign((await api.post(`/orders/${payment.order.orderNumber}/payments`, { method: 'VINT_PAY' })).redirectUrl); } catch (problem) { error(problem); setBusy(false); }
  };
  return (
    <div role="status">
      <Icon size={46} strokeWidth={1.4} aria-hidden className={tone} />
      <h1 className="mt-4 text-4xl">{title}</h1>
      <p className="mt-3 text-lg text-muted">{text}</p>
      <Details className="mt-8 rounded-md border border-line bg-white p-6 sm:grid-cols-2" items={[['Order', payment.order.orderNumber], ['Amount', money(payment.amount)], ['Transaction', payment.transactionRef], ['VINT Pay reference', payment.gatewayTransactionId], ['Paid', payment.paidAt && dateTime(payment.paidAt)], ['Message', payment.message]]} />
      <div className="mt-8 flex flex-wrap gap-3">
        {payment.canRetry && <Button onClick={retry} busy={busy}>Pay again</Button>}
        {payment.sandboxUrl && <Button href={payment.sandboxUrl}>Finish it in the sandbox</Button>}
        <Button variant={payment.canRetry || payment.sandboxUrl ? 'secondary' : 'primary'} to={`/account/orders/${payment.order.orderNumber}`}>{payment.canRetry ? 'Choose another method' : 'See the order'}</Button>
      </div>
      <p className="mt-8 text-sm text-muted">VINT Pay is a sandbox for testing. No real money was moved.</p>
    </div>
  );
}

export default function PaymentResultPage() {
  useTitle('Payment');
  const [params] = useSearchParams();
  const reference = params.get('ref');
  const result = useApi(reference ? `/payments/${encodeURIComponent(reference)}/result` : null);
  const { data, reload } = result;
  const waiting = data?.status === 'PENDING';
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(reload, 5000);
    return () => clearInterval(timer);
  }, [waiting, reload]);
  return (
    <div className="container-page max-w-3xl py-12 lg:py-16">
      {reference ? <Loaded {...result} loading={result.loading && !data}>{(payment) => <Result payment={payment} />}</Loaded> : <ErrorState title="No payment was chosen" message="Open the order in your account to see its payment."><Button to="/account">My orders</Button></ErrorState>}
    </div>
  );
}
