import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { count, plural } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader, StatTile, Tabs } from '../../../components/display.jsx';
import { Checkbox, Input, Select } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { Alert, EmptyState, FormMessage, Loaded } from '../../../components/states.jsx';

const PAGE_SIZE = 25;
const VIEWS = {
  all: ['All', () => true], errors: ['With errors', (row) => row.errors.length && !row.isExcluded],
  warnings: ['With warnings', (row) => row.warnings.length && !row.isExcluded], excluded: ['Left out', (row) => row.isExcluded],
};

function RowForm({ fileId, row, products, onSaved }) {
  const form = useForm({ orderDate: row.orderDate ?? '', productId: row.productId ?? '', quantity: row.quantity ?? '', amount: row.amount ?? '', orderReference: row.orderReference ?? '', allowDuplicate: row.allowDuplicate }, async (values) => {
    onSaved(await api.put(`/business/imports/${fileId}/rows/${row.id}`, { ...values, productId: values.productId ? Number(values.productId) : null }));
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      {row.rawText && <div><p className="text-sm font-bold">In the file</p><p className="mt-1 break-words rounded-sm bg-ivory p-3 font-mono text-sm">{row.rawText}</p></div>}
      {row.errors.map((text) => <Alert key={text} tone="danger">{text}</Alert>)}
      {row.warnings.map((text) => <Alert key={text} tone="warning">{text}</Alert>)}
      <Select label="Product" placeholder="Choose a product" options={products.map(({ id, name }) => ({ value: id, label: name }))} {...form.bind('productId')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Date" hint="Year-month-day" {...form.bind('orderDate')} /><Input label="Order reference" optional {...form.bind('orderReference')} />
        <Input label="Quantity" inputMode="numeric" {...form.bind('quantity')} /><Input label="Total (LKR)" inputMode="decimal" {...form.bind('amount')} />
      </div>
      <Checkbox label="This is a separate sale, even if it looks like a duplicate" {...form.bindCheck('allowDuplicate')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save and check again</Button></div>
    </form>
  );
}

function Rows({ file, products, onChange }) {
  const { error } = useFeedback();
  const [view, setView] = useState(file.summary.withErrors ? 'errors' : 'all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const open = file.status === 'REVIEW';
  const rows = file.rows.filter(VIEWS[view][1]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const productName = (id) => products.find((product) => product.id === id)?.name;
  const exclude = async (row) => {
    try { onChange(await api.put(`/business/imports/${file.id}/rows/${row.id}`, { isExcluded: !row.isExcluded })); } catch (problem) { error(problem); }
  };
  const columns = [
    { label: 'Row', render: (row) => row.rowNumber },
    { label: 'Date', render: (row) => row.orderDate || '-' },
    { label: 'Product', full: true, render: (row) => <>{productName(row.productId) ?? <span className="text-danger">Unknown</span>}{row.productText && row.productText !== productName(row.productId) && <span className="block text-xs text-muted">In the file: {row.productText}</span>}</> },
    { label: 'Quantity', number: true, render: (row) => row.quantity || '-' },
    { label: 'Total', number: true, render: (row) => row.amount || '-' },
    { label: 'Check', full: true, render: (row) => (row.isExcluded ? <Badge>Left out</Badge> : row.errors.length ? <span className="text-sm font-semibold text-danger">{row.errors.join(' ')}</span> : row.warnings.length ? <span className="text-sm text-warning">{row.warnings.join(' ')}</span> : <Badge tone="success">Ready</Badge>) },
    ...(open ? [{ label: '', full: true, render: (row) => <div className="flex gap-1 md:justify-end"><Button size="sm" variant="ghost" onClick={() => setEditing(row)}>Correct</Button><Button size="sm" variant="ghost" onClick={() => exclude(row)}>{row.isExcluded ? 'Use again' : 'Leave out'}</Button></div> }] : []),
  ];
  return (
    <>
      <div className="mb-4"><Tabs label="Show rows" value={view} options={Object.entries(VIEWS).map(([value, [label, match]]) => ({ value, label: `${label} (${count(file.rows.filter(match).length)})` }))} onChange={(next) => { setView(next); setPage(1); }} /></div>
      <Card flush><DataTable caption="Rows in the file" columns={columns} rows={rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)} meta={{ page: current, pageSize: PAGE_SIZE, total: rows.length, totalPages }} onPage={setPage} empty={<EmptyState title="No rows here" message="Choose another list above." />} /></Card>
      <Modal open={Boolean(editing)} title={`Correct row ${editing?.rowNumber}`} onClose={() => setEditing(null)}><RowForm fileId={file.id} row={editing} products={products} onSaved={(next) => { onChange(next); setEditing(null); }} /></Modal>
    </>
  );
}

export default function ImportReviewPage() {
  useTitle('Check the import');
  const { id } = useParams();
  const navigate = useNavigate();
  const { confirm, success, error } = useFeedback();
  const result = useApi(`/business/imports/${id}`);
  const { data: products = [] } = useApi('/business/prices?pageSize=100');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try { const { records } = await api.post(`/business/imports/${id}/commit`); success(`${plural(records, 'sales record')} saved.`); result.reload(); } catch (problem) { error(problem); }
    setBusy(false);
  };
  const discard = async () => {
    if (!await confirm({ title: 'Delete this file?', message: 'The file and all its rows will be deleted. You can upload it again later.', action: 'Delete file', danger: true })) return;
    try { await api.delete(`/business/imports/${id}`); navigate('/staff/business/imports', { replace: true }); } catch (problem) { error(problem); }
  };
  return (
    <Loaded {...result}>
      {(file) => (
        <>
          <PageHeader title={file.originalName} back={{ to: '/staff/business/imports', label: 'Historical sales' }} description={file.status === 'REVIEW' ? 'Nothing is saved yet. Correct the rows with errors or leave them out.' : 'This import is finished.'}>
            {file.status === 'REVIEW' && <><Button variant="ghost" onClick={discard}>Delete file</Button><Button busy={busy} disabled={!file.summary.ready || file.summary.withErrors > 0} onClick={save}>Save {plural(file.summary.ready, 'row')}</Button></>}
          </PageHeader>
          <div className="space-y-6">
            {file.isSample && <Alert tone="warning" title="Sample data">These sales are invented. They are kept apart from real sales and never appear in the sales report.</Alert>}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><StatTile label="Rows" value={count(file.summary.total)} /><StatTile label="Ready" value={count(file.summary.ready)} /><StatTile label="With errors" value={count(file.summary.withErrors)} tone={file.summary.withErrors ? 'danger' : undefined} /><StatTile label="Left out" value={count(file.summary.excluded)} /></div>
            {file.source === 'OCR' && (
              <details className="rounded-md border border-line bg-white p-5">
                <summary className="font-bold text-burgundy">Compare with the photo{file.ocrConfidence !== null && ` (reading quality ${Math.round(file.ocrConfidence)} of 100)`}</summary>
                <div className="mt-4 grid gap-5 lg:grid-cols-2"><img src={`/api/business/imports/${file.id}/file`} alt="The uploaded page" className="w-full rounded-sm border border-line" /><pre tabIndex={0} aria-label="Text found in the picture" className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-sm bg-ivory p-4 text-xs">{file.extractedText}</pre></div>
              </details>
            )}
            <Rows file={file} products={products} onChange={result.setData} />
          </div>
        </>
      )}
    </Loaded>
  );
}
