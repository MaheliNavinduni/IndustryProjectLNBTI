import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { dateTime, words } from '../../../lib/format.js';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader } from '../../../components/display.jsx';
import { DateRange, Select } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { Loaded } from '../../../components/states.jsx';

const COLUMNS = [
  { label: 'Time', render: (row) => dateTime(row.createdAt) },
  { label: 'Email', render: (row) => <span className="break-all font-semibold">{row.email}</span> },
  { label: 'Role', render: (row) => row.user?.role.name ?? 'No account' },
  { label: 'Result', render: (row) => (row.success ? <Badge tone="success">Signed in</Badge> : <Badge tone="danger">Failed</Badge>) },
  { label: 'Reason', render: (row) => (row.reason ? words(row.reason) : '-') },
  { label: 'IP address', render: (row) => row.ipAddress ?? '-' },
];

export default function LoginHistoryPage() {
  useTitle('Login history');
  const [filters, setFilters] = useFilters();
  const result = useApi(`/admin/login-history${query(filters)}`);
  return (
    <>
      <PageHeader title="Login history" description="Every sign-in attempt. Many failed attempts for one email can mean that somebody is guessing a password." />
      <FilterBar>
        <SearchBox label="Search email" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Result" placeholder="All" options={[{ value: 'success', label: 'Signed in' }, { value: 'failed', label: 'Failed' }]} value={filters.result ?? ''} onChange={(event) => setFilters({ result: event.target.value })} />
        <DateRange from={filters.from} to={filters.to} onChange={setFilters} />
      </FilterBar>
      <Card flush><Loaded {...result}>{(rows, meta) => <DataTable caption="Login history" columns={COLUMNS} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} />}</Loaded></Card>
    </>
  );
}
