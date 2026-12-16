import { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { Button } from '../../../components/Button.jsx';
import { Badge, Card } from '../../../components/display.jsx';
import { Checkbox, Input, Select } from '../../../components/fields.jsx';
import { Modal } from '../../../components/Modal.jsx';
import { EmptyState, FormMessage, Loaded } from '../../../components/states.jsx';
import { useStore } from '../store.jsx';

const EMPTY = { label: 'Home', recipientName: '', phone: '', line1: '', line2: '', city: '', district: '', isDefault: false };

function AddressForm({ address, onSaved }) {
  const { site } = useStore();
  const { success } = useFeedback();
  const initial = Object.fromEntries(Object.entries(EMPTY).map(([name, empty]) => [name, address[name] ?? empty]));
  const form = useForm(initial, async (values) => {
    onSaved(address.id ? await api.put(`/account/addresses/${address.id}`, values) : await api.post('/account/addresses', values));
    success('The address was saved.');
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      <Input label="Label" hint="For example Home or Office" {...form.bind('label')} />
      <div className="grid gap-4 sm:grid-cols-2"><Input label="Name of the receiver" autoComplete="name" {...form.bind('recipientName')} /><Input label="Phone" type="tel" autoComplete="tel" {...form.bind('phone')} /></div>
      <Input label="Address" autoComplete="address-line1" {...form.bind('line1')} />
      <Input label="Address, second line" optional {...form.bind('line2')} />
      <div className="grid gap-4 sm:grid-cols-2"><Input label="City or town" {...form.bind('city')} /><Select label="District" placeholder="Choose a district" options={(site?.deliveryCharges ?? []).map((row) => row.district)} {...form.bind('district')} /></div>
      <Checkbox label="Use this address first at checkout" {...form.bindCheck('isDefault')} />
      <div className="flex justify-end"><Button type="submit" busy={form.busy}>Save address</Button></div>
    </form>
  );
}

export default function AddressesPage() {
  useTitle('Addresses');
  const { confirm, success, error } = useFeedback();
  const result = useApi('/account/addresses');
  const [editing, setEditing] = useState(null);
  const remove = async (address) => {
    if (!await confirm({ title: 'Remove this address?', message: `${address.label}: ${address.line1}, ${address.city}`, action: 'Remove', danger: true })) return;
    try { result.setData(await api.delete(`/account/addresses/${address.id}`)); success('The address was removed.'); } catch (problem) { error(problem); }
  };
  return (
    <>
      <Loaded {...result}>
        {(addresses) => (addresses.length ? (
          <>
            <ul className="grid gap-4 md:grid-cols-2">
              {addresses.map((address) => (
                <li key={address.id}><Card className="h-full" title={address.label} action={address.isDefault && <Badge tone="info">Used first</Badge>}><address className="not-italic">{address.recipientName}<br />{address.line1}{address.line2 && <><br />{address.line2}</>}<br />{address.city}, {address.district}<br />{address.phone}</address><div className="-ml-3.5 mt-4 flex gap-1"><Button size="sm" variant="ghost" onClick={() => setEditing(address)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => remove(address)}>Remove</Button></div></Card></li>
              ))}
            </ul>
            <Button className="mt-6" variant="secondary" icon={Plus} onClick={() => setEditing({})}>Add address</Button>
          </>
        ) : <EmptyState icon={MapPin} title="No saved addresses" message="Save an address to fill in the checkout faster."><Button icon={Plus} onClick={() => setEditing({})}>Add address</Button></EmptyState>)}
      </Loaded>
      <Modal open={Boolean(editing)} title={editing?.id ? 'Edit address' : 'Add address'} onClose={() => setEditing(null)}><AddressForm address={editing ?? {}} onSaved={(rows) => { result.setData(rows); setEditing(null); }} /></Modal>
    </>
  );
}
