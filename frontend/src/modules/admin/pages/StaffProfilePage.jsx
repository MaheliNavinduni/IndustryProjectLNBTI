import { useTitle } from '../../../app/hooks.js';
import { PasswordForm, ProfileForm } from '../../../app/ProfileForms.jsx';
import { PageHeader } from '../../../components/display.jsx';

export default function StaffProfilePage() {
  useTitle('My profile');
  return (
    <>
      <PageHeader title="My profile" />
      <div className="grid gap-6 xl:grid-cols-2"><ProfileForm /><PasswordForm /></div>
    </>
  );
}
