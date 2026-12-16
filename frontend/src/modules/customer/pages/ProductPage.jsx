import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ChevronLeft } from 'lucide-react';
import { useApi, useTitle } from '../../../app/hooks.js';
import { date, money } from '../../../lib/format.js';
import { STOCK_STATUS } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { Details, Stars, StatusBadge } from '../../../components/display.jsx';
import { Loaded } from '../../../components/states.jsx';
import { panelOf } from '../looks.js';
import { AddButton, Price, ProductImage, Quantity } from '../components/product.jsx';

function Gallery({ product }) {
  const [shown, setShown] = useState(0);
  const image = product.images[shown];
  return (
    <div>
      <div className={`grid h-[26rem] place-items-center rounded-lg p-8 sm:h-[40rem] ${panelOf(product)}`}><ProductImage product={{ ...product, images: image ? [image] : [] }} className="h-88 w-full sm:h-[35rem]" /></div>
      {product.images.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {product.images.map((item, index) => <button key={item.url} type="button" aria-label={`Picture ${index + 1}`} aria-pressed={index === shown} onClick={() => setShown(index)} className={`grid size-20 place-items-center rounded-sm bg-cream-deep p-1.5 ${index === shown ? 'ring-2 ring-burgundy' : ''}`}><img src={item.url} alt="" className="max-h-full mix-blend-multiply" /></button>)}
        </div>
      )}
    </div>
  );
}

function Pairing({ glass }) {
  return (
    <div className="flex items-center gap-5 rounded-md bg-ivory p-5">
      <Link to={`/shop/${glass.slug}`} className="shrink-0"><ProductImage product={glass} className="h-28 w-16" /></Link>
      <div className="min-w-0"><p className="text-sm text-muted">The glass for this wine</p><p className="font-serif text-lg font-bold text-burgundy"><Link to={`/shop/${glass.slug}`} className="hover:underline">{glass.name}</Link></p><p className="mb-3 text-sm">{money(glass.price)}</p><AddButton product={glass} size="sm" variant="secondary" icon={undefined}>Add the glass</AddButton></div>
    </div>
  );
}

function Reviews({ slug, rating }) {
  const [page, setPage] = useState(1);
  const result = useApi(`/catalogue/products/${slug}/reviews?page=${page}`);
  return (
    <section className="mt-section">
      <h2 className="text-2xl">Reviews</h2>
      {rating.count > 0 ? <p className="mt-2 flex items-center gap-2 text-muted"><Stars value={rating.average} />{rating.average} out of 5, from {rating.count} {rating.count === 1 ? 'customer' : 'customers'}</p> : <p className="mt-2 text-muted">No reviews yet. Customers can review a product after it is delivered.</p>}
      {rating.count > 0 && (
        <Loaded {...result}>
          {(reviews, meta) => (
            <>
              <ul className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {reviews.map((review) => <li key={review.id} className="rounded-md bg-ivory-soft p-6"><Stars value={review.rating} /><p className="mt-2 whitespace-pre-line break-words">{review.comment}</p><p className="mt-1.5 text-sm text-muted">{review.author}, {date(review.createdAt)}</p></li>)}
              </ul>
              {meta.totalPages > 1 && <div className="mt-7 flex gap-3"><Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</Button><Button variant="secondary" size="sm" disabled={page === meta.totalPages} onClick={() => setPage(page + 1)}>Older</Button></div>}
            </>
          )}
        </Loaded>
      )}
    </section>
  );
}

function Product({ slug }) {
  const [quantity, setQuantity] = useState(1);
  const result = useApi(`/catalogue/products/${slug}`);
  useTitle(result.data?.name ?? 'Product');
  return (
    <div className="container-page py-8 lg:py-12">
      <Loaded {...result}>
        {(product) => (
          <>
            <Link to={`/shop?category=${product.category.slug}`} className="mb-6 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-burgundy"><ChevronLeft size={16} aria-hidden />{product.category.name}</Link>
            <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
              <Gallery product={product} />
              <div className="self-center">
                <h1 className="text-4xl">{product.name}</h1>
                <p className="mt-2 text-lg text-muted">{product.type}</p>
                {product.rating.count > 0 && <p className="mt-3 flex items-center gap-2 text-sm text-muted"><Stars value={product.rating.average} />{product.rating.average} ({product.rating.count})</p>}
                <Price product={product} className="mt-6 text-2xl" />
                {product.promotion && <p className="mt-1 text-sm font-semibold text-success">{product.promotion.name}: you save {money(product.listPrice - product.price)}</p>}
                <p className="mt-6 max-w-prose text-lg leading-relaxed">{product.description}</p>
                <Details className="mt-6 grid-cols-2" items={[['Bottle', product.volumeMl && `${product.volumeMl} ml`], ['Capacity', product.capacityMl && `${product.capacityMl} ml`], ['Availability', <StatusBadge key="stock" map={STOCK_STATUS} value={product.stockStatus} />], ['Left', product.stockStatus === 'LOW_STOCK' && product.available]].filter(([, value]) => value)} />
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  {product.available > 0 && <Quantity value={quantity} max={Math.min(product.available, 100)} onChange={setQuantity} name={product.name} />}
                  <AddButton product={product} quantity={quantity} size="lg" />
                </div>
                {product.pairedGlass && <div className="mt-9"><Pairing glass={product.pairedGlass} /></div>}
              </div>
            </div>
            <Reviews slug={slug} rating={product.rating} />
          </>
        )}
      </Loaded>
    </div>
  );
}

export default function ProductPage() {
  const { slug } = useParams();
  return <Product key={slug} slug={slug} />;
}
