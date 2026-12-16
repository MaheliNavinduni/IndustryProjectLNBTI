import { useState } from 'react';
import { api } from '../../../app/api.js';
import { useFeedback } from '../../../app/feedback.jsx';
import { useApi, useForm, useTitle } from '../../../app/hooks.js';
import { date } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Card, PageHeader } from '../../../components/display.jsx';
import { Checkbox, Input, Textarea } from '../../../components/fields.jsx';
import { Alert, FormMessage, Loaded } from '../../../components/states.jsx';

/** A form that saves only its own settings. */
function GroupFields({ values, names, onSaved, children }) {
  const { success } = useFeedback();
  const form = useForm(Object.fromEntries(names.map((name) => [name, values[name]])), async (changed) => {
    onSaved(await api.put('/admin/settings', changed));
    success('The settings were saved.');
  });
  return (
    <form {...form.props} className="space-y-4">
      <FormMessage form={form} />
      {children(form)}
      <Button type="submit" busy={form.busy}>Save</Button>
    </form>
  );
}
const Group = ({ title, ...props }) => <Card title={title}><GroupFields {...props} /></Card>;

const Switch = ({ form, name, label }) => (
  <Checkbox label={label} checked={form.values[name] === 'true'} onChange={(event) => form.set({ [name]: String(event.target.checked) })} />
);

function GatewaySecret({ secret, onChanged }) {
  const { confirm, error } = useFeedback();
  const [shown, setShown] = useState(null);
  const [busy, setBusy] = useState(false);
  const rotate = async () => {
    const yes = await confirm({
      title: 'Create a new signing secret?', action: 'Create a new secret', danger: true,
      message: 'The old secret stops working immediately. Callbacks signed with it will be refused.',
    });
    if (!yes) return;
    setBusy(true);
    try { setShown((await api.post('/admin/settings/vintpay-secret')).secret); onChanged(); } catch (problem) { error(problem); } finally { setBusy(false); }
  };
  return (
    <div className="mt-6 space-y-3 border-t border-line pt-5">
      <h3 className="text-md">Signing secret</h3>
      <p className="text-sm text-muted">
        The sandbox signs every callback with this secret, so the shop can refuse false messages. {secret.source === 'DATABASE' ? `It was created on ${date(secret.updatedAt)} and is stored encrypted.` : 'It comes from the .env file of the server.'}
      </p>
      {shown && <Alert tone="warning" title="Copy this now. It is shown only once."><code className="mt-1 block break-all font-mono text-xs">{shown}</code></Alert>}
      <Button variant="secondary" onClick={rotate} busy={busy}>Create a new secret</Button>
    </div>
  );
}

export default function SettingsPage() {
  useTitle('Settings');
  const result = useApi('/admin/settings');
  return (
    <>
      <PageHeader title="Settings" description="Business details, bank account, email and the payment sandbox." />
      <Loaded {...result}>
        {({ values, smtpConfigured, webhookSecret }) => {
          const common = { values, onSaved: result.setData };
          return (
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Group {...common} title="Business details" names={['business.name', 'business.address', 'business.email', 'business.phone', 'business.whatsapp', 'social.facebook', 'social.instagram', 'social.tiktok']}>
                {(form) => (
                  <>
                    <Input label="Business name" {...form.bind('business.name')} />
                    <Textarea label="Address" rows={2} {...form.bind('business.address')} />
                    <Input label="Email" type="email" {...form.bind('business.email')} />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input label="Phone" type="tel" optional {...form.bind('business.phone')} hint="Empty: not shown on the website." />
                      <Input label="WhatsApp" type="tel" optional {...form.bind('business.whatsapp')} hint="Empty: not shown on the website." />
                    </div>
                    <Input label="Facebook" type="url" optional {...form.bind('social.facebook')} />
                    <Input label="Instagram" type="url" optional {...form.bind('social.instagram')} />
                    <Input label="TikTok" type="url" optional {...form.bind('social.tiktok')} />
                  </>
                )}
              </Group>
              <div className="space-y-6">
                <Group {...common} title="Bank account for transfers" names={['bank.bankName', 'bank.branch', 'bank.accountName', 'bank.accountNumber', 'bank.instructions']}>
                  {(form) => (
                    <>
                      <Alert tone="info">Customers see these details when they choose bank transfer. Enter only details that VINT Wine has confirmed.</Alert>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input label="Bank" {...form.bind('bank.bankName')} />
                        <Input label="Branch" {...form.bind('bank.branch')} />
                        <Input label="Account name" {...form.bind('bank.accountName')} />
                        <Input label="Account number" {...form.bind('bank.accountNumber')} />
                      </div>
                      <Textarea label="Instructions" rows={3} {...form.bind('bank.instructions')} />
                    </>
                  )}
                </Group>
                <Card title="VINT Pay sandbox">
                  <GroupFields {...common} names={['vintpay.enabled', 'vintpay.merchantId', 'vintpay.sessionMinutes']}>
                    {(form) => (
                      <>
                        <Alert tone="warning">This is a simulation for testing. It never moves real money.</Alert>
                        <Switch form={form} name="vintpay.enabled" label="Offer VINT Pay at checkout" />
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Input label="Merchant ID" {...form.bind('vintpay.merchantId')} />
                          <Input label="Time to pay (minutes)" type="number" min="1" max="60" {...form.bind('vintpay.sessionMinutes')} />
                        </div>
                      </>
                    )}
                  </GroupFields>
                  <GatewaySecret secret={webhookSecret} onChanged={result.reload} />
                </Card>
                <Group {...common} title="Email" names={['email.enabled', 'email.fromName']}>
                  {(form) => (
                    <>
                      {!smtpConfigured && <Alert tone="warning">No email server is connected. Emails are saved as files in backend/storage/outbox. To send real emails, fill in the SMTP lines of the .env file.</Alert>}
                      <Switch form={form} name="email.enabled" label="Send order updates to customers" />
                      <Input label="Sender name" {...form.bind('email.fromName')} />
                    </>
                  )}
                </Group>
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
