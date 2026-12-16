import { Link } from 'react-router';
import { Plus, Wine } from 'lucide-react';
import { api, query } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useFilters, useTitle } from '../../../app/hooks.js';
import { money } from '../../../lib/format.js';
import { STOCK_STATUS } from '../../../lib/status.js';
import { Button } from '../../../components/Button.jsx';
import { DataTable, FilterBar } from '../../../components/DataTable.jsx';
import { Badge, Card, PageHeader, StatusBadge, Thumb } from '../../../components/display.jsx';
import { Select } from '../../../components/fields.jsx';
import { SearchBox } from '../../../components/SearchBox.jsx';
import { EmptyState, Loaded } from '../../../components/states.jsx';

export default function ProductsPage() {
  useTitle('Products');
  const { success, error, confirm } = useFeedback();
  const [filters, setFilters, isFiltered] = useFilters();
  const result = useApi(`/inventory/products${query(filters)}`);
  const { data: categories = [] } = useApi('/inventory/categories');

  const setActive = async (product, isActive) => {
    if (!isActive) {
      const yes = await confirm({ title: `Hide ${product.name}?`, message: 'Customers will no longer see it in the shop. Old orders and reports keep it, and you can show it again at any time.', action: 'Hide product' });
      if (!yes) return;
    }
    try {
      await api.put(`/inventory/products/${product.id}/status`, { isActive });
      success(isActive ? `${product.name} is in the shop again.` : `${product.name} is hidden from the shop.`);
      result.reload();
    } catch (problem) { error(problem); }
  };

  const columns = [
    {
      label: 'Product', full: true, render: (product) => (
        <Link to={`/staff/inventory/products/${product.id}`} className="group flex items-center gap-3">
          <Thumb image={product.images[0]} />
          <span><span className="block font-bold group-hover:underline">{product.name}</span><span className="text-xs text-muted">{product.sku}</span></span>
        </Link>
      ),
    },
    { label: 'Category', render: (product) => product.category.name },
    { label: 'Price', number: true, render: (product) => money(product.price) },
    { label: 'Available', number: true, render: (product) => product.available },
    { label: 'Stock', render: (product) => <StatusBadge map={STOCK_STATUS} value={product.stockStatus} /> },
    { label: 'Shop', render: (product) => (product.isActive ? <Badge tone="success">Visible</Badge> : <Badge>Hidden</Badge>) },
    {
      label: '', full: true, render: (product) => (
        <div className="flex gap-1 md:justify-end">
          <Button size="sm" variant="ghost" to={`/staff/inventory/products/${product.id}`}>Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => setActive(product, !product.isActive)}>{product.isActive ? 'Hide' : 'Show'}</Button>
        </div>
      ),
    },
  ];
  return (
    <>
      <PageHeader title="Products"><Button icon={Plus} to="/staff/inventory/products/new">Add product</Button></PageHeader>
      <FilterBar>
        <SearchBox label="Search name or SKU" value={filters.search} onChange={(search) => setFilters({ search })} />
        <Select label="Category" placeholder="All categories" options={categories.map((row) => ({ value: row.id, label: row.name }))} value={filters.categoryId ?? ''} onChange={(event) => setFilters({ categoryId: event.target.value })} />
        <Select label="Shop" placeholder="All" options={[{ value: 'true', label: 'Visible' }, { value: 'false', label: 'Hidden' }]} value={filters.active ?? ''} onChange={(event) => setFilters({ active: event.target.value })} />
      </FilterBar>
      <Card flush>
        <Loaded {...result}>
          {(rows, meta) => <DataTable caption="Products" columns={columns} rows={rows} meta={meta} onPage={(page) => setFilters({ page })} empty={isFiltered ? undefined : <EmptyState icon={Wine} title="No products yet" message="Add the first product to fill the shop." />} />}
        </Loaded>
      </Card>
    </>
  );
}
