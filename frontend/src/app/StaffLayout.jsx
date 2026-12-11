import { Suspense, useEffect, useRef } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { LogOut, Menu, Store, UserRound, X } from 'lucide-react';
import { Loading } from '../components/states.jsx';
import { Guard, useAuth } from './auth.jsx';
import { staffMenus } from './modules.js';
import { homeFor, isStaff } from './paths.js';

const itemClass = ({ isActive }) =>
  `flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-semibold transition-colors ${
    isActive ? 'bg-burgundy-mid text-on-dark' : 'text-on-dark/75 hover:bg-white/8 hover:text-on-dark'}`;

function SideMenu() {
  const { user, can, signOut } = useAuth();
  const menus = staffMenus
    .map((menu) => ({ ...menu, items: menu.items.filter((item) => can(item.permission)) }))
    .filter((menu) => menu.items.length);
  return (
    <div className="on-dark flex h-full flex-col bg-ink text-on-dark">
      <Link to={homeFor(user)} className="flex items-baseline gap-2 px-6 py-6 font-serif text-xl font-bold tracking-wide">
        VINT <span className="font-sans text-xs font-semibold tracking-normal text-on-dark/60">Staff</span>
      </Link>
      <nav aria-label="Staff menu" className="grow space-y-6 overflow-y-auto px-3 pb-6">
        {menus.map((menu) => (
          <div key={menu.title}>
            {menus.length > 1 && <p className="px-3 pb-2 text-xs font-semibold text-on-dark/60">{menu.title}</p>}
            <ul className="space-y-1">
              {menu.items.map(({ to, label, icon: Icon, end }) => (
                <li key={to}><NavLink to={to} end={end} className={itemClass}><Icon size={18} aria-hidden />{label}</NavLink></li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <NavLink to="/staff/profile" className={itemClass}>
          <UserRound size={18} aria-hidden />
          <span className="min-w-0"><span className="block truncate">{user.name}</span><span className="block text-xs font-medium text-on-dark/60">{user.roleName}</span></span>
        </NavLink>
        <Link to="/" className={itemClass({ isActive: false })}><Store size={18} aria-hidden />View the shop</Link>
        <button type="button" onClick={signOut} className={`w-full ${itemClass({ isActive: false })}`}><LogOut size={18} aria-hidden />Sign out</button>
      </div>
    </div>
  );
}

function Layout() {
  const { user } = useAuth();
  const drawer = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => { drawer.current?.close(); }, [pathname]);

  if (!isStaff(user)) return <Navigate to="/" replace />;
  return (
    <div className="min-h-dvh bg-ivory-soft lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-white focus:px-4 focus:py-2">Skip to the content</a>
      <aside className="sticky top-0 hidden h-dvh lg:block"><SideMenu /></aside>
      <header className="on-dark sticky top-0 z-30 flex items-center justify-between bg-ink px-gutter py-3 text-on-dark lg:hidden">
        <span className="font-serif text-lg font-bold tracking-wide">VINT</span>
        <button type="button" onClick={() => drawer.current.showModal()} aria-label="Open the menu" className="-mr-2 rounded p-2 hover:bg-white/10"><Menu /></button>
      </header>
      <dialog
        ref={drawer}
        aria-label="Menu"
        onClick={(event) => event.target === drawer.current && drawer.current.close()}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-ink backdrop:bg-ink/60 lg:hidden"
      >
        <button type="button" onClick={() => drawer.current.close()} aria-label="Close the menu" className="on-dark absolute right-3 top-5 rounded p-2 text-on-dark hover:bg-white/10"><X size={20} /></button>
        <SideMenu />
      </dialog>
      <main id="content" className="min-w-0 px-gutter py-8 lg:py-10">
        <div className="mx-auto max-w-page"><Suspense fallback={<Loading />}><Outlet /></Suspense></div>
      </main>
    </div>
  );
}

export const StaffLayout = () => <Guard><Layout /></Guard>;
