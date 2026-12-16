import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { api } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Card, Totals } from '../../../components/display.jsx';
import { Checkbox, Input, Select, Textarea } from '../../../components/fields.jsx';
import { Alert, FormMessage, Loaded, Loading } from '../../../components/states.jsx';
import { MethodChoice } from '../components/payment.jsx';
import { useStore } from '../store.jsx';

const fromAddress = (address) => ({
  recipientName: address.recipientName, phone: address.phone, addressLine1: address.line1, addressLine2: address.line2 ?? '', city: address.city, district: address.district,
});

/** The server calculates every total. This asks again when something changes. */
function useQuote(district, discountCode, version) {
  const [result, setResult] = useState({});
  const key = `${district}|${discountCode}|${version}`;
  useEffect(() => {
    let current = true;
    api.post('/checkout/quote', { district, discountCode }).then(
      (data) => current && setResult({ key, data }),
      (error) => current && setResult((old) => ({ key, data: old.data, error })),
    );
    return () => { current = false; };
  }, [key, district, discountCode]);
  return { ...result, loading: result.key !== key };
}

function DiscountCode({ applied, error, onApply }) {
  const [code, setCode] = useState(applied);
  return (
    <div className="flex items-start gap-2">
      <Input label="Discount code" optional className="grow" value={code} error={error} onChange={(event) => setCode(event.target.value.toUpperCase())} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onApply(code.trim()); } }} />
      {applied && applied === code ? <Button variant="ghost" className="mt-7" onClick={() => { setCode(''); onApply(''); }}>Remove</Button> : <Button variant="secondary" className="mt-7" disabled={!code.trim()} onClick={() => onApply(code.trim())}>Apply</Button>}
    </div>
  );
}

function Checkout({ cart, addresses, onPlaced }) {
  const { user } = useAuth();
  const { site, cart: cartState } = useStore();
  const [code, setCode] = useState('');
  const [version, setVersion] = useState(0);
  const start = addresses[0] ? fromAddress(addresses[0]) : { recipientName: user.name, phone: user.phone ?? '', addressLine1: '', addressLine2: '', city: '', district: '' };
  // Kept outside the form because the delivery charge depends on it.
  const [district, setDistrict] = useState(start.district);
  const quote = useQuote(district, code, version);
  const form = useForm({ ...start, customerNote: '', paymentMethod: 'COD', saveAddress: !addresses.length, ageConfirmed: false }, async (values) => {
    try {
      const order = await api.post('/orders', { ...values, discountCode: quote.error ? '' : code, expectedTotal: quote.data.total });
      if (order.redirectUrl) { window.location.assign(order.redirectUrl); return; }
      onPlaced(order.orderNumber);
    } catch (error) {
      // Prices, stock or codes changed meanwhile: show the new numbers.
      if (error.status === 409 || error.code?.startsWith('DISCOUNT')) { setVersion((old) => old + 1); cartState.reload(); error.details = undefined; }
      throw error;
    }
  });
  const { values } = form;
  const fillFrom = (id) => {
    const address = fromAddress(addresses.find((item) => item.id === Number(id)));
    form.set(address);
    setDistrict(address.district);
  };
  const districts = (site?.deliveryCharges ?? []).map((row) => ({ value: row.district, label: `${row.district} (${money(row.fee)})` }));

  return (
    <form {...form.props} className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-6">
        <Card title="1. Delivery">
          <div className="space-y-4">
            {addresses.length > 1 && <Select label="Saved address" options={addresses.map((address) => ({ value: address.id, label: `${address.label}: ${address.line1}, ${address.city}` }))} onChange={(event) => fillFrom(event.target.value)} />}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Name of the receiver" autoComplete="name" {...form.bind('recipientName')} />
              <Input label="Phone" type="tel" autoComplete="tel" hint="The courier will call this number." {...form.bind('phone')} />
            </div>
            <Input label="Address" autoComplete="address-line1" {...form.bind('addressLine1')} />
            <Input label="Address, second line" optional autoComplete="address-line2" {...form.bind('addressLine2')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="City or town" autoComplete="address-level2" {...form.bind('city')} />
              <Select label="District" placeholder="Choose a district" options={districts} {...form.bind('district')} onChange={(event) => { form.set({ district: event.target.value }); setDistrict(event.target.value); }} />
            </div>
            <Textarea label="Message for us" optional rows={2} {...form.bind('customerNote')} />
            <Checkbox label="Save this address for next time" {...form.bindCheck('saveAddress')} />
          </div>
        </Card>
        <Card title="2. Payment"><MethodChoice value={values.paymentMethod} onChange={(paymentMethod) => form.set({ paymentMethod })} error={form.errors.paymentMethod} /></Card>
      </div>
      <aside className="space-y-5 rounded-md border border-line bg-ivory p-6 lg:sticky lg:top-24">
        <h2 className="text-xl">Your order</h2>
        <ul className="space-y-2 text-sm">{cart.items.map(({ product, quantity, lineTotal }) => <li key={product.id} className="flex justify-between gap-4"><span>{quantity} × {product.name}</span><span className="tabular-nums">{money(lineTotal)}</span></li>)}</ul>
        <DiscountCode applied={code} onApply={setCode} error={code && quote.error ? quote.error.message : undefined} />
        {quote.data ? <div className={quote.loading ? 'opacity-50' : ''}><Totals {...quote.data} /></div> : <Totals subtotal={cart.subtotal} total={cart.subtotal} />}
        {!code && quote.error && <Alert tone="danger">{quote.error.message}</Alert>}
        <Checkbox label="I confirm that I am 21 years or older." {...form.bindCheck('ageConfirmed')} />
        <FormMessage form={form} />
        <Button type="submit" size="lg" className="w-full" busy={form.busy} disabled={quote.loading || !quote.data}>{values.paymentMethod === 'VINT_PAY' ? 'Continue to VINT Pay' : 'Place order'}</Button>
        <p className="text-xs text-muted">You can cancel for free until we confirm the order.</p>
      </aside>
    </form>
  );
}

export default function CheckoutPage() {
  useTitle('Checkout');
  const { cart } = useStore();
  const navigate = useNavigate();
  const addresses = useApi('/account/addresses');
  const [placed, setPlaced] = useState(false);
  const finish = (orderNumber) => {
    setPlaced(true); // the cart is empty now, so this page must not send people back to it
    cart.reload();
    navigate(`/order-placed/${orderNumber}`, { replace: true });
  };
  if (placed) return <Loading label="Placing your order" className="min-h-[60dvh]" />;
  return (
    <div className="container-page py-10 lg:py-14">
      <h1 className="text-4xl">Checkout</h1>
      <Loaded {...cart}>
        {(data) => (data.canCheckout ? <Loaded {...addresses}>{(rows) => <Checkout cart={data} addresses={rows} onPlaced={finish} />}</Loaded> : <Navigate to="/cart" replace />)}
      </Loaded>
    </div>
  );
}
