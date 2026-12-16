import { useState } from 'react';
import { Link } from 'react-router';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { useTitle } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { Button, IconButton } from '../../../components/Button.jsx';
import { Alert, EmptyState, Loaded } from '../../../components/states.jsx';
import { PageBanner } from '../components/PageBanner.jsx';
import { panelOf } from '../looks.js';
import { ProductImage, Quantity } from '../components/product.jsx';
import { useStore } from '../store.jsx';

function Line({ line }) {
  const { setQuantity, remove } = useStore();
  const [busy, setBusy] = useState(false);
  const { product, quantity, lineTotal, problem } = line;
  const act = async (action) => { setBusy(true); await action(); setBusy(false); };
  return (
    <li className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-5 gap-y-3 py-6 sm:grid-cols-[6rem_minmax(0,1fr)_auto]">
      <Link to={`/shop/${product.slug}`} className={`grid h-32 place-items-center rounded-sm p-2 max-sm:row-span-2 ${panelOf(product)}`}><ProductImage product={product} className="h-28 w-full" /></Link>
      <div>
        <h2 className="text-lg"><Link to={`/shop/${product.slug}`} className="hover:underline">{product.name}</Link></h2>
        <p className="text-sm text-muted">{money(product.price)} each{product.promotion && `, ${product.promotion.name}`}</p>
        {problem && <p className="mt-1.5 text-sm font-semibold text-danger">{problem}</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 max-sm:col-start-2 sm:flex-col sm:items-end">
        <p className="whitespace-nowrap font-bold tabular-nums">{money(lineTotal)}</p>
        <div className="flex items-center gap-1">
          <Quantity value={quantity} max={Math.max(1, Math.min(product.available, 100))} disabled={busy} name={product.name} onChange={(next) => act(() => setQuantity(product.id, next))} />
          <IconButton icon={Trash2} label={`Remove ${product.name}`} disabled={busy} onClick={() => act(() => remove(product))} />
        </div>
      </div>
    </li>
  );
}

export default function CartPage() {
  useTitle('Cart');
  const { cart } = useStore();
  return (
    <>
    <PageBanner slim title="Your cart" image="contact" position="50% 66%" />
    <div className="container-page py-8 lg:py-12">
      <Loaded {...cart}>
        {(data) => (data.items.length ? (
          <div className="mt-6 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <ul className="divide-y divide-line border-y border-line">{data.items.map((line) => <Line key={line.product.id} line={line} />)}</ul>
            <aside className="space-y-4 rounded-md bg-ivory p-6 lg:sticky lg:top-24">
              <div className="flex items-baseline justify-between"><span className="font-bold">Subtotal</span><span className="font-serif text-2xl font-bold text-burgundy">{money(data.subtotal)}</span></div>
              <p className="text-sm text-muted">Delivery and discount codes are added at checkout.</p>
              {data.canCheckout ? <Button to="/checkout" size="lg" className="w-full">Go to checkout</Button> : <Alert tone="warning">Change or remove the marked products before you continue.</Alert>}
              <Link to="/shop" className="link block text-center text-sm">Continue shopping</Link>
            </aside>
          </div>
        ) : <div className="grid items-center overflow-hidden rounded-lg bg-ivory md:grid-cols-2"><img src="/images/site/story-2.webp" alt="" className="h-64 w-full object-cover object-[50%_40%] md:h-[26rem]" /><EmptyState icon={ShoppingBag} title="Your cart is empty" message="Find a wine you like, and the glass that goes with it."><Button to="/shop">See all products</Button></EmptyState></div>)}
      </Loaded>
    </div>
    </>
  );
}
