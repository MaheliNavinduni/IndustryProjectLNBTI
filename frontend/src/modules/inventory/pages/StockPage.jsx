import { useState } from 'react';
import { PackagePlus, SlidersHorizontal } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useForm, useTitle } from '../../../app/hooks.js';
import { STOCK_STATUS, optionsOf } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader, StatusBadge } from '../../../components/display.jsx';
import { Input, Select } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { FormMessage, Loaded } from '../../../components/states.jsx';
import { AdjustmentForm, ReceiptForm } from '../components/StockForms.jsx';

function ReorderForm({ product, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ reorderLevel: product.reorderLevel }, async (values) => {
    await api.put(`/inventory/stock/${product.id}/reorder-level`, values);
    success('The reorder level was saved.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Reorder level" type="number" min="0" hint={`You get a warning when ${product.name} reaches this number.`} {...form.bind('reorderLevel')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save level</Button></div>
    </form>
  );
}

const TITLES = { receipt: 'Receive stock', adjustment: 'Adjust stock', reorder: 'Change the reorder level' };

export default function StockPage() {
  useTitle('Stock levels');
  const { can } = useAuth();
  const [filters, setFilters] = useFilters();
  const result = useApi(`/inventory/stock${query(filters)}`);
  const { data: categories = [] } = useApi('/inventory/categories');
  const [dialog, setDialog] = useState(null); // { kind, product }
  const done = () => { setDialog(null); result.reload(); };
  const manage = can('stock.manage');

  const columns = [
    { label: 'Product', full: true, render: (row) => <span><span className="font-bold">{row.name}</span><span className="block text-xs text-muted">{row.sku}{!row.isActive && ', hidden from the shop'}</span></span> },
    { label: 'Category', render: (row) => row.category },
    { label: 'On hand', number: true, render: (row) => row.onHand },
    { label: 'Reserved', number: true, render: (row) => row.reserved },
    { label: 'Available', number: true, render: (row) => <span className="font-bold">{row.available}</span> },
    { label: 'Reorder at', number: true, render: (row) => (manage ? <button type="button" className="link tabular-nums" onClick={() => setDialog({ kind: 'reorder', product: row })} aria-label={`Change the reorder level of ${row.name}, now ${row.reorderLevel}`}>{row.reorderLevel}</button> : row.reorderLevel) },
    { label: 'Status', render: (row) => <StatusBadge map={STOCK_STATUS} value={row.status} /> },
    ...(manage ? [{
      label: '', full: true, render: (row) => (
        <div className="flex gap-1 md:justify-end">
          <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: 'receipt', product: row })}>Receive</Button>
          <Button size="sm" variant="ghost" onClick={() => setDialog({ kind: 'adjustment', product: row })}>Adjust</Button>
        </div>
      ),
    }] : []),
  ];
  return (
    <>
      <PageHeader title="Stock levels" description="Available is what customers can still order: the items on hand minus the items reserved for orders.">
        {manage && (
          <>
            <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setDialog({ kind: 'adjustment' })}>Adjust stock</Button>
            <Button icon={PackagePlus} onClick={() => setDialog({ kind: 'receipt' })}>Receive stock</Button>
          </>
        )}
      </PageHeader>
      <FilterBar>
        <SearchBox label="Search name or SKU" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Status" placeholder="All" options={optionsOf(STOCK_STATUS)} value={filters.status ?? ''} onChange={(event) => setFilters({ status: event.target.value })} />
        <Select label="Category" placeholder="All categories" options={categories.map((row) => ({ value: row.id, label: row.name }))} value={filters.categoryId ?? ''} onChange={(event) => setFilters({ categoryId: event.target.value })} />
        <Select label="Products" options={[{ value: '', label: 'In the shop' }, { value: 'true', label: 'Also hidden products' }]} value={filters.includeInactive ?? ''} onChange={(event) => setFilters({ includeInactive: event.target.value })} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Stock levels" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded></Card>
      <Modal open={Boolean(dialog)} title={TITLES[dialog?.kind]} onClose={() => setDialog(null)} size={dialog?.kind === 'reorder' ? 'sm' : 'md'}>
        {dialog?.kind === 'receipt' && <ReceiptForm productId={dialog.product?.id} onDone={done} />}
        {dialog?.kind === 'adjustment' && <AdjustmentForm productId={dialog.product?.id} onDone={done} />}
        {dialog?.kind === 'reorder' && <ReorderForm product={dialog.product} onDone={done} />}
      </Modal>
    </>
  );
}
