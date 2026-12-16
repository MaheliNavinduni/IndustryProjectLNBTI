import { Link } from 'react-router';
import { useAuth } from '../../../app/auth.jsx';
import { dateTime, words } from '../../../lib/format.js';
import { Badge } from '../../../components/display.jsx';

export const MOVEMENT = {
  RECEIPT: { label: 'Received', tone: 'success' },
  ADJUSTMENT: { label: 'Adjusted', tone: 'warning' },
  RESERVATION: { label: 'Reserved for order', tone: 'neutral' },
  RELEASE: { label: 'Reservation released', tone: 'neutral' },
  DEDUCTION: { label: 'Sold', tone: 'info' },
  RETURN: { label: 'Returned', tone: 'neutral' },
};

const signed = (number) => (number > 0 ? `+${number}` : String(number));

function Origin({ movement }) {
  const { can } = useAuth();
  const { order, supplier, reason, referenceNo, note } = movement;
  return (
    <span className="break-words">
      {order && (can('orders.view') ? <Link className="link" to={`/staff/sales/orders/${order.orderNumber}`}>{order.orderNumber}</Link> : `Order ${order.orderNumber}`)}
      {supplier && `${supplier.name}${referenceNo ? `, invoice ${referenceNo}` : ''}`}
      {reason && words(reason)}
      {note && <span className="block text-xs text-muted">{note}</span>}
    </span>
  );
}

export const MOVEMENT_COLUMNS = [
  { label: 'Time', render: (row) => dateTime(row.createdAt) },
  { label: 'Product', render: (row) => <span className="font-semibold">{row.product.name}</span> },
  { label: 'Movement', render: (row) => <Badge tone={MOVEMENT[row.type].tone}>{MOVEMENT[row.type].label}</Badge> },
  { label: 'On hand', number: true, render: (row) => (row.onHandChange ? <span className="font-bold">{signed(row.onHandChange)}</span> : '-') },
  { label: 'Reserved', number: true, render: (row) => (row.reservedChange ? signed(row.reservedChange) : '-') },
  { label: 'Left after', number: true, render: (row) => row.onHandAfter - row.reservedAfter },
  { label: 'Reason', render: (row) => <Origin movement={row} /> },
  { label: 'By', render: (row) => row.user?.name ?? 'System' },
];
