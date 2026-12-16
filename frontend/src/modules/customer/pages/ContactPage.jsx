import { useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { api } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useForm, useTitle } from '../../../app/hooks.js';
import { Button } from '../../../components/Button.jsx';
import { Card } from '../../../components/display.jsx';
import { Input, Textarea } from '../../../components/fields.jsx';
import { Alert, FormMessage } from '../../../components/states.jsx';
import { PageBanner } from '../components/PageBanner.jsx';
import { useStore } from '../store.jsx';

const whatsapp = (number) => `https://wa.me/${number.replace(/\D/g, '').replace(/^0/, '94')}`;

export default function ContactPage() {
  useTitle('Contact');
  const { user } = useAuth();
  const { site } = useStore();
  const [sent, setSent] = useState('');
  const form = useForm({ name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', subject: '', message: '' }, async (values) => setSent((await api.post('/contact', values)).message));
  const ways = [
    [Mail, 'Email', site?.email, site?.email && `mailto:${site.email}`],
    [Phone, 'Phone', site?.phone, site?.phone && `tel:${site.phone}`],
    [MessageCircle, 'WhatsApp', site?.whatsapp, site?.whatsapp && whatsapp(site.whatsapp)],
    [MapPin, 'Address', site?.address, null],
  ].filter(([, , value]) => value);
  return (
    <>
      <PageBanner title="Contact" image="contact">A question about a wine, an order or a gift? Write to us.</PageBanner>
      <div className="container-page grid gap-8 py-section lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
        <Card title="Send a message">
          {sent ? <div className="space-y-5"><Alert tone="success" title="Your message was sent">{sent}</Alert><Button variant="secondary" onClick={() => { form.set({ subject: '', message: '' }); setSent(''); }}>Write another message</Button></div> : (
            <form {...form.props} className="space-y-4">
              <FormMessage form={form} />
              <div className="grid gap-4 sm:grid-cols-2"><Input label="Your name" autoComplete="name" {...form.bind('name')} /><Input label="Email" type="email" autoComplete="email" {...form.bind('email')} /></div>
              <Input label="Phone" optional type="tel" autoComplete="tel" {...form.bind('phone')} />
              <Input label="Subject" {...form.bind('subject')} />
              <Textarea label="Message" rows={6} maxLength={2000} {...form.bind('message')} />
              <Button type="submit" size="lg" busy={form.busy}>Send message</Button>
            </form>
          )}
        </Card>
        <div className="relative flex min-h-[30rem] items-end overflow-hidden rounded-lg bg-ink text-on-dark">
          <img src="/images/site/story-3.webp" alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/60 to-transparent" />
        <ul className="relative space-y-6 p-8">{ways.map(([Icon, label, value, href]) => <li key={label} className="flex gap-4"><Icon size={22} aria-hidden className="mt-0.5 shrink-0 text-gold" strokeWidth={1.6} /><div><p className="font-bold">{label}</p>{href ? <a href={href} className="break-all underline decoration-on-dark/40 underline-offset-4 hover:decoration-on-dark">{value}</a> : <p className="text-on-dark/85">{value}</p>}</div></li>)}</ul>
        </div>
      </div>
    </>
  );
}
