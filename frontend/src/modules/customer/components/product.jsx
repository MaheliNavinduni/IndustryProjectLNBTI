import { useState } from 'react';
import { Link } from 'react-router';
import { Minus, Plus, ShoppingBag, Wine } from 'lucide-react';
import { money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Badge, Stars } from '../../../components/display.jsx';
import { panelOf } from '../looks.js';
import { useStore } from '../store.jsx';

export const ProductImage = ({ product, className = '' }) =>
  (product.images[0]
    ? <img src={product.images[0].url} alt={product.images[0].altText ?? product.name} loading="lazy" className={`object-contain mix-blend-multiply ${className}`} />
    : <span className={`grid place-items-center text-faint ${className}`}><Wine size={40} strokeWidth={1.2} aria-hidden /><span className="sr-only">No picture of {product.name}</span></span>);

export const Price = ({ product, className = '' }) => (
  <p className={`font-serif font-bold text-burgundy ${className}`}>
    {money(product.price)}
    {product.promotion && <del className="ml-2 font-sans text-sm font-medium text-muted"><span className="sr-only">Before </span>{money(product.listPrice)}</del>}
  </p>
);

export function AddButton({ product, quantity, children = 'Add to cart', ...props }) {
  const { add } = useStore();
  const [busy, setBusy] = useState(false);
  const soldOut = product.stockStatus === 'OUT_OF_STOCK';
  const click = async () => {
    setBusy(true);
    await add(product, quantity);
    setBusy(false);
  };
  return <Button icon={ShoppingBag} busy={busy} disabled={soldOut} onClick={click} {...props}>{soldOut ? 'Out of stock' : children}</Button>;
}

export function ProductCard({ product }) {
  return (
    <article className="group flex flex-col">
      <Link to={`/shop/${product.slug}`} className={`relative grid h-84 place-items-center overflow-hidden rounded-md p-6 ${panelOf(product)}`}>
        <ProductImage product={product} className="h-72 w-full transition-transform duration-500 group-hover:scale-[1.04]" />
        <span className="absolute left-3 top-3 flex gap-1.5">
          {product.promotion && <Badge tone="danger">{product.promotion.name}</Badge>}
          {product.stockStatus === 'OUT_OF_STOCK' && <Badge>Out of stock</Badge>}
          {product.stockStatus === 'LOW_STOCK' && <Badge tone="warning">Only {product.available} left</Badge>}
        </span>
      </Link>
      <div className="flex grow flex-col pt-4">
        <h3 className="text-xl"><Link to={`/shop/${product.slug}`} className="hover:underline">{product.name}</Link></h3>
        <p className="mt-0.5 text-sm text-muted">{product.type}{product.volumeMl && `, ${product.volumeMl} ml`}{product.capacityMl && `, ${product.capacityMl} ml`}</p>
        {product.rating.count > 0 && <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted"><Stars value={product.rating.average} size={14} />({product.rating.count})</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3"><Price product={product} className="text-lg" /><AddButton product={product} size="sm" variant="secondary" icon={undefined} aria-label={`Add to cart: ${product.name}`}>Add to cart</AddButton></div>
      </div>
    </article>
  );
}

// On wide screens the photo fills the empty places in the last row.
const FILL = { 1: 'xl:col-span-3', 2: 'xl:col-span-2', 3: 'xl:col-span-1' };
export const ProductGrid = ({ products, invite = false }) => (
  <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
    {products.map((product) => <li key={product.id} className="grid"><ProductCard product={product} /></li>)}
    {invite && products.length > 4 && FILL[products.length % 4] && (
      <li className={`hidden xl:grid ${FILL[products.length % 4]}`}>
        <Link to="/contact" className="group relative flex min-h-84 items-end overflow-hidden rounded-md bg-ink text-on-dark">
          <img src="/images/site/contact.webp" alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
          <span className="absolute inset-0 bg-linear-to-r from-ink/85 via-ink/35 to-transparent" />
          <span className="relative max-w-sm p-8"><span className="block font-serif text-2xl font-bold leading-tight">Is it a gift?</span><span className="mt-2 block text-on-dark/90">Tell us who it is for and we will help you choose.</span><span className="mt-4 inline-block font-bold underline decoration-gold decoration-2 underline-offset-8">Write to us</span></span>
        </Link>
      </li>
    )}
  </ul>
);

export function Quantity({ value, max, onChange, disabled, name }) {
  const button = 'grid size-11 place-items-center text-burgundy hover:bg-burgundy/8 disabled:opacity-35';
  return (
    <div role="group" aria-label={`Quantity of ${name}`} className="inline-flex items-center rounded-sm border border-warm-gray-deep bg-white">
      <button type="button" className={button} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} aria-label="One less"><Minus size={16} /></button>
      <span aria-live="polite" className="w-9 text-center font-bold tabular-nums">{value}</span>
      <button type="button" className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label="One more"><Plus size={16} /></button>
    </div>
  );
}
