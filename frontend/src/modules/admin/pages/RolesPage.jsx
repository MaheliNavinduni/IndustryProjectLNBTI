import { useState } from 'react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useTitle } from '../../../app/hooks.js';
import { plural } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Card, PageHeader, Tabs } from '../../../components/display.jsx';
import { Checkbox } from '../../../components/fields.jsx';
import { Alert, Loaded } from '../../../components/states.jsx';

const MODULES = { customer: 'Customer', sales: 'Sales and orders', inventory: 'Inventory', business: 'Business', admin: 'Administration' };

function RoleEditor({ role, permissions, onSaved }) {
  const { success, error } = useFeedback();
  const [chosen, setChosen] = useState(role.permissions);
  const [busy, setBusy] = useState(false);
  const changed = [...chosen].sort().join() !== [...role.permissions].sort().join();

  const save = async () => {
    setBusy(true);
    try {
      onSaved(await api.put(`/admin/roles/${role.id}/permissions`, { permissions: chosen }));
      success(`The permissions of ${role.name} were saved. They work immediately.`);
    } catch (problem) { error(problem); } finally { setBusy(false); }
  };

  return (
    <Card title={role.name} action={<span className="text-sm text-muted">{plural(role.userCount, 'account')}</span>}>
      <p className="-mt-2 mb-5 text-muted">{role.description}.</p>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        {Object.entries(MODULES).map(([module, title]) => (
          <fieldset key={module}>
            <legend className="mb-2.5 text-sm font-bold">{title}</legend>
            <div className="space-y-2.5">
              {permissions.filter((item) => item.module === module).map((item) => (
                <Checkbox
                  key={item.code} label={item.description} checked={chosen.includes(item.code)}
                  onChange={(event) => setChosen(event.target.checked ? [...chosen, item.code] : chosen.filter((code) => code !== item.code))}
                />
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button onClick={save} busy={busy} disabled={!changed}>Save permissions</Button>
        {changed && <Button variant="ghost" onClick={() => setChosen(role.permissions)}>Undo changes</Button>}
      </div>
    </Card>
  );
}

export default function RolesPage() {
  useTitle('Roles and permissions');
  const result = useApi('/admin/roles');
  const [selected, setSelected] = useState('SALES_STAFF');
  return (
    <>
      <PageHeader title="Roles and permissions" description="Choose what each role may do. The server checks these permissions on every request." />
      <Loaded {...result}>
        {({ roles, permissions }) => {
          const role = roles.find((item) => item.code === selected);
          return (
            <div className="space-y-5">
              <Tabs label="Role" value={selected} onChange={setSelected} options={roles.map((item) => ({ value: item.code, label: item.name }))} />
              {selected === 'SYSTEM_ADMIN' && <Alert tone="info">Administrators always keep the permissions to manage accounts and roles, so nobody can lock everyone out.</Alert>}
              <RoleEditor key={role.code + role.permissions.join()} role={role} permissions={permissions} onSaved={result.setData} />
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
