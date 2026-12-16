// Used by customers (My account) and by staff (My profile).
import { useAuth } from './auth.jsx';
import { useFeedback } from './feedback.jsx';
import { useForm } from './hooks.js';
import { api } from './api.js';
import { Button } from '../components/Button.jsx';
import { Card } from '../components/display.jsx';
import { Input, PasswordInput } from '../components/fields.jsx';
import { FormMessage } from '../components/states.jsx';

export const PASSWORD_HINT = 'At least 8 characters, with a letter and a number.';

export function ProfileForm() {
  const { user, refresh } = useAuth();
  const { success } = useFeedback();
  const form = useForm({ name: user.name, phone: user.phone ?? '' }, async (values) => {
    await api.put('/auth/profile', values);
    await refresh();
    success('Your details were saved.');
  });
  return (
    <Card title="Your details">
      <form {...form.props} className="max-w-md space-y-4">
        <FormMessage form={form} />
        <Input label="Name" autoComplete="name" {...form.bind('name')} />
        <Input label="Email" value={user.email} disabled hint="The email address cannot be changed here." />
        <Input label="Phone" type="tel" autoComplete="tel" {...form.bind('phone')} />
        <Button type="submit" busy={form.busy}>Save details</Button>
      </form>
    </Card>
  );
}

const EMPTY = { currentPassword: '', newPassword: '', repeat: '' };

export function PasswordForm() {
  const { success } = useFeedback();
  const form = useForm(EMPTY, async ({ repeat, ...values }, { set }) => {
    if (repeat !== values.newPassword) throw Object.assign(new Error('The two new passwords are different.'), { details: { repeat: 'Type the same password again.' } });
    await api.put('/auth/password', values);
    set(EMPTY);
    success('Your password was changed.');
  });
  return (
    <Card title="Change password">
      <form {...form.props} className="max-w-md space-y-4">
        <FormMessage form={form} />
        <PasswordInput label="Current password" autoComplete="current-password" {...form.bind('currentPassword')} />
        <PasswordInput label="New password" autoComplete="new-password" hint={PASSWORD_HINT} {...form.bind('newPassword')} />
        <PasswordInput label="Repeat the new password" autoComplete="new-password" {...form.bind('repeat')} />
        <Button type="submit" busy={form.busy}>Change password</Button>
      </form>
    </Card>
  );
}
