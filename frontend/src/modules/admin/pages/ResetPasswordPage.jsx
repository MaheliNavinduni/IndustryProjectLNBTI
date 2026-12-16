import { Link, useNavigate, useSearchParams } from 'react-router';
import { api } from '../../../app/api.js';
import { useAuth } from '../../../app/auth.jsx';
import { useForm, useTitle } from '../../../app/hooks.js';
import { PASSWORD_HINT } from '../../../app/ProfileForms.jsx';
import { Button } from '../../../components/Button.jsx';
import { PasswordInput } from '../../../components/fields.jsx';
import { Alert, FormMessage } from '../../../components/states.jsx';
import { AuthHeading } from '../AuthLayout.jsx';

export default function ResetPasswordPage() {
  useTitle('Choose a new password');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const token = params.get('token');
  const form = useForm({ password: '' }, async ({ password }) => {
    await api.post('/auth/reset-password', { token, password });
    await refresh(); // every old session has ended
    navigate('/login?changed=1', { replace: true });
  });
  return (
    <>
      <AuthHeading title="Choose a new password" />
      {token ? (
        <form {...form.props} className="space-y-4">
          <FormMessage form={form} />
          <PasswordInput label="New password" autoComplete="new-password" hint={PASSWORD_HINT} {...form.bind('password')} />
          <Button type="submit" size="lg" className="w-full" busy={form.busy}>Save the new password</Button>
        </form>
      ) : <Alert tone="danger" title="This link is not complete">Open the link from your email again, or ask for a new one.</Alert>}
      <p className="mt-7 text-center text-sm"><Link to="/forgot-password" className="link">Ask for a new link</Link></p>
    </>
  );
}
