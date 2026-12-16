import { Link } from 'react-router';
import { ShoppingBag } from 'lucide-react';
import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { date, money } from '../../../lib/format.js';
import { ORDER_STATUS, PAYMENT_STATUS } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { Pagination, StatusBadge } from '../../../components/display.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';
import { ProductImage } from '../components/product.jsx';

export default function OrdersPage() {
  useTitle('My orders');
  const [filters, setFilters] = useFilters();
  const result = useApi(`/orders${query(filters)}`);
  return (
    <Loaded {...result}>
      {(orders, meta) => (orders.length ? (
        <>
          <ul className="space-y-4">
            {orders.map((order) => (
              <li key={order.orderNumber}>
                <Link to={`/account/orders/${order.orderNumber}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-md border border-line bg-white p-5 hover:border-line-strong">
                  <span className="flex -space-x-3">{order.items.slice(0, 3).map((item) => <span key={item.productName} className="grid size-14 place-items-center rounded-full border-2 border-white bg-cream-deep p-2"><ProductImage product={{ ...item.product, name: item.productName }} className="max-h-10" /></span>)}</span>
                  <span className="min-w-0 grow"><span className="block font-bold text-burgundy">{order.orderNumber}</span><span className="block truncate text-sm text-muted">{order.items.map((item) => `${item.quantity} × ${item.productName}`).join(', ')}</span><span className="text-sm text-muted">{date(order.createdAt)}</span></span>
                  <span className="flex flex-wrap items-center gap-2"><StatusBadge map={ORDER_STATUS} value={order.status} />{order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && <StatusBadge map={PAYMENT_STATUS} value={order.paymentStatus} />}</span>
                  <span className="font-bold tabular-nums">{money(order.totalAmount)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {meta.totalPages > 1 && <div className="mt-6"><Pagination meta={meta} onPage={(page) => setFilters({ page })} /></div>}
        </>
      ) : <div className="grid items-center overflow-hidden rounded-lg bg-ivory md:grid-cols-2"><img src="/images/site/legacy.webp" alt="" className="h-64 w-full object-cover object-[50%_45%] md:h-[26rem]" /><EmptyState icon={ShoppingBag} title="No orders yet" message="Your orders and their delivery will appear here."><Button to="/shop">See all products</Button></EmptyState></div>)}
    </Loaded>
  );
}
