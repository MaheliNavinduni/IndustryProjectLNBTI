import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { dateTime, words } from '../../../lib/format.js';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Card, PageHeader } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { Loaded } from '../../../components/states.jsx';
import { Changes } from '../components/Changes.jsx';

const options = (codes = []) => codes.map((code) => ({ value: code, label: words(code) }));

export default function AuditLogPage() {
  useTitle('Audit log');
  const [filters, setFilters] = useFilters();
  const result = useApi(`/admin/audit-logs${query(filters)}`);
  const { data: lists } = useApi('/admin/audit-logs/filters');
  const choose = (name) => (event) => setFilters({ [name]: event.target.value });
  const columns = [
    { label: 'Time', render: (log) => <span className="whitespace-nowrap">{dateTime(log.createdAt)}</span> },
    { label: 'User', render: (log) => (log.user ? <span><span className="font-semibold">{log.user.name}</span><span className="block text-xs text-muted">{log.user.role.name}</span></span> : 'System') },
    { label: 'Action', render: (log) => <span className="font-semibold">{words(log.action)}</span> },
    { label: 'Record', render: (log) => <span className="break-all">{log.entity} {log.entityId}</span> },
    { label: 'Change', full: true, render: (log) => <Changes log={log} /> },
    { label: 'IP address', render: (log) => log.ipAddress ?? '-' },
  ];
  return (
    <>
      <PageHeader title="Audit log" description="Important actions with the person, the time, and the old and new values. Nobody can edit this list." />
      <FilterBar>
        <SearchBox label="Search user or record" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Action" placeholder="All actions" options={options(lists?.actions)} value={filters.action ?? ''} onChange={choose('action')} />
        <Select label="Record type" placeholder="All types" options={options(lists?.entities)} value={filters.entity ?? ''} onChange={choose('entity')} />
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Audit log" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded></Card>
    </>
  );
}
