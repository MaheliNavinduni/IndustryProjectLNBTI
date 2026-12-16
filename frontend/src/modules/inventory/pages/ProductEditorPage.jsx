import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ImagePlus, Star, Trash2 } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { Button, IconButton } from '../../../components/Button.jsx';
import { Badge, Card, PageHeader } from '../../../components/display.jsx';
import { Checkbox, FileInput, Input, Select, Textarea } from '../../../components/fields.jsx';
import { EmptyState, FormMessage, Loaded, Loading } from '../../../components/states.jsx';

const EMPTY = {
  sku: '', name: '', description: '', type: '', volumeMl: '', capacityMl: '', price: '', categoryId: '', pairedGlassId: '', isFeatured: false, reorderLevel: 10,
};
const toForm = (product) => ({
  ...Object.fromEntries(Object.keys(EMPTY).map((name) => [name, product[name] ?? ''])), isFeatured: product.isFeatured, reorderLevel: product.inventory.reorderLevel,
});

function Images({ product, onChanged }) {
  const { success, error, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);
  const address = `/inventory/products/${product.id}/images`;
  const act = async (action, message) => {
    setBusy(true);
    try { onChanged(await action()); success(message); } catch (problem) { error(problem); } finally { setBusy(false); }
  };
  const upload = (file) => act(() => {
    const body = new FormData();
    body.append('image', file);
    body.append('altText', `${product.name} by VINT`);
    return api.post(address, body);
  }, 'The picture was added.');
  const remove = async (image) => {
    if (await confirm({ title: 'Remove this picture?', message: 'The file is deleted from the server.', action: 'Remove picture', danger: true })) act(() => api.delete(`${address}/${image.id}`), 'The picture was removed.');
  };
  return (
    <Card title="Pictures">
      {product.images.length ? (
        <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {product.images.map((image, index) => (
            <li key={image.id} className="relative rounded-sm bg-cream-deep p-2">
              <img src={image.url} alt={image.altText} className="mx-auto h-36 object-contain mix-blend-multiply" />
              {index === 0 ? <span className="absolute left-2 top-2"><Badge tone="info">Main</Badge></span>
                : <IconButton icon={Star} label="Use as the main picture" disabled={busy} className="absolute left-1 top-1 bg-white" onClick={() => act(() => api.put(`${address}/${image.id}/main`), 'This is the main picture now.')} />}
              <IconButton icon={Trash2} label="Remove picture" disabled={busy} className="absolute right-1 top-1 bg-white" onClick={() => remove(image)} />
            </li>
          ))}
        </ul>
      ) : <EmptyState icon={ImagePlus} title="No picture yet" message="Customers see a plain placeholder until you add one." />}
      <FileInput label={busy ? 'Please wait' : 'Add a picture'} hint="JPG, PNG or WebP, up to 5 MB" accept="image/jpeg,image/png,image/webp" onFile={upload} disabled={busy} />
    </Card>
  );
}

function ProductForm({ product, onSaved }) {
  const { success } = useFeedback();
  const { data: categories = [] } = useApi('/inventory/categories');
  const { data: products = [] } = useApi('/inventory/products?pageSize=100');
  const form = useForm(product ? toForm(product) : EMPTY, async (values) => {
    const saved = product ? await api.put(`/inventory/products/${product.id}`, values) : await api.post('/inventory/products', values);
    success(`${saved.name} was saved.`);
    onSaved(saved);
  });
  const kind = categories.find((category) => category.id === Number(form.values.categoryId))?.kind;
  const glasses = products.filter((item) => item.category.kind === 'GLASS').map((item) => ({ value: item.id, label: item.name }));
  return (
    <Card title="Details">
      <form {...form.props} className="space-y-4">
        <FormMessage form={form} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" {...form.bind('name')} />
          <Input label="SKU" hint="A short code that is different for every product." {...form.bind('sku')} />
          <Select label="Category" placeholder="Choose a category" options={categories.map((row) => ({ value: row.id, label: row.name }))} {...form.bind('categoryId')} />
          <Input label="Type" optional placeholder="For example White wine" {...form.bind('type')} />
          <Input label="Price" type="number" min="0" step="0.01" prefix="LKR" {...form.bind('price')} />
          <Input label="Reorder level" type="number" min="0" hint="You get a warning when the stock reaches this number." {...form.bind('reorderLevel')} />
          {kind !== 'GLASS' && <Input label="Volume in ml" optional type="number" min="1" {...form.bind('volumeMl')} />}
          {kind === 'GLASS' && <Input label="Capacity in ml" optional type="number" min="1" {...form.bind('capacityMl')} />}
          {kind === 'WINE' && <Select label="Matching glass" optional placeholder="No suggestion" options={glasses} {...form.bind('pairedGlassId')} />}
        </div>
        <Textarea label="Description" rows={5} {...form.bind('description')} />
        <Checkbox label="Show on the home page" {...form.bindCheck('isFeatured')} />
        <Button type="submit" busy={form.busy}>{product ? 'Save product' : 'Add product'}</Button>
      </form>
    </Card>
  );
}

function ExistingProduct({ id }) {
  const result = useApi(`/inventory/products/${id}`);
  useTitle(result.data?.name ?? 'Product');
  const back = { to: '/staff/inventory/products', label: 'Products' };
  return (
    <Loaded {...result}>
      {(product) => (
        <>
          <PageHeader title={product.name} back={back} description={`${product.available} available, ${product.inventory.reserved} reserved for orders.`}>
            <Button variant="secondary" to={`/staff/inventory/movements?productId=${product.id}`}>Stock history</Button>
          </PageHeader>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <ProductForm product={product} onSaved={result.reload} />
            <Images product={product} onChanged={result.reload} />
          </div>
        </>
      )}
    </Loaded>
  );
}

function NewProduct() {
  useTitle('Add product');
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="Add product" back={{ to: '/staff/inventory/products', label: 'Products' }} description="After saving you can add pictures. New products start with no stock, so record a receipt next." />
      <div className="max-w-3xl"><ProductForm onSaved={(product) => navigate(`/staff/inventory/products/${product.id}`, { replace: true })} /></div>
    </>
  );
}

export default function ProductEditorPage() {
  const { id } = useParams();
  if (id === undefined) return <NewProduct />;
  return /^\d+$/.test(id) ? <ExistingProduct key={id} id={id} /> : <Loading />;
}
