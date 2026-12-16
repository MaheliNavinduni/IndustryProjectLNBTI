import { useState } from 'react';
import { Star } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { date } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Card, PageHeader, Pagination, Stars, StatusBadge, Tabs } from '../../../components/display.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';

const STATUS = { PENDING: { label: 'Waiting', tone: 'warning' }, APPROVED: { label: 'Published', tone: 'success' }, HIDDEN: { label: 'Hidden', tone: 'neutral' } };
const TABS = [{ value: '', label: 'All' }, { value: 'PENDING', label: 'Waiting' }, { value: 'APPROVED', label: 'Published' }, { value: 'HIDDEN', label: 'Hidden' }];

export default function ReviewModerationPage() {
  useTitle('Reviews');
  const { success, error } = useFeedback();
  const [filters, setFilters] = useFilters();
  const result = useApi(`/business/reviews${query(filters)}`);
  const [busy, setBusy] = useState(null);
  const set = async (review, status) => {
    setBusy(review.id);
    try { await api.put(`/business/reviews/${review.id}`, { status }); success(status === 'APPROVED' ? 'The review is published.' : 'The review is hidden.'); result.reload(); } catch (problem) { error(problem); }
    setBusy(null);
  };
  return (
    <>
      <PageHeader title="Reviews" description="Customers see a review after you publish it." />
      <div className="mb-5"><Tabs label="Status" value={filters.status ?? ''} options={TABS} onChange={(status) => setFilters({ status })} /></div>
      <Loaded {...result}>
        {(reviews, meta) => (reviews.length ? (
          <Card flush>
            <ul className="divide-y divide-line">
              {reviews.map((review) => (
                <li key={review.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
                  <div className="min-w-0 max-w-2xl grow basis-80">
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-bold">{review.product.name}</span><Stars value={review.rating} /><StatusBadge map={STATUS} value={review.status} /></p>
                    <p className="mt-2 whitespace-pre-line break-words">{review.comment}</p>
                    <p className="mt-1.5 text-sm text-muted">{review.user.name}, {date(review.updatedAt)}{review.moderatedBy && `. Checked by ${review.moderatedBy.name}`}</p>
                  </div>
                  <div className="flex gap-2">
                    {review.status !== 'APPROVED' && <Button size="sm" disabled={busy === review.id} onClick={() => set(review, 'APPROVED')}>Publish</Button>}
                    {review.status !== 'HIDDEN' && <Button size="sm" variant="secondary" disabled={busy === review.id} onClick={() => set(review, 'HIDDEN')}>Hide</Button>}
                  </div>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onPage={(page) => setFilters({ page })} />
          </Card>
        ) : <EmptyState icon={Star} title="No reviews here" message="New reviews appear after customers receive their orders." />)}
      </Loaded>
    </>
  );
}
