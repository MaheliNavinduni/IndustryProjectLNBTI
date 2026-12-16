import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { FileUp } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { count, date } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader, StatusBadge } from '../../../components/display.jsx';
import { Checkbox, FileInput } from '../../../components/fields.jsx';
import { Alert, EmptyState, Loaded } from '../../../components/states.jsx';

const STATUS = { REVIEW: { label: 'Waiting for your check', tone: 'warning' }, IMPORTED: { label: 'Saved', tone: 'success' }, FAILED: { label: 'Not readable', tone: 'danger' }, DISCARDED: { label: 'Discarded', tone: 'neutral' } };

function Upload() {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [isSample, setIsSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const isImage = file && !file.name.toLowerCase().endsWith('.csv');
  const send = async () => {
    setBusy(true);
    setProblem('');
    try {
      const body = new FormData();
      body.append('isSample', isSample);
      body.append('file', file);
      const saved = await api.post('/business/imports', body);
      navigate(`/staff/business/imports/${saved.id}`);
    } catch (error) { setProblem(error.message); setBusy(false); }
  };
  return (
    <Card title="Add a file">
      <div className="space-y-5">
        <FileInput label="Choose a CSV file or a photo" hint="CSV, JPG, PNG or WebP, up to 10 MB" accept=".csv,text/csv,image/jpeg,image/png,image/webp" file={file} disabled={busy} error={problem} onFile={(next) => { setFile(next); setProblem(''); }} />
        {isImage && <Alert tone="info">The computer reads the text in the photo. This works well with clear, printed pages and badly with handwriting. You check every line before anything is saved.</Alert>}
        <Checkbox label="This is invented sample data, not real sales" checked={isSample} onChange={(event) => setIsSample(event.target.checked)} />
        <Button icon={FileUp} disabled={!file} busy={busy} onClick={send}>{busy && isImage ? 'Reading the photo' : 'Upload and check'}</Button>
      </div>
    </Card>
  );
}

export default function ImportsPage() {
  useTitle('Historical sales');
  const { confirm, success, error } = useFeedback();
  const [filters, setFilters] = useFilters();
  const result = useApi(`/business/imports${query(filters)}`);
  const remove = async (row) => {
    if (!await confirm({ title: 'Delete this import?', message: `${row.originalName} and its ${count(row._count.records)} saved sales records will be deleted. You cannot undo this.`, action: 'Delete import', danger: true })) return;
    try { await api.delete(`/business/imports/${row.id}`); success('The import was deleted.'); result.reload(); } catch (problem) { error(problem); }
  };
  const columns = [
    { label: 'File', full: true, render: (row) => <><Link to={`/staff/business/imports/${row.id}`} className="link break-all">{row.originalName}</Link><span className="block text-xs text-muted">{row.source === 'OCR' ? 'Photo' : 'CSV'}, {date(row.createdAt)}, {row.uploadedBy?.name}</span></> },
    { label: 'State', render: (row) => <StatusBadge map={STATUS} value={row.status} /> },
    { label: 'Data', render: (row) => (row.isSample ? <Badge tone="warning">Sample</Badge> : <Badge tone="info">Real</Badge>) },
    { label: 'Rows', number: true, render: (row) => count(row._count.rows) },
    { label: 'Saved', number: true, render: (row) => count(row._count.records) },
    { label: '', full: true, render: (row) => <div className="md:text-right"><Button size="sm" variant="ghost" onClick={() => remove(row)}>Delete</Button></div> },
  ];
  return (
    <>
      <PageHeader title="Historical sales" description="Bring in the sales from before this website. The prediction learns from them." />
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Upload />
        <Card title="How the CSV file must look">
          <p className="text-sm text-muted">The first line holds the names of the columns. In Excel, use Save As and choose CSV.</p>
          <pre tabIndex={0} aria-label="Example of a CSV file" className="mt-3 overflow-x-auto rounded-sm bg-ivory p-3 text-xs leading-relaxed">{'date,product,quantity,amount,order reference\n2025-03-14,Estate Grape,2,7000,M-014\n2025-03-15,VW-ISL,1,2500,'}</pre>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted"><li>The product can be a name or a SKU.</li><li>The amount is the total of the line in LKR.</li><li>The order reference can stay empty.</li></ul>
        </Card>
      </div>
      <Card title="Imports" flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Imports" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} empty={<EmptyState icon={FileUp} title="No imports yet" message="Upload the first file above." />} />}</Loaded></Card>
    </>
  );
}
