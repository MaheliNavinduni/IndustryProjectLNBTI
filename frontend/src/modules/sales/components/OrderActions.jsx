import { useState } from 'react';
import { api } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useFeedback } from '../../../app/feedback.jsx';
import { useForm } from '../../../app/hooks.js';
import { ORDER_STATUS } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { Input, Textarea } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { Alert, FormMessage } from '../../../components/states.jsx';

const NEXT = { CONFIRMED: 'Confirm order', PACKED: 'Mark as packed', DISPATCHED: 'Dispatch', DELIVERED: 'Mark as delivered' };

/** Courier and tracking number, for dispatching and for later corrections. */
export function CourierForm({ order, dispatch = false, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ courierName: order.delivery?.courierName ?? '', trackingNumber: order.delivery?.trackingNumber ?? '', note: order.delivery?.note ?? '' }, async (values) => {
    if (dispatch) await api.put(`/sales/orders/${order.orderNumber}/status`, { status: 'DISPATCHED', ...values });
    else await api.put(`/sales/orders/${order.orderNumber}/delivery`, values);
    success(dispatch ? 'The order is on its way.' : 'The delivery details were saved.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Courier" {...form.bind('courierName')} />
      <Input label="Tracking number" hint="The customer sees this number on the order page." {...form.bind('trackingNumber')} />
      <Textarea label="Note" optional rows={2} {...form.bind('note')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>{dispatch ? 'Dispatch order' : 'Save details'}</Button></div>
    </form>
  );
}

function EndOrderForm({ order, kind, onDone }) {
  const { success } = useFeedback();
  const cancel = kind === 'CANCELLED';
  const form = useForm({ reason: '' }, async (values) => {
    await api.post(`/sales/orders/${order.orderNumber}/${cancel ? 'cancel' : 'return'}`, values);
    success(cancel ? 'The order was cancelled.' : 'The return was recorded.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <Alert tone="warning">
        {cancel ? 'The items become available in the shop again.' : 'All items go back into stock. If something is damaged, the Inventory Manager must record the damage.'}
        {order.paymentStatus === 'PAID' && ' The payment will be marked as a refund that is due.'}
      </Alert>
      <FormMessage form={form} />
      <Textarea label="Reason" rows={3} hint="The customer sees this reason." {...form.bind('reason')} />
      <div className="flex justify-end"><Button type="submit" variant="danger" busy={form.busy}>{cancel ? 'Cancel order' : 'Record return'}</Button></div>
    </form>
  );
}

export function OrderActions({ order, onDone }) {
  const { can } = useAuth();
  const { success, error, confirm } = useFeedback();
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!can('orders.manage')) return null;
  const finish = () => { setDialog(null); onDone(); };
  const next = order.nextStatuses.find((status) => NEXT[status]);
  const waitsForPayment = next === 'CONFIRMED' && order.paymentMethod !== 'COD' && order.paymentStatus !== 'PAID';

  const advance = async () => {
    if (next === 'DISPATCHED') { setDialog('dispatch'); return; }
    if (next === 'DELIVERED' && !await confirm({ title: 'Was the order delivered?', message: 'Confirm only after the courier reports that the customer received it.', action: 'Yes, delivered' })) return;
    setBusy(true);
    try {
      await api.put(`/sales/orders/${order.orderNumber}/status`, { status: next });
      success(`Order ${order.orderNumber} is now ${ORDER_STATUS[next].label.toLowerCase()}.`);
      onDone();
    } catch (problem) { error(problem); } finally { setBusy(false); }
  };
  return (
    <>
      {order.nextStatuses.includes('CANCELLED') && <Button variant="ghost" onClick={() => setDialog('CANCELLED')}>Cancel order</Button>}
      {order.nextStatuses.includes('RETURNED') && <Button variant="ghost" onClick={() => setDialog('RETURNED')}>Record return</Button>}
      {next && <Button onClick={advance} busy={busy} disabled={waitsForPayment} title={waitsForPayment ? 'The payment must be verified first' : undefined}>{NEXT[next]}</Button>}
      <Modal open={dialog === 'dispatch'} title="Dispatch order" onClose={() => setDialog(null)} size="sm"><CourierForm order={order} dispatch onDone={finish} /></Modal>
      <Modal open={dialog === 'CANCELLED' || dialog === 'RETURNED'} title={dialog === 'RETURNED' ? 'Record a return' : 'Cancel this order?'} onClose={() => setDialog(null)} size="sm"><EndOrderForm order={order} kind={dialog} onDone={finish} /></Modal>
    </>
  );
}
