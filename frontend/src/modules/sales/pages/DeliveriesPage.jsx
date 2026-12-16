import { useState } from 'react';
import { Truck } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { dateTime } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Card, PageHeader, Tabs } from '../../../components/display.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';
import { ORDER_COLUMNS } from '../components/columns.jsx';
import { CourierForm } from '../components/OrderActions.jsx';

const TABS = [{ value: 'PACKED', label: 'Ready to dispatch' }, { value: 'DISPATCHED', label: 'On the way' }, { value: 'DELIVERED', label: 'Delivered' }];

export default function DeliveriesPage() {
  useTitle('Deliveries');
  const { can } = useAuth();
  const { success, error, confirm } = useFeedback();
  const [filters, setFilters] = useFilters({ status: 'PACKED' });
  const result = useApi(`/sales/orders${query(filters)}`);
  const [editing, setEditing] = useState(null);

  const deliver = async (order) => {
    if (!await confirm({ title: 'Was the order delivered?', message: `Order ${order.orderNumber} for ${order.recipientName}.`, action: 'Yes, delivered' })) return;
    try { await api.put(`/sales/orders/${order.orderNumber}/status`, { status: 'DELIVERED' }); success('The order is delivered.'); result.reload(); } catch (problem) { error(problem); }
  };
  const columns = [
    ORDER_COLUMNS.number, ORDER_COLUMNS.customer,
    { label: 'Phone', render: (order) => order.phone },
    ORDER_COLUMNS.place,
    ...(filters.status === 'PACKED' ? [ORDER_COLUMNS.payment] : [
      { label: 'Courier', render: (order) => order.delivery?.courierName ?? '-' },
      { label: 'Tracking number', render: (order) => order.delivery?.trackingNumber ?? '-' },
      { label: filters.status === 'DELIVERED' ? 'Delivered' : 'Dispatched', render: (order) => dateTime(filters.status === 'DELIVERED' ? order.delivery?.deliveredAt : order.delivery?.dispatchedAt) },
    ]),
    {
      label: '', full: true, render: (order) => (
        <div className="flex gap-1 md:justify-end">
          {order.status === 'PACKED' && can('orders.manage') && <Button size="sm" onClick={() => setEditing(order)}>Dispatch</Button>}
          {order.status === 'DISPATCHED' && can('deliveries.manage') && <Button size="sm" variant="ghost" onClick={() => setEditing(order)}>Edit</Button>}
          {order.status === 'DISPATCHED' && can('orders.manage') && <Button size="sm" variant="secondary" onClick={() => deliver(order)}>Delivered</Button>}
        </div>
      ),
    },
  ];
  return (
    <>
      <PageHeader title="Deliveries" description="Give packed orders to a courier and follow them until they arrive." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <Tabs label="Delivery stage" value={filters.status} options={TABS} onChange={(status) => setFilters({ status })} />
        <SearchBox label="Order number or customer" value={filters.search} onChange={(search) => setFilters({ search })} />
      </div>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Deliveries" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} empty={<EmptyState icon={Truck} title="No orders at this stage" />} />}</Loaded></Card>
      <Modal open={Boolean(editing)} title={editing?.status === 'PACKED' ? `Dispatch ${editing.orderNumber}` : 'Delivery details'} onClose={() => setEditing(null)} size="sm"><CourierForm order={editing ?? {}} dispatch={editing?.status === 'PACKED'} onDone={() => { setEditing(null); result.reload(); }} /></Modal>
    </>
  );
}
