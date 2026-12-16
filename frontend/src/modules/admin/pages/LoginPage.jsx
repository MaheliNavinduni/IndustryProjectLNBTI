import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { api } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useForm, useTitle } from '../../../app/hooks.js';
import { homeFor, safeNext } from '../../../app/paths.js';
import { Button } from '../../../components/Button.jsx';
import { Input, PasswordInput } from '../../../components/fields.jsx';
import { Alert, FormMessage } from '../../../components/states.jsx';
import { AuthHeading } from '../AuthLayout.jsx';

export default function LoginPage() {
  useTitle('Sign in');
  const { user, refresh } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));
  const form = useForm({ email: '', password: '' }, async (values) => {
    await api.post('/auth/login', values);
    const signedIn = await refresh();
    navigate(next ?? homeFor(signedIn), { replace: true });
  });

  if (user && !form.busy) return <Navigate to={next ?? homeFor(user)} replace />;
  return (
    <>
      <AuthHeading title="Sign in">Customers and staff use the same page.</AuthHeading>
      <form {...form.props} className="space-y-4">
        {params.has('ended') && !form.message && <Alert tone="warning">Your session has ended. Please sign in again.</Alert>}
        {params.has('changed') && !form.message && <Alert tone="success">Your password was changed. Please sign in.</Alert>}
        <FormMessage form={form} />
        <Input label="Email" type="email" autoComplete="email" {...form.bind('email')} />
        <PasswordInput autoComplete="current-password" {...form.bind('password')} />
        <p className="text-right text-sm"><Link to="/forgot-password" className="link">Forgot your password?</Link></p>
        <Button type="submit" size="lg" className="w-full" busy={form.busy}>Sign in</Button>
      </form>
      <p className="mt-7 text-center text-sm text-muted">
        New customer? <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="link">Create an account</Link>
      </p>
    </>
  );
}
