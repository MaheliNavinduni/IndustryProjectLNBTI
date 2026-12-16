import { useState } from 'react';
import { api, query } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useForm } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Badge, Card } from '../../../components/display.jsx';
import { Input } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { FormMessage, Loaded } from '../../../components/states.jsx';

function PriceForm({ product, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ price: String(product.price) }, async (values) => {
    await api.put(`/business/prices/${product.id}`, values);
    success(`The price of ${product.name} was saved.`);
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Price" prefix="LKR" inputMode="decimal" hint="New orders use this price. Existing orders keep their price." {...form.bind('price')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save price</Button></div>
    </form>
  );
}

export function PricesTab() {
  const [filters, setFilters] = useFilters();
  const { search, page } = filters;
  const result = useApi(`/business/prices${query({ search, page })}`);
  const [editing, setEditing] = useState(null);
  const columns = [
    { label: 'Product', full: true, render: (row) => <><span className="block font-bold">{row.name}</span><span className="text-xs text-muted">{row.sku}, {row.category}</span></> },
    { label: 'Price', number: true, render: (row) => money(row.price) },
    { label: 'Customers pay now', number: true, render: (row) => <span className="font-bold">{money(row.currentPrice)}</span> },
    { label: 'Promotion', render: (row) => (row.promotion ? <Badge tone="success">{row.promotion.name}</Badge> : '-') },
    { label: '', full: true, render: (row) => <div className="md:text-right"><Button size="sm" variant="ghost" onClick={() => setEditing(row)}>Change price</Button></div> },
  ];
  return (
    <>
      <FilterBar><SearchBox label="Search by name or SKU" value={search} onChange={(value) => setFilters({ search: value })} /></FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Prices" columns={columns} rows={rows} meta={meta} onPage={(next) => setFilters({ page: next })} />}</Loaded></Card>
      <Modal open={Boolean(editing)} title={`Price of ${editing?.name}`} onClose={() => setEditing(null)} size="sm"><PriceForm product={editing} onDone={() => { setEditing(null); result.reload(); }} /></Modal>
    </>
  );
}
