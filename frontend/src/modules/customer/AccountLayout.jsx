import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../../app/auth.jsx';
import { Button } from '../../components/Button.jsx';
import { Loading } from '../../components/states.jsx';
import { PageBanner } from './components/PageBanner.jsx';

const TABS = [['/account', 'Orders'], ['/account/details', 'My details'], ['/account/addresses', 'Addresses'], ['/account/reviews', 'Reviews']];

export function AccountLayout() {
  const { user, signOut } = useAuth();
  return (
    <>
    <PageBanner slim title={`Hello, ${user.name.split(' ')[0]}`} image="story" flip position="50% 72%" />
    <div className="container-page pb-section pt-4">
      <div className="mb-8 flex items-center justify-between gap-4 border-b border-line">
      <nav aria-label="My account" className="flex gap-x-7 overflow-x-auto">
        {TABS.map(([to, label]) => (
          <NavLink key={to} to={to} end={to !== '/account'} className={({ isActive }) => `-mb-px whitespace-nowrap border-b-2 py-3 text-sm font-bold ${isActive ? 'border-burgundy text-burgundy' : 'border-transparent text-muted hover:text-burgundy'}`}>{label}</NavLink>
        ))}
      </nav>
      <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>
      </div>
      <Suspense fallback={<Loading />}><Outlet /></Suspense>
    </div>
    </>
  );
}
