// Paying, paying again and sending a bank slip. Used on the checkout, the
// order page and the page after placing an order.
import { useState } from 'react';
import { Banknote, CreditCard, Landmark } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Details } from '../../../components/display.jsx';
import { FileInput } from '../../../components/fields.jsx';
import { Alert } from '../../../components/states.jsx';

const METHODS = [
  { value: 'COD', icon: Banknote, title: 'Cash on delivery', text: 'Pay the courier when your order arrives.' },
  { value: 'BANK_TRANSFER', icon: Landmark, title: 'Bank transfer', text: 'Transfer the money, then upload a photo of the slip.' },
  { value: 'VINT_PAY', icon: CreditCard, title: 'VINT Pay sandbox', text: 'A test of online payment. No real money is taken and no card is needed.' },
];

export function MethodChoice({ value, onChange, error }) {
  const { data: options } = useApi('/payments/options');
  const methods = METHODS.filter((method) => method.value !== 'VINT_PAY' || options?.vintPayEnabled);
  return (
    <fieldset>
      <legend className="sr-only">Payment method</legend>
      <div className="space-y-3">
        {methods.map(({ value: method, icon: Icon, title, text }) => (
          <label key={method} className={`flex cursor-pointer items-start gap-4 rounded-md border bg-white p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-burgundy-bright ${value === method ? 'border-burgundy ring-1 ring-burgundy' : 'border-warm-gray-deep hover:border-line-strong'}`}>
            <input type="radio" name="paymentMethod" value={method} checked={value === method} onChange={() => onChange(method)} className="mt-1 size-4.5 accent-burgundy" />
            <span className="grow"><span className="block font-bold">{title}</span><span className="text-sm text-muted">{text}</span></span>
            <Icon size={22} aria-hidden className="mt-0.5 shrink-0 text-burgundy-bright" strokeWidth={1.6} />
          </label>
        ))}
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-danger">{error}</p>}
      {value === 'BANK_TRANSFER' && options && !options.bank.ready && <Alert tone="warning" className="mt-3">VINT Wine has not added its bank account yet. You can place the order, but please wait for the account details before you transfer money.</Alert>}
    </fieldset>
  );
}

/** Bank details and the upload of the payment slip. */
export function BankTransfer({ order, onDone }) {
  const { success } = useFeedback();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [payment] = order.payments;
  const { bank } = order;

  const upload = async (file) => {
    setProblem('');
    if (file.size > 5 * 1024 * 1024) { setProblem('This photo is larger than 5 MB. Please choose a smaller one.'); return; }
    setBusy(true);
    try {
      const body = new FormData();
      body.append('slip', file);
      const { message } = await api.post(`/orders/${order.orderNumber}/slip`, body);
      success(message);
      onDone();
    } catch (error) { setProblem(error.message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-5">
      {payment.status === 'REJECTED' && <Alert tone="danger" title="Your slip was not accepted">{payment.rejectionReason} Please upload a new photo.</Alert>}
      {payment.status === 'SLIP_SUBMITTED' && <Alert tone="success" title="We received your slip">Our team is checking it. You can replace the photo until then.</Alert>}
      {bank && (
        <>
          {!bank.ready && <Alert tone="warning" title="Do not transfer money yet">The bank account of VINT Wine is not set up. The lines below are placeholders.</Alert>}
          <Details className="rounded-md bg-ivory p-5 sm:grid-cols-2" items={[['Bank', bank.bankName], ['Branch', bank.branch], ['Account name', bank.accountName], ['Account number', bank.accountNumber], ['Amount', money(order.totalAmount)], ['Payment reference', order.orderNumber]]} />
          <p className="text-sm text-muted">{bank.instructions}</p>
        </>
      )}
      {order.canUploadSlip && <FileInput label={busy ? 'Uploading' : 'Upload a photo of the slip'} hint="JPG, PNG or WebP, up to 5 MB" accept="image/jpeg,image/png,image/webp" onFile={upload} disabled={busy} error={problem} />}
    </div>
  );
}

/** A second try after a failed payment, with the same or another method. */
export function PayAgain({ order, onDone }) {
  const { success, error } = useFeedback();
  const [method, setMethod] = useState(order.paymentMethod);
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    setBusy(true);
    try {
      const { redirectUrl } = await api.post(`/orders/${order.orderNumber}/payments`, { method });
      if (redirectUrl) { window.location.assign(redirectUrl); return; }
      success('The payment method was changed.');
      onDone();
    } catch (problem) { error(problem); }
    setBusy(false);
  };
  const same = method === order.paymentMethod && method !== 'VINT_PAY';
  return (
    <div className="space-y-4">
      <MethodChoice value={method} onChange={setMethod} />
      <Button onClick={pay} busy={busy} disabled={same}>{method === 'VINT_PAY' ? `Pay ${money(order.totalAmount)}` : 'Use this method'}</Button>
    </div>
  );
}
