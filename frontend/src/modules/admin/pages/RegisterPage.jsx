import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { api } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useForm, useTitle } from '../../../app/hooks.js';
import { homeFor, safeNext } from '../../../app/paths.js';
import { PASSWORD_HINT } from '../../../app/ProfileForms.jsx';
import { toDay } from '../../../lib/format.js';
import { Button } from '../../../components/Button.jsx';
import { Checkbox, Input, PasswordInput } from '../../../components/fields.jsx';
import { FormMessage } from '../../../components/states.jsx';
import { AuthHeading } from '../AuthLayout.jsx';

const EMPTY = { name: '', email: '', phone: '', dateOfBirth: '', password: '', ageConfirmed: false };

export default function RegisterPage() {
  useTitle('Create an account');
  const { user, refresh } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));
  const form = useForm(EMPTY, async (values) => {
    await api.post('/auth/register', values);
    await refresh();
    navigate(next ?? '/shop', { replace: true });
  });

  if (user && !form.busy) return <Navigate to={next ?? homeFor(user)} replace />;
  return (
    <>
      <AuthHeading title="Create an account">You need an account to order and to follow your deliveries.</AuthHeading>
      <form {...form.props} className="space-y-4">
        <FormMessage form={form} />
        <Input label="Full name" autoComplete="name" {...form.bind('name')} />
        <Input label="Email" type="email" autoComplete="email" {...form.bind('email')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Phone" type="tel" autoComplete="tel" placeholder="077 123 4567" {...form.bind('phone')} />
          <Input label="Date of birth" type="date" autoComplete="bday" max={toDay()} {...form.bind('dateOfBirth')} />
        </div>
        <PasswordInput autoComplete="new-password" hint={PASSWORD_HINT} {...form.bind('password')} />
        <Checkbox label="I confirm that I am 21 years or older." {...form.bindCheck('ageConfirmed')} />
        <Button type="submit" size="lg" className="w-full" busy={form.busy}>Create account</Button>
      </form>
      <p className="mt-7 text-center text-sm text-muted">
        Already have an account? <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="link">Sign in</Link>
      </p>
    </>
  );
}
