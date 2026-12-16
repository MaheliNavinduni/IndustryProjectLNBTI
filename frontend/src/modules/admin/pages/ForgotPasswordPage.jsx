import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../../app/api.js';
import { useForm, useTitle } from '../../../app/hooks.js';
import { Button } from '../../../components/Button.jsx';
import { Input } from '../../../components/fields.jsx';
import { Alert, FormMessage } from '../../../components/states.jsx';
import { AuthHeading } from '../AuthLayout.jsx';

export default function ForgotPasswordPage() {
  useTitle('Forgot password');
  const [sent, setSent] = useState('');
  const form = useForm({ email: '' }, async (values) => setSent((await api.post('/auth/forgot-password', values)).message));
  return (
    <>
      <AuthHeading title="Forgot your password?">Enter your email address and we will send a link to choose a new one.</AuthHeading>
      {sent ? <Alert tone="success" title="Check your email">{sent}</Alert> : (
        <form {...form.props} className="space-y-4">
          <FormMessage form={form} />
          <Input label="Email" type="email" autoComplete="email" {...form.bind('email')} />
          <Button type="submit" size="lg" className="w-full" busy={form.busy}>Send the link</Button>
        </form>
      )}
      <p className="mt-7 text-center text-sm"><Link to="/login" className="link">Back to sign in</Link></p>
    </>
  );
}
