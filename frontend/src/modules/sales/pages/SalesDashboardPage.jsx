import { Link } from 'react-router';
import { ClipboardCheck, CreditCard, Mail, Package, PackageCheck, ReceiptText, Truck, Undo2 } from 'lucide-react';
import { useApi, useTitle } from '../../../app/hooks.js';
import { DataTable } from '../../../components/DataTable.jsx';
import { Card, DashboardHeader, StatTile } from '../../../components/display.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';
import { ORDER_COLUMNS } from '../components/columns.jsx';

const C = ORDER_COLUMNS;
const orders = (filter) => `/staff/sales/orders?${filter}`;

export default function SalesDashboardPage() {
  useTitle('Sales dashboard');
  const result = useApi('/sales/dashboard');
  return (
    <>
      <DashboardHeader image="order" position="50% 72%" title="Sales dashboard" description="What needs your attention now." />
      <Loaded {...result}>
        {({ counts, recent }) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatTile icon={ReceiptText} label="Slips to check" value={counts.slipsToCheck} tone={counts.slipsToCheck ? 'warning' : undefined} to="/staff/sales/payments?status=SLIP_SUBMITTED" />
              <StatTile icon={ClipboardCheck} label="Ready to confirm" value={counts.toConfirm} note="Paid, or cash on delivery" to={orders('status=PENDING&paymentStatus=PAID,PENDING_COLLECTION')} />
              <StatTile icon={Package} label="To pack" value={counts.toPack} to={orders('status=CONFIRMED')} />
              <StatTile icon={PackageCheck} label="Ready to dispatch" value={counts.readyToDispatch} to="/staff/sales/deliveries" />
              <StatTile icon={Truck} label="On the way" value={counts.onTheWay} to="/staff/sales/deliveries?status=DISPATCHED" />
              <StatTile icon={CreditCard} label="Online payments to follow up" value={counts.onlineProblems} tone={counts.onlineProblems ? 'warning' : undefined} note="Failed, timed out or processing" to="/staff/sales/payments?method=VINT_PAY&status=PENDING,FAILED,TIMED_OUT" />
              <StatTile icon={Undo2} label="Refunds due" value={counts.refundsDue} tone={counts.refundsDue ? 'danger' : undefined} to="/staff/sales/payments?status=REFUND_DUE" />
              <StatTile icon={Mail} label="Unread enquiries" value={counts.enquiries} to="/staff/sales/enquiries" />
            </div>
            <Card flush title={`Newest orders (${counts.ordersToday} today)`} action={<Link to="/staff/sales/orders" className="link text-sm">All orders</Link>}>
              <DataTable caption="Newest orders" columns={[C.number, C.placed, C.customer, C.total, C.payment, C.status]} rows={recent} empty={<EmptyState title="No orders yet" />} />
            </Card>
          </div>
        )}
      </Loaded>
    </>
  );
}
