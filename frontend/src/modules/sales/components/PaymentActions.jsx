// The buttons that belong to the state of a payment, used in the payment list
// and on the order page.
import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useFeedback } from '../../../app/feedback.jsx';
import { useForm } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { PAYMENT_STATUS } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { Textarea } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { Alert, FormMessage } from '../../../components/states.jsx';

const slipUrl = (payment) => `/api/sales/payments/${payment.id}/slip`;

function SlipReview({ payment, onDone }) {
  const { success } = useFeedback();
  const { can } = useAuth();
  const [unreadable, setUnreadable] = useState(false);
  const form = useForm({ reason: '' }, async ({ reason }) => {
    await api.post(`/sales/payments/${payment.id}/review`, { approve: false, reason });
    success('The slip was rejected. The customer can upload a new one.');
    onDone();
  });
  const approve = useForm({}, async () => {
    await api.post(`/sales/payments/${payment.id}/review`, { approve: true });
    success('The payment was verified.');
    onDone();
  });
  const open = payment.status === 'SLIP_SUBMITTED' && can('payments.verify');
  return (
    <div className="space-y-4">
      <p>The order total is <strong>{money(payment.amount)}</strong>. Check the amount, the date and the reference against the bank account.</p>
      {unreadable ? <Alert tone="info">This slip cannot be shown here. Open it in a new tab.</Alert>
        : <img src={slipUrl(payment)} alt="The payment slip that the customer uploaded" onError={() => setUnreadable(true)} className="mx-auto max-h-[50dvh] rounded-sm border border-line" />}
      <p><a href={slipUrl(payment)} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1.5 text-sm">Open in a new tab<ExternalLink size={14} aria-hidden /></a></p>
      {open && (
        <>
          <FormMessage form={approve} />
          <Button className="w-full" busy={approve.busy} onClick={approve.submit}>The money arrived, approve</Button>
          <form {...form.props} className="space-y-3 border-t border-line pt-4">
            <FormMessage form={form} />
            <Textarea label="Or reject it with a reason" rows={2} hint="The customer will read this reason." {...form.bind('reason')} />
            <Button type="submit" variant="secondary" busy={form.busy}>Reject slip</Button>
          </form>
        </>
      )}
    </div>
  );
}

function RefundForm({ payment, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ note: '' }, async (values) => {
    await api.post(`/sales/payments/${payment.id}/refund`, values);
    success('The refund was recorded.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <Alert tone="info">This page does not move money. Return {money(payment.amount)} to the customer first, then record here how you did it.</Alert>
      <FormMessage form={form} />
      <Textarea label="How was the money returned?" rows={3} {...form.bind('note')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Record the refund</Button></div>
    </form>
  );
}

export function PaymentActions({ payment, orderStatus, onDone }) {
  const { can } = useAuth();
  const { confirm, success, error } = useFeedback();
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const finish = () => { setDialog(null); onDone(); };

  const act = async (action) => {
    setBusy(true);
    try { success(await action()); onDone(); } catch (problem) { error(problem); } finally { setBusy(false); }
  };
  const collect = async () => {
    const yes = await confirm({ title: 'Was the money collected?', message: `Confirm that the courier handed over ${money(payment.amount)} in cash.`, action: 'Yes, collected' });
    if (yes) act(async () => { await api.post(`/sales/payments/${payment.id}/collect`); return 'The payment was recorded.'; });
  };
  const recheck = () => act(async () => {
    const { status, changed } = await api.post(`/sales/payments/${payment.id}/recheck`);
    return changed ? `VINT Pay reports a new state: ${PAYMENT_STATUS[status].label}.` : `No change. VINT Pay still reports: ${PAYMENT_STATUS[status].label}.`;
  });

  const verify = can('payments.verify');
  return (
    <div className="flex flex-wrap gap-1">
      {payment.hasSlip && <Button size="sm" variant={payment.status === 'SLIP_SUBMITTED' ? 'primary' : 'ghost'} onClick={() => setDialog('slip')}>{payment.status === 'SLIP_SUBMITTED' && verify ? 'Check slip' : 'View slip'}</Button>}
      {verify && payment.status === 'PENDING_COLLECTION' && ['DISPATCHED', 'DELIVERED'].includes(orderStatus) && <Button size="sm" variant="secondary" busy={busy} onClick={collect}>Cash collected</Button>}
      {verify && payment.status === 'REFUND_DUE' && <Button size="sm" variant="secondary" onClick={() => setDialog('refund')}>Record refund</Button>}
      {verify && payment.method === 'VINT_PAY' && ['INITIATED', 'PENDING'].includes(payment.status) && <Button size="sm" variant="ghost" busy={busy} onClick={recheck}>Ask VINT Pay</Button>}
      <Modal open={dialog === 'slip'} title="Payment slip" onClose={() => setDialog(null)}><SlipReview payment={payment} onDone={finish} /></Modal>
      <Modal open={dialog === 'refund'} title="Record a refund" onClose={() => setDialog(null)} size="sm"><RefundForm payment={payment} onDone={finish} /></Modal>
    </div>
  );
}
