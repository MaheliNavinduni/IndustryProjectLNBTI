import { useState } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Card, PageHeader } from '../../../components/display.jsx';
import { Input, Select, Textarea } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { FormMessage, Loaded } from '../../../components/states.jsx';

const KINDS = [{ value: 'WINE', label: 'Wine' }, { value: 'GLASS', label: 'Glass' }, { value: 'OTHER', label: 'Other' }];

function CategoryForm({ category, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ name: category.name ?? '', kind: category.kind ?? '', description: category.description ?? '' }, async (values) => {
    if (category.id) await api.put(`/inventory/categories/${category.id}`, values);
    else await api.post('/inventory/categories', values);
    success('The category was saved.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Name" {...form.bind('name')} />
      <Select label="Kind" placeholder="Choose a kind" options={KINDS} hint="Wines can have a matching glass." {...form.bind('kind')} />
      <Textarea label="Description" optional rows={3} {...form.bind('description')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save category</Button></div>
    </form>
  );
}

export default function CategoriesPage() {
  useTitle('Categories');
  const result = useApi('/inventory/categories');
  const [editing, setEditing] = useState(null);
  const columns = [
    { label: 'Name', full: true, render: (row) => <span className="font-bold">{row.name}</span> },
    { label: 'Kind', render: (row) => KINDS.find((kind) => kind.value === row.kind)?.label },
    { label: 'Products', number: true, render: (row) => row._count.products },
    { label: 'Description', full: true, render: (row) => <span className="text-muted">{row.description ?? '-'}</span> },
    { label: '', full: true, render: (row) => <div className="md:text-right"><Button size="sm" variant="ghost" onClick={() => setEditing(row)}>Edit</Button></div> },
  ];
  return (
    <>
      <PageHeader title="Categories" description="Groups in the shop, the filters and the reports."><Button icon={Plus} onClick={() => setEditing({})}>Add category</Button></PageHeader>
      <Card flush><Loaded {...result}>{(rows) => <DataTable caption="Categories" columns={columns} rows={rows} />}</Loaded></Card>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit category' : 'Add category'} onClose={() => setEditing(null)} size="sm"><CategoryForm category={editing ?? {}} onDone={() => { setEditing(null); result.reload(); }} /></Modal>
    </>
  );
}
