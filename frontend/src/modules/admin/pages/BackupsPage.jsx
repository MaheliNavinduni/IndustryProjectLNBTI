import { useState } from 'react';
import { DatabaseBackup, Download } from 'lucide-react';
import { api, downloadFile } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { dateTime, fileSize } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader } from '../../../components/display.jsx';
import { Input } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { Alert, EmptyState, FormMessage, Loaded } from '../../../components/states.jsx';

const KINDS = {
  daily: ['Daily', 'info'], manual: ['Made by hand', 'neutral'], 'before-restore': ['Before a restore', 'warning'],
};

function RestoreForm({ backup, onDone }) {
  const { success } = useFeedback();
  const { refresh } = useAuth();
  const form = useForm({ confirmation: '' }, async (values) => {
    const { safetyBackup } = await api.post(`/admin/backups/${backup.name}/restore`, values);
    success(`The backup was restored. The data from before is kept in ${safetyBackup}.`);
    onDone();
    await refresh(); // the restored data may not contain this session
  });
  return (
    <form {...form.props} className="space-y-4">
      <Alert tone="danger" title="This replaces all current data">
        Orders, accounts and stock changes made after {dateTime(backup.createdAt)} will disappear. A safety backup of the current data is made first.
      </Alert>
      <FormMessage form={form} />
      <p className="text-sm">Type this name to confirm: <code className="break-all font-mono font-bold">{backup.name}</code></p>
      <Input label="Backup name" autoComplete="off" spellCheck={false} {...form.bind('confirmation')} />
      <div className="flex justify-end"><Button type="submit" variant="danger" busy={form.busy} disabled={form.values.confirmation !== backup.name}>Restore this backup</Button></div>
    </form>
  );
}

export default function BackupsPage() {
  useTitle('Backups');
  const { success, error } = useFeedback();
  const result = useApi('/admin/backups');
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(null);

  const create = async () => {
    setBusy(true);
    try { await api.post('/admin/backups'); success('The backup was made.'); result.reload(); } catch (problem) { error(problem); } finally { setBusy(false); }
  };
  const columns = [
    { label: 'Made on', render: (backup) => <span className="font-semibold">{dateTime(backup.createdAt)}</span> },
    { label: 'Kind', render: (backup) => <Badge tone={KINDS[backup.kind]?.[1]}>{KINDS[backup.kind]?.[0] ?? backup.kind}</Badge> },
    { label: 'Size', number: true, render: (backup) => fileSize(backup.size) },
    { label: 'File', full: true, render: (backup) => <span className="break-all text-muted">{backup.name}</span> },
    {
      label: '', full: true, render: (backup) => (
        <div className="flex gap-1 md:justify-end">
          <Button size="sm" variant="ghost" icon={Download} onClick={() => downloadFile(`/admin/backups/${backup.name}`).catch(error)}>Download</Button>
          <Button size="sm" variant="ghost" onClick={() => setRestoring(backup)}>Restore</Button>
        </div>
      ),
    },
  ];
  return (
    <>
      <PageHeader title="Backups" description="The database is saved every day. Keep a downloaded copy somewhere else too, for example on a USB drive: a backup on the same computer is lost with it.">
        <Button icon={DatabaseBackup} onClick={create} busy={busy}>Make a backup now</Button>
      </PageHeader>
      <Card flush>
        <Loaded {...result}>{(rows) => <DataTable caption="Backups" columns={columns} rows={rows} rowKey={(row) => row.name} empty={<EmptyState icon={DatabaseBackup} title="No backups yet" message="Make the first one now." />} />}</Loaded>
      </Card>
      <p className="mt-4 text-sm text-muted">A backup holds the database. Uploaded pictures and payment slips are files in backend/storage and must be copied separately.</p>
      <Modal open={Boolean(restoring)} title="Restore a backup" onClose={() => setRestoring(null)}><RestoreForm backup={restoring ?? {}} onDone={() => { setRestoring(null); result.reload(); }} /></Modal>
    </>
  );
}
