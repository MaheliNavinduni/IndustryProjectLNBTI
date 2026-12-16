import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useForm, useTitle } from '../../../app/hooks.js';
import { dateTime } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader, Tabs } from '../../../components/display.jsx';
import { Input, Select, Textarea } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { FormMessage, Loaded } from '../../../components/states.jsx';

const ROLES = [
  { value: 'SALES_STAFF', label: 'Sales / Order Staff' },
  { value: 'INVENTORY_MANAGER', label: 'Inventory Manager' },
  { value: 'BUSINESS_MANAGER', label: 'Business Manager' },
  { value: 'SYSTEM_ADMIN', label: 'System Administrator' },
];
const MAIL = {
  SENT: 'An email was sent.',
  SAVED: 'No email server is connected, so the email was saved in backend/storage/outbox.',
  FAILED: 'The email could not be sent. Check the email settings.',
};
const isLocked = (user) => user.lockedUntil && new Date(user.lockedUntil) > new Date();

function StaffForm({ user, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ name: user.name ?? '', email: user.email ?? '', phone: user.phone ?? '', role: user.role?.code ?? '' }, async ({ email, ...values }) => {
    if (user.id) {
      await api.put(`/admin/users/${user.id}`, values);
      success('The account was saved.');
    } else {
      const created = await api.post('/admin/users', { ...values, email });
      success(`The account was created. ${MAIL[created.invitation] ?? ''}`);
    }
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Full name" {...form.bind('name')} />
      <Input label="Email" type="email" {...form.bind('email')} disabled={Boolean(user.id)} hint={user.id ? undefined : 'A link to choose a password is sent to this address.'} />
      <Input label="Phone" type="tel" {...form.bind('phone')} />
      <Select label="Role" options={ROLES} placeholder="Choose a role" {...form.bind('role')} />
      <div className="flex justify-end gap-3 pt-2"><Button type="submit" busy={form.busy}>{user.id ? 'Save account' : 'Create account'}</Button></div>
    </form>
  );
}

function SuspendForm({ user, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ reason: '' }, async ({ reason }) => {
    await api.put(`/admin/users/${user.id}/status`, { status: 'SUSPENDED', reason });
    success(`${user.name} can no longer sign in.`);
    onDone();
  });
  return (
    <form {...form.props} className="space-y-4">
      <p className="text-muted">{user.name} will be signed out now and cannot sign in until you activate the account again.</p>
      <FormMessage form={form} />
      <Textarea label="Reason" hint="This is saved in the audit log." rows={3} {...form.bind('reason')} />
      <div className="flex justify-end"><Button type="submit" variant="danger" busy={form.busy}>Suspend account</Button></div>
    </form>
  );
}

export default function UsersPage() {
  useTitle('Accounts');
  const { user: me } = useAuth();
  const { success, error } = useFeedback();
  const [filters, setFilters] = useFilters({ type: 'staff' });
  const [editing, setEditing] = useState(null);
  const [suspending, setSuspending] = useState(null);
  const result = useApi(`/admin/users${query(filters)}`);
  const isStaff = filters.type === 'staff';

  const act = async (action, message) => {
    try {
      const done = await action();
      success(typeof message === 'function' ? message(done) : message);
      result.reload();
    } catch (problem) { error(problem); }
  };
  const finish = () => { setEditing(null); setSuspending(null); result.reload(); };

  const columns = [
    { label: 'Name', full: true, render: (user) => <div className="min-w-0"><p className="font-bold">{user.name}</p><p className="break-all text-muted">{user.email}</p></div> },
    ...(isStaff ? [{ label: 'Role', render: (user) => user.role.name }] : [{ label: 'Orders', number: true, render: (user) => user._count?.orders ?? 0 }]),
    { label: 'Phone', render: (user) => user.phone ?? '-' },
    { label: 'Status', render: (user) => (isLocked(user) ? <Badge tone="warning">Locked</Badge> : user.status === 'ACTIVE' ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Suspended</Badge>) },
    { label: 'Last sign-in', render: (user) => dateTime(user.lastLoginAt) },
    {
      label: '', full: true, render: (user) => (
        <div className="flex flex-wrap gap-1 md:justify-end">
          {isStaff && <Button size="sm" variant="ghost" onClick={() => setEditing(user)}>Edit</Button>}
          {isLocked(user) && <Button size="sm" variant="ghost" onClick={() => act(() => api.post(`/admin/users/${user.id}/unlock`), `${user.name} can sign in again.`)}>Unlock</Button>}
          {user.status === 'ACTIVE'
            ? (
              <>
                <Button size="sm" variant="ghost" onClick={() => act(() => api.post(`/admin/users/${user.id}/password-link`), (done) => `Password link created. ${MAIL[done.email] ?? ''}`)}>Password link</Button>
                {user.id !== me.id && <Button size="sm" variant="ghost" onClick={() => setSuspending(user)}>Suspend</Button>}
              </>
            )
            : <Button size="sm" variant="ghost" onClick={() => act(() => api.put(`/admin/users/${user.id}/status`, { status: 'ACTIVE' }), `${user.name} can sign in again.`)}>Activate</Button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Accounts" description="Create staff accounts, change roles, and suspend or unlock accounts.">
        <Button icon={UserPlus} onClick={() => setEditing({})}>Add staff member</Button>
      </PageHeader>
      <div className="mb-5"><Tabs label="Kind of account" value={filters.type} onChange={(type) => setFilters({ type, role: '' })} options={[{ value: 'staff', label: 'Staff' }, { value: 'customer', label: 'Customers' }]} /></div>
      <FilterBar>
        <SearchBox label="Search name or email" value={filters.search} onChange={(search) => setFilters({ search })} />
        {isStaff && <Select label="Role" placeholder="All roles" options={ROLES} value={filters.role ?? ''} onChange={(event) => setFilters({ role: event.target.value })} />}
        <Select
          label="Status" placeholder="All" value={filters.status ?? ''} onChange={(event) => setFilters({ status: event.target.value })}
          options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'LOCKED', label: 'Locked' }, { value: 'SUSPENDED', label: 'Suspended' }]}
        />
      </FilterBar>
      <Card flush>
        <Loaded {...result}>{(rows, meta) => <DataTable caption="Accounts" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded>
      </Card>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit staff account' : 'Add staff member'} onClose={() => setEditing(null)}><StaffForm user={editing ?? {}} onDone={finish} /></Modal>
      <Modal open={Boolean(suspending)} title="Suspend this account?" onClose={() => setSuspending(null)} size="sm"><SuspendForm user={suspending ?? {}} onDone={finish} /></Modal>
    </>
  );
}
