import { Link, useParams } from 'react-router';
import { CircleCheck } from 'lucide-react';
import { useApi, useTitle } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Card } from '../../../components/display.jsx';
import { Loaded } from '../../../components/states.jsx';
import { BankTransfer } from '../components/payment.jsx';

export default function OrderPlacedPage() {
  useTitle('Order placed');
  const { orderNumber } = useParams();
  const result = useApi(`/orders/${orderNumber}`);
  return (
    <div className="container-page grid items-start gap-12 py-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:py-16">
      <Loaded {...result}>
        {(order) => (
          <>
            <CircleCheck size={44} strokeWidth={1.4} aria-hidden className="text-success" />
            <h1 className="mt-4 text-4xl">Thank you for your order</h1>
            <p className="mt-3 text-lg text-muted">Your order number is <strong className="text-body">{order.orderNumber}</strong>. The items are reserved for you.</p>
            <div className="mt-8">
              {order.paymentMethod === 'BANK_TRANSFER' ? <Card title={`Transfer ${money(order.totalAmount)}`}><BankTransfer order={order} onDone={result.reload} /></Card>
                : order.paymentMethod === 'COD' ? <Card title="What happens next"><p>We will confirm the order and pack it. Please have {money(order.totalAmount)} in cash ready when the courier arrives.</p></Card>
                  : <Card title="Payment"><p>See the state of your online payment on the <Link className="link" to={`/account/orders/${order.orderNumber}`}>order page</Link>.</p></Card>}
            </div>
            <div className="mt-8 flex flex-wrap gap-3"><Button to={`/account/orders/${order.orderNumber}`}>Follow this order</Button><Button variant="secondary" to="/shop">Continue shopping</Button></div>
          </>
        )}
      </Loaded>
      <img src="/images/site/story-2.webp" alt="" className="hidden aspect-[4/5] w-full rounded-lg object-cover lg:block" />
    </div>
  );
}
