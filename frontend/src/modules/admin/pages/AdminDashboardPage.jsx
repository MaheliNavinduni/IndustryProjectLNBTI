import { Link } from 'react-router';
import { CircleCheck, CreditCard, Lock, ShieldAlert, TriangleAlert, UserX } from 'lucide-react';
import { useApi, useTitle } from '../../../app/hooks.js';
import { dateTime, fileSize, words } from '../../../lib/format.js';
import { Card, DashboardHeader, StatTile } from '../../../components/display.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';

function Check({ done, label, help, to }) {
  const Icon = done ? CircleCheck : TriangleAlert;
  return (
    <li className="flex gap-3">
      <Icon size={20} aria-hidden className={`mt-0.5 shrink-0 ${done ? 'text-success' : 'text-warning'}`} />
      <div><p className="font-semibold">{label}</p><p className="text-sm text-muted">{help} {!done && to && <Link to={to} className="link">Open settings</Link>}</p></div>
    </li>
  );
}

export default function AdminDashboardPage() {
  useTitle('Admin dashboard');
  const result = useApi('/admin/dashboard');
  return (
    <>
      <DashboardHeader image="story" flip position="50% 70%" title="Admin dashboard" description="Accounts, security and the state of the system." />
      <Loaded {...result}>
        {(data) => (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatTile icon={Lock} label="Locked accounts" value={data.locked} tone={data.locked ? 'warning' : undefined} note="After five wrong passwords" to="/staff/admin/users?status=LOCKED" />
              <StatTile icon={UserX} label="Suspended accounts" value={data.suspended} to="/staff/admin/users?status=SUSPENDED" />
              <StatTile icon={ShieldAlert} label="Failed sign-ins" value={data.failedLogins} note="Last 24 hours" to="/staff/admin/login-history?result=failed" />
              <StatTile icon={CreditCard} label="Refused payment callbacks" value={data.refusedCallbacks} tone={data.refusedCallbacks ? 'danger' : undefined} note="Last 24 hours" to="/staff/admin/payment-events?callbackStatus=REJECTED" />
            </div>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <Card title="Recent actions" action={<Link to="/staff/admin/audit-logs" className="link text-sm">Audit log</Link>}>
                {data.recentActions.length ? (
                  <ul className="divide-y divide-line">
                    {data.recentActions.map((log) => (
                      <li key={log.id} className="flex flex-wrap justify-between gap-x-4 py-2.5 text-sm">
                        <span><span className="font-semibold">{words(log.action)}</span> <span className="text-muted">{log.entityId}</span></span>
                        <span className="text-muted">{log.user?.name ?? 'System'}, {dateTime(log.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState title="No actions yet" />}
              </Card>
              <div className="space-y-6">
                <Card title="Ready for real customers?">
                  <ul className="space-y-4">
                    <Check done={data.setup.bankDetailsReady} label="Bank account details" help={data.setup.bankDetailsReady ? 'Customers can pay by bank transfer.' : 'These are still placeholders. VINT Wine must provide them.'} to="/staff/admin/settings" />
                    <Check done={data.setup.emailReady} label="Email sending" help={data.setup.emailReady ? 'An email server is connected.' : 'Emails are saved in backend/storage/outbox until SMTP is set in the .env file.'} />
                    <Check done={Boolean(data.lastBackup)} label="Backup" help={data.lastBackup ? `Last one: ${dateTime(data.lastBackup.createdAt)} (${fileSize(data.lastBackup.size)}).` : 'There is no backup yet.'} />
                  </ul>
                </Card>
                <Card title="Accounts by role">
                  <ul className="divide-y divide-line text-sm">
                    {data.accounts.map((role) => <li key={role.code} className="flex justify-between py-2"><span>{role.name}</span><span className="font-bold tabular-nums">{role.count}</span></li>)}
                  </ul>
                </Card>
              </div>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}
