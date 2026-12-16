import { Mail } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { dateTime } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Card, PageHeader, Pagination, Tabs } from '../../../components/display.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';

export default function EnquiriesPage() {
  useTitle('Enquiries');
  const { success, error } = useFeedback();
  const [filters, setFilters] = useFilters({ handled: 'false' });
  const result = useApi(`/sales/enquiries${query({ ...filters, handled: filters.handled === 'all' ? '' : filters.handled })}`);
  const mark = async (enquiry, handled) => {
    try { await api.put(`/sales/enquiries/${enquiry.id}`, { handled }); success(handled ? 'Marked as answered.' : 'Moved back to open.'); result.reload(); } catch (problem) { error(problem); }
  };
  return (
    <>
      <PageHeader title="Enquiries" description="Messages from the contact page. Answer by email or phone, then mark them as answered." />
      <div className="mb-5"><Tabs label="State" value={filters.handled} onChange={(handled) => setFilters({ handled })} options={[{ value: 'false', label: 'Open' }, { value: 'true', label: 'Answered' }, { value: 'all', label: 'All' }]} /></div>
      <Loaded {...result}>
        {(rows, meta) => (rows.length ? (
          <Card flush>
            <ul className="divide-y divide-line">
              {rows.map((enquiry) => (
                <li key={enquiry.id} className="space-y-2 p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg">{enquiry.subject}</h2><span className="text-sm text-muted">{dateTime(enquiry.createdAt)}</span></div>
                  <p className="whitespace-pre-line break-words">{enquiry.message}</p>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm">
                    <span>{enquiry.name}, <a className="link break-all" href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: ${enquiry.subject}`)}`}>{enquiry.email}</a>{enquiry.phone && <>, <a className="link" href={`tel:${enquiry.phone}`}>{enquiry.phone}</a></>}</span>
                    <Button size="sm" variant={enquiry.handledAt ? 'ghost' : 'secondary'} onClick={() => mark(enquiry, !enquiry.handledAt)}>{enquiry.handledAt ? 'Open again' : 'Mark as answered'}</Button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onPage={(page) => setFilters({ page })} />
          </Card>
        ) : <Card><EmptyState icon={Mail} title="No messages here" /></Card>)}
      </Loaded>
    </>
  );
}
