import { Link } from 'react-router';
import { Check } from 'lucide-react';
import { dateTime, money } from '../../../lib/format.js';
import { Totals } from '../../../components/display.jsx';
import { ProductImage } from './product.jsx';

const STEPS = [['PENDING', 'Placed'], ['CONFIRMED', 'Confirmed'], ['PACKED', 'Packed'], ['DISPATCHED', 'On the way'], ['DELIVERED', 'Delivered']];

/** Shows how far an order has come, with the time of every stage. */
export function Progress({ order }) {
  const reached = Object.fromEntries(order.history.map((entry) => [entry.toStatus, entry.createdAt]));
  const current = STEPS.findLastIndex(([status]) => reached[status]);
  return (
    <ol className="grid gap-0 sm:grid-cols-5">
      {STEPS.map(([status, label], index) => {
        const done = Boolean(reached[status]);
        return (
          <li key={status} aria-current={index === current ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0 sm:flex-col sm:gap-2 sm:pb-0">
            {index > 0 && <span aria-hidden className={`absolute max-sm:-top-6 max-sm:left-3.5 max-sm:h-6 max-sm:w-0.5 sm:right-[calc(100%-0rem)] sm:top-3.5 sm:h-0.5 sm:w-[calc(100%-1.875rem)] ${done ? 'bg-burgundy' : 'bg-warm-gray-deep'}`} />}
            <span aria-hidden className={`z-1 grid size-7.5 shrink-0 place-items-center rounded-full border-2 ${done ? 'border-burgundy bg-burgundy text-on-dark' : 'border-warm-gray-deep bg-white'}`}>{done && <Check size={15} strokeWidth={3} />}</span>
            <span className="pr-2"><span className={`block text-sm font-bold ${done ? '' : 'text-muted'}`}>{label}{!done && <span className="sr-only"> (not yet)</span>}</span>{done && <span className="block text-xs text-muted">{dateTime(reached[status])}</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}

export const OrderItems = ({ order }) => (
  <>
    <ul className="divide-y divide-line">
      {order.items.map((item) => (
        <li key={item.id} className="flex items-center gap-4 py-3.5">
          <span className="grid size-16 shrink-0 place-items-center rounded-sm bg-cream-deep p-1.5"><ProductImage product={{ ...item.product, name: item.productName }} className="max-h-13 max-w-full" /></span>
          <div className="min-w-0 grow"><p className="font-bold">{item.product.isActive ? <Link to={`/shop/${item.product.slug}`} className="hover:underline">{item.productName}</Link> : item.productName}</p><p className="text-sm text-muted">{item.quantity} × {money(item.unitPrice)}</p></div>
          <p className="whitespace-nowrap font-bold tabular-nums">{money(item.lineTotal)}</p>
        </li>
      ))}
    </ul>
    <div className="ml-auto mt-4 max-w-xs"><Totals {...order} discountCode={order.discountCode?.code} total={order.totalAmount} /></div>
  </>
);
