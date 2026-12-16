import { useState } from 'react';
import { Star } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { Button } from '../../../components/Button.jsx';
import { Card, Stars, StatusBadge } from '../../../components/display.jsx';
import { Textarea } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { EmptyState, FormMessage, Loaded } from '../../../components/states.jsx';
import { ProductImage } from '../components/product.jsx';

const STATUS = { PENDING: { label: 'Waiting for approval', tone: 'warning' }, APPROVED: { label: 'Published', tone: 'success' }, HIDDEN: { label: 'Not published', tone: 'neutral' } };

function ReviewForm({ item, onDone }) {
  const { success } = useFeedback();
  const form = useForm({ rating: item.review?.rating ?? 0, comment: item.review?.comment ?? '' }, async (values) => {
    await api.put('/account/reviews', { productId: item.product.id, ...values });
    success('Thank you. Your review appears after we have read it.');
    onDone();
  });
  return (
    <form {...form.props} className="space-y-5">
      <FormMessage form={form} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-bold">Your rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <label key={star} className="cursor-pointer rounded-xs has-focus-visible:outline-2 has-focus-visible:outline-burgundy-bright"><input type="radio" name="rating" value={star} checked={form.values.rating === star} onChange={() => form.set({ rating: star })} className="sr-only" /><span className="sr-only">{star} {star === 1 ? 'star' : 'stars'}</span><Star size={32} aria-hidden className={star <= form.values.rating ? 'fill-gold text-gold' : 'text-warm-gray-deep'} /></label>
          ))}
        </div>
        {form.errors.rating && <p className="mt-1.5 text-sm font-semibold text-danger">{form.errors.rating}</p>}
      </fieldset>
      <Textarea label="Your review" rows={5} maxLength={1000} {...form.bind('comment')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Send review</Button></div>
    </form>
  );
}

export default function ReviewsPage() {
  useTitle('My reviews');
  const { confirm, success, error } = useFeedback();
  const result = useApi('/account/reviews');
  const [editing, setEditing] = useState(null);
  const remove = async ({ product }) => {
    if (!await confirm({ title: 'Delete your review?', message: `Your review of ${product.name} will disappear from the shop.`, action: 'Delete review', danger: true })) return;
    try { await api.delete(`/account/reviews/${product.id}`); success('Your review was deleted.'); result.reload(); } catch (problem) { error(problem); }
  };
  return (
    <>
      <Loaded {...result}>
        {(items) => (items.length ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {items.map((item) => (
              <li key={item.product.id}><Card className="h-full"><div className="flex gap-5"><span className="grid h-28 w-20 shrink-0 place-items-center rounded-sm bg-cream-deep p-2"><ProductImage product={item.product} className="max-h-24" /></span><div className="min-w-0 grow"><h2 className="text-lg">{item.product.name}</h2>{item.review ? <><p className="mt-1.5 flex flex-wrap items-center gap-2"><Stars value={item.review.rating} /><StatusBadge map={STATUS} value={item.review.status} /></p><p className="mt-2 break-words text-sm">{item.review.comment}</p></> : <p className="mt-1 text-sm text-muted">You have not reviewed this yet.</p>}<div className="mt-3 flex gap-1">{item.review ? <><Button size="sm" variant="ghost" className="-ml-3.5" onClick={() => setEditing(item)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => remove(item)}>Delete</Button></> : <Button size="sm" variant="secondary" onClick={() => setEditing(item)}>Write a review</Button>}</div></div></div></Card></li>
            ))}
          </ul>
        ) : <EmptyState icon={Star} title="Nothing to review yet" message="You can review a product after your order is delivered." />)}
      </Loaded>
      <Modal open={Boolean(editing)} title={`Review ${editing?.product.name}`} onClose={() => setEditing(null)}><ReviewForm item={editing} onDone={() => { setEditing(null); result.reload(); }} /></Modal>
    </>
  );
}
