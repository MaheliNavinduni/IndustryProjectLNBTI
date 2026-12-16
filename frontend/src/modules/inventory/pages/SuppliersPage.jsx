import { useState } from 'react';
import { Plus, Truck } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useForm, useTitle } from '../../../app/hooks.js';
import { date, money } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Badge, Card, Details, PageHeader } from '../../../components/display.jsx';
import { Checkbox, Input, Select, Textarea } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { EmptyState, FormMessage, Loaded } from '../../../components/states.jsx';

const FIELDS = ['name', 'contactPerson', 'phone', 'email', 'address', 'notes'];

function SupplierForm({ supplier, onDone }) {
  const { success } = useFeedback();
  const initial = { ...Object.fromEntries(FIELDS.map((name) => [name, supplier.name ? supplier[name] ?? '' : ''])), isActive: supplier.isActive ?? true };
  const form = useForm(initial, async (values) => {
    if (supplier.id) await api.put(`/inventory/suppliers/${supplier.id}`, values);
    else await api.post('/inventory/suppliers', values);
    success('The supplier was saved.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Supplier name" {...form.bind('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Contact person" optional {...form.bind('contactPerson')} />
        <Input label="Phone" optional type="tel" {...form.bind('phone')} />
      </div>
      <Input label="Email" optional type="email" {...form.bind('email')} />
      <Input label="Address" optional {...form.bind('address')} />
      <Textarea label="Notes" optional rows={3} {...form.bind('notes')} />
      <Checkbox label="Active: can be chosen for new receipts" {...form.bindCheck('isActive')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save supplier</Button></div>
    </form>
  );
}

const RECEIPTS = [
  { label: 'Date', render: (row) => date(row.createdAt) },
  { label: 'Product', render: (row) => <span className="font-semibold">{row.product.name}</span> },
  { label: 'Quantity', number: true, render: (row) => row.onHandChange },
  { label: 'Cost per item', number: true, render: (row) => (row.unitCost === null ? '-' : money(row.unitCost)) },
  { label: 'Invoice', render: (row) => row.referenceNo ?? '-' },
];

function SupplierDetails({ id }) {
  const result = useApi(`/inventory/suppliers/${id}`);
  return (
    <Loaded {...result}>
      {(supplier) => (
        <div className="space-y-6">
          <Details className="sm:grid-cols-2" items={[['Contact person', supplier.contactPerson], ['Phone', supplier.phone], ['Email', supplier.email], ['Address', supplier.address], ['Notes', supplier.notes]]} />
          <div><h3 className="mb-2 text-lg">Latest receipts</h3><DataTable caption="Latest receipts" columns={RECEIPTS} rows={supplier.movements} empty={<EmptyState title="Nothing received yet" />} /></div>
        </div>
      )}
    </Loaded>
  );
}

export default function SuppliersPage() {
  useTitle('Suppliers');
  const [filters, setFilters, isFiltered] = useFilters();
  const result = useApi(`/inventory/suppliers${query(filters)}`);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const columns = [
    { label: 'Supplier', full: true, render: (row) => <button type="button" className="text-left font-bold hover:underline" onClick={() => setViewing(row)}>{row.name}</button> },
    { label: 'Contact', render: (row) => row.contactPerson ?? '-' },
    { label: 'Phone', render: (row) => row.phone ?? '-' },
    { label: 'Receipts', number: true, render: (row) => row._count.movements },
    { label: 'Status', render: (row) => (row.isActive ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>) },
    { label: '', full: true, render: (row) => <div className="flex gap-1 md:justify-end"><Button size="sm" variant="ghost" onClick={() => setViewing(row)}>View</Button><Button size="sm" variant="ghost" onClick={() => setEditing(row)}>Edit</Button></div> },
  ];
  return (
    <>
      <PageHeader title="Suppliers"><Button icon={Plus} onClick={() => setEditing({})}>Add supplier</Button></PageHeader>
      <FilterBar>
        <SearchBox label="Search supplier" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Status" placeholder="All" options={[{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }]} value={filters.active ?? ''} onChange={(event) => setFilters({ active: event.target.value })} />
      </FilterBar>
      <Card flush>
        <Loaded {...result}>{(rows, meta) => <DataTable caption="Suppliers" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} empty={isFiltered ? undefined : <EmptyState icon={Truck} title="No suppliers yet" message="Add a supplier before you record received stock." />} />}</Loaded>
      </Card>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit supplier' : 'Add supplier'} onClose={() => setEditing(null)}><SupplierForm supplier={editing ?? {}} onDone={() => { setEditing(null); result.reload(); }} /></Modal>
      <Modal open={Boolean(viewing)} title={viewing?.name} onClose={() => setViewing(null)} size="lg"><SupplierDetails id={viewing?.id} /></Modal>
    </>
  );
}
