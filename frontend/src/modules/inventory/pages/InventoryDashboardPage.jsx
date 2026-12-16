import { useState } from 'react';
import { Link } from 'react-router';
import { Boxes, CircleCheck, PackagePlus, PackageX, TriangleAlert, Wine } from 'lucide-react';
import { useAuth } from '../../../app/auth.jsx';
import { useApi, useTitle } from '../../../app/hooks.js';
import { STOCK_STATUS } from '../../../lib/status.js';
import { count, plural } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Card, DashboardHeader, StatTile, StatusBadge } from '../../../components/display.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';
import { MOVEMENT_COLUMNS } from '../components/movements.jsx';
import { ReceiptForm } from '../components/StockForms.jsx';

export default function InventoryDashboardPage() {
  useTitle('Inventory dashboard');
  const { can } = useAuth();
  const result = useApi('/inventory/dashboard');
  const [receiving, setReceiving] = useState(null);
  const alertColumns = [
    { label: 'Product', full: true, render: (row) => <span className="font-semibold">{row.name}</span> },
    { label: 'Available', number: true, render: (row) => row.available },
    { label: 'Reorder at', number: true, render: (row) => row.reorderLevel },
    { label: 'Status', render: (row) => <StatusBadge map={STOCK_STATUS} value={row.status} /> },
    { label: '', full: true, render: (row) => can('stock.manage') && <Button size="sm" variant="ghost" onClick={() => setReceiving(row.id)}>Receive stock</Button> },
  ];
  return (
    <>
      <DashboardHeader image="home" position="50% 47%" title="Inventory dashboard">
        {can('stock.manage') && <Button icon={PackagePlus} onClick={() => setReceiving('')}>Receive stock</Button>}
      </DashboardHeader>
      <Loaded {...result}>
        {({ totals, alerts, recentMovements }) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile icon={PackageX} label="Out of stock" value={totals.outOfStock} tone={totals.outOfStock ? 'danger' : undefined} to="/staff/inventory/stock?status=OUT_OF_STOCK" />
              <StatTile icon={TriangleAlert} label="Low stock" value={totals.lowStock} tone={totals.lowStock ? 'warning' : undefined} to="/staff/inventory/stock?status=LOW_STOCK" />
              <StatTile icon={Boxes} label="Items on hand" value={count(totals.onHand)} note={`${count(totals.reserved)} reserved for orders`} to="/staff/inventory/stock" />
              <StatTile icon={Wine} label="Active products" value={totals.products} note={plural(totals.suppliers, 'active supplier')} />
            </div>
            <Card flush title="Reorder soon">
              <DataTable caption="Products to reorder" columns={alertColumns} rows={alerts} empty={<EmptyState icon={CircleCheck} title="Enough stock" message="No product has reached its reorder level." />} />
            </Card>
            <Card flush title="Latest stock movements" action={<Link to="/staff/inventory/movements" className="link text-sm">All movements</Link>}>
              <DataTable caption="Latest stock movements" columns={MOVEMENT_COLUMNS} rows={recentMovements} empty={<EmptyState title="No movements yet" />} />
            </Card>
          </div>
        )}
      </Loaded>
      <Modal open={receiving !== null} title="Receive stock" onClose={() => setReceiving(null)}>
        <ReceiptForm productId={receiving ?? ''} onDone={() => { setReceiving(null); result.reload(); }} />
      </Modal>
    </>
  );
}
