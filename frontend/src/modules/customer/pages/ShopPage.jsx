import { SlidersHorizontal, Wine } from 'lucide-react';
import { useState } from 'react';
import { query } from '../../../app/api.js';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { plural } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Pagination } from '../../../components/display.jsx';
import { Checkbox, Select } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';
import { PageBanner } from '../components/PageBanner.jsx';
import { ProductGrid } from '../components/product.jsx';

const SORT = [
  { value: 'featured', label: 'Recommended' }, { value: 'price-asc', label: 'Price, low to high' },
  { value: 'price-desc', label: 'Price, high to low' }, { value: 'name', label: 'Name' }, { value: 'newest', label: 'Newest' },
];
const PHOTOS = { wines: ['collection', '50% 62%'], 'wine-glasses': ['glasses-row', '50% 45%'] };
const PRICES = [{ value: '-1000', label: 'Up to LKR 1,000' }, { value: '1000-3000', label: 'LKR 1,000 to 3,000' }, { value: '3000-', label: 'LKR 3,000 and more' }];

export default function ShopPage() {
  const [filters, setFilters] = useFilters({ sort: 'featured' });
  const [open, setOpen] = useState(false);
  const { data: categories = [] } = useApi('/catalogue/categories');
  const result = useApi(`/catalogue/products${query(filters)}`);
  const category = categories.find((item) => item.slug === filters.category);
  const title = category?.name ?? 'All products';
  useTitle(title);
  const types = category?.types ?? [...new Set(categories.flatMap((item) => item.types))];
  const narrowed = ['type', 'search', 'minPrice', 'maxPrice', 'inStock'].some((name) => filters[name]);
  const range = filters.minPrice || filters.maxPrice ? `${filters.minPrice ?? ''}-${filters.maxPrice ?? ''}` : '';

  const [photo, position] = PHOTOS[filters.category] ?? ['order', '50% 70%'];

  return (
    <>
    <PageBanner title={title} image={photo} position={position}>{category?.description ?? 'Four wines from Avissawella and the glasses to enjoy them.'}</PageBanner>
    <div className="container-page py-10 lg:py-12">
      <div className="flex flex-wrap gap-2">
        {[{ slug: '', name: 'All' }, ...categories].map((item) => (
          <button key={item.slug} type="button" aria-pressed={(filters.category ?? '') === item.slug} onClick={() => setFilters({ category: item.slug, type: '' })} className={`min-h-11 rounded-sm px-5 text-sm font-bold ${(filters.category ?? '') === item.slug ? 'bg-burgundy text-on-dark' : 'bg-cream-deep text-body hover:bg-warm-gray'}`}>{item.name}</button>
        ))}
        <Button variant="ghost" icon={SlidersHorizontal} className="ml-auto lg:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>Filters</Button>
      </div>
      <div className={`${open ? 'grid' : 'hidden'} mt-5 items-end gap-3 sm:grid-cols-2 lg:grid lg:grid-cols-[2fr_1fr_1fr_1fr_auto]`}>
        <SearchBox label="Search by name" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Type" placeholder="All types" options={types} value={filters.type ?? ''} onChange={(event) => setFilters({ type: event.target.value })} />
        <Select label="Price" placeholder="Any price" options={PRICES} value={range} onChange={(event) => { const [minPrice = '', maxPrice = ''] = event.target.value.split('-'); setFilters({ minPrice, maxPrice }); }} />
        <Select label="Sort by" options={SORT} value={filters.sort} onChange={(event) => setFilters({ sort: event.target.value })} />
        <Checkbox label="In stock only" className="pb-3" checked={filters.inStock === 'true'} onChange={(event) => setFilters({ inStock: event.target.checked ? 'true' : '' })} />
      </div>
      <div className="mt-9">
        <Loaded {...result}>
          {(products, meta) => (products.length ? (
            <>
              <p className="mb-5 text-sm text-muted" role="status">{plural(meta.total, 'product')}</p>
              <ProductGrid products={products} invite />
              {meta.totalPages > 1 && <div className="mt-12"><Pagination meta={meta} onPage={(page) => setFilters({ page })} /></div>}
            </>
          ) : (
            <EmptyState icon={Wine} title="No products found" message="Try another word or remove a filter.">
              {narrowed && <Button variant="secondary" onClick={() => setFilters({ type: '', search: '', minPrice: '', maxPrice: '', inStock: '' })}>Remove filters</Button>}
            </EmptyState>
          ))}
        </Loaded>
      </div>
    </div>
    </>
  );
}
