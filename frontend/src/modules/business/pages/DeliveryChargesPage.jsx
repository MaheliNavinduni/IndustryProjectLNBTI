import { useState } from 'react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useTitle } from '../../../app/hooks.js';
import { plural } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader } from '../../../components/display.jsx';
import { Checkbox, Input } from '../../../components/fields.jsx';
import { Alert, Loaded } from '../../../components/states.jsx';

export default function DeliveryChargesPage() {
  useTitle('Delivery charges');
  const { success, error, confirm } = useFeedback();
  const result = useApi('/business/delivery-charges');
  const [changes, setChanges] = useState({});
  const [all, setAll] = useState('');
  const [busy, setBusy] = useState(false);
  const edit = (row, part) => setChanges((old) => ({ ...old, [row.id]: { id: row.id, fee: String(row.fee), isActive: row.isActive, ...old[row.id], ...part } }));
  const changed = Object.values(changes);

  const save = async (charges) => {
    setBusy(true);
    try { result.setData(await api.put('/business/delivery-charges', { charges })); setChanges({}); success('The delivery charges were saved.'); } catch (problem) { error(problem); }
    setBusy(false);
  };
  const fillAll = () => {
    setChanges(Object.fromEntries(result.data.map((row) => [row.id, { id: row.id, fee: all, isActive: changes[row.id]?.isActive ?? row.isActive }])));
    setAll('');
  };
  const confirmAll = async () => {
    if (await confirm({ title: 'Are these charges correct?', message: 'All districts will be marked as confirmed with the charge you see now.', action: 'Yes, confirm' })) save(result.data.map((row) => changes[row.id] ?? { id: row.id, fee: row.fee, isActive: row.isActive }));
  };
  const columns = [
    { label: 'District', full: true, render: (row) => <span className="font-bold">{row.district}</span> },
    { label: 'Charge (LKR)', render: (row) => <Input label={`Charge for ${row.district}`} hideLabel inputMode="decimal" className="w-32" value={changes[row.id]?.fee ?? String(row.fee)} onChange={(event) => edit(row, { fee: event.target.value })} /> },
    { label: 'We deliver here', render: (row) => <Checkbox label={<span className="sr-only">Deliver to {row.district}</span>} checked={changes[row.id]?.isActive ?? row.isActive} onChange={(event) => edit(row, { isActive: event.target.checked })} /> },
    { label: 'State', render: (row) => (changes[row.id] ? <Badge tone="info">Not saved</Badge> : row.isConfirmed ? <Badge tone="success">Confirmed</Badge> : <Badge tone="warning">Sample charge</Badge>) },
  ];
  return (
    <>
      <PageHeader title="Delivery charges" description="Customers pay the charge of their district. Existing orders keep their charge.">
        <Button busy={busy} disabled={!changed.length} onClick={() => save(changed)}>{changed.length ? `Save ${plural(changed.length, 'district')}` : 'Save'}</Button>
      </PageHeader>
      <Loaded {...result}>
        {(rows) => (
          <div className="space-y-6">
            {rows.some((row) => !row.isConfirmed) && <Alert tone="warning" title="Some charges are only samples">Ask the courier for the real charges, correct them here and save.<div className="mt-3"><Button size="sm" variant="secondary" disabled={busy} onClick={confirmAll}>The charges are correct</Button></div></Alert>}
            <div className="flex flex-wrap items-end gap-3"><Input label="One charge for every district (LKR)" inputMode="decimal" className="w-64" value={all} onChange={(event) => setAll(event.target.value)} /><Button variant="secondary" disabled={!all.trim()} onClick={fillAll}>Fill in</Button></div>
            <Card flush><DataTable caption="Delivery charges" columns={columns} rows={rows} /></Card>
          </div>
        )}
      </Loaded>
    </>
  );
}
