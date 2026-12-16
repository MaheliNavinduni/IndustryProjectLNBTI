import { Link } from 'react-router';
import { dateTime, money } from '../../../lib/format.js';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from '../../../lib/status.js';
import { StatusBadge } from '../../../components/display.jsx';

export const orderLink = (orderNumber) => <Link to={`/staff/sales/orders/${orderNumber}`} className="link whitespace-nowrap">{orderNumber}</Link>;

export const ORDER_COLUMNS = {
  number: { label: 'Order', render: (order) => orderLink(order.orderNumber) },
  placed: { label: 'Placed', render: (order) => dateTime(order.createdAt) },
  customer: { label: 'Customer', render: (order) => order.recipientName },
  place: { label: 'Deliver to', render: (order) => `${order.city}, ${order.district}` },
  total: { label: 'Total', number: true, render: (order) => money(order.totalAmount) },
  method: { label: 'Method', render: (order) => PAYMENT_METHOD[order.paymentMethod].label },
  payment: { label: 'Payment', render: (order) => <StatusBadge map={PAYMENT_STATUS} value={order.paymentStatus} /> },
  status: { label: 'Order status', render: (order) => <StatusBadge map={ORDER_STATUS} value={order.status} /> },
};
