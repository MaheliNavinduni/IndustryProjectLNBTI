import { useTitle } from '../../../app/hooks.js';
import { PasswordForm, ProfileForm } from '../../../app/ProfileForms.jsx';

export default function DetailsPage() {
  useTitle('My details');
  return <div className="grid items-start gap-6 lg:grid-cols-2"><ProfileForm /><PasswordForm /></div>;
}
