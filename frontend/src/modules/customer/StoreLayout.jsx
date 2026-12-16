import { Suspense, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { LayoutDashboard, LogIn, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { useAuth } from '../../app/auth.jsx';
import { homeFor, isStaff } from '../../app/paths.js';
import { Loading } from '../../components/states.jsx';
import { StoreProvider, useStore } from './store.jsx';

const LINKS = [
  { to: '/shop?category=wines', label: 'Wines', match: (path, search) => path === '/shop' && search.includes('category=wines') },
  { to: '/shop?category=wine-glasses', label: 'Wine glasses', match: (path, search) => path === '/shop' && search.includes('category=wine-glasses') },
  { to: '/about', label: 'Our story' },
  { to: '/faq', label: 'Questions' },
  { to: '/contact', label: 'Contact' },
];

function Links({ className }) {
  const { pathname, search } = useLocation();
  return LINKS.map(({ to, label, match }) => {
    const active = match ? match(pathname, search) : pathname === to;
    return <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={`${className} ${active ? 'text-burgundy underline decoration-gold decoration-2 underline-offset-8' : 'text-body hover:text-burgundy'}`}>{label}</Link>;
  });
}

function AccountLink({ full = false }) {
  const { user } = useAuth();
  const [to, label, Icon] = !user ? ['/login', 'Sign in', LogIn] : isStaff(user) ? [homeFor(user), 'Dashboard', LayoutDashboard] : ['/account', 'My account', UserRound];
  return (
    <NavLink to={to} className="flex min-h-11 items-center gap-2 rounded-sm px-2.5 text-sm font-bold text-body hover:bg-burgundy/8 hover:text-burgundy">
      <Icon size={19} aria-hidden /><span className={full ? '' : 'sr-only sm:not-sr-only'}>{label}</span>
    </NavLink>
  );
}

function CartLink() {
  const { count } = useStore();
  return (
    <Link to="/cart" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`} className="relative grid size-11 place-items-center rounded-sm text-body hover:bg-burgundy/8 hover:text-burgundy">
      <ShoppingBag size={20} aria-hidden />
      {count > 0 && <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-burgundy px-1 text-[0.7rem] font-bold tabular-nums text-on-dark">{count}</span>}
    </Link>
  );
}

function Header() {
  const menu = useRef(null);
  const location = useLocation();
  useEffect(() => { menu.current?.close(); }, [location]);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-cream/95 backdrop-blur-sm">
      <div className="container-page flex h-18 items-center justify-between gap-4">
        <Link to="/" className="font-serif text-[1.7rem] font-bold tracking-[0.06em] text-burgundy">VINT</Link>
        <nav aria-label="Main" className="hidden gap-8 lg:flex"><Links className="text-sm font-bold" /></nav>
        <div className="flex items-center gap-1">
          <AccountLink />
          <CartLink />
          <button type="button" aria-label="Open the menu" onClick={() => menu.current.showModal()} className="grid size-11 place-items-center rounded-sm hover:bg-burgundy/8 lg:hidden"><Menu size={22} /></button>
        </div>
      </div>
      <dialog ref={menu} aria-label="Menu" onClick={(event) => event.target === menu.current && menu.current.close()} className="m-0 ml-auto h-dvh max-h-none w-80 max-w-[88vw] bg-ivory p-6 text-body backdrop:bg-ink/55">
        <div className="mb-6 flex items-center justify-between">
          <span className="font-serif text-2xl font-bold tracking-[0.06em] text-burgundy">VINT</span>
          <button type="button" aria-label="Close the menu" onClick={() => menu.current.close()} className="grid size-11 place-items-center rounded-sm hover:bg-burgundy/8"><X size={22} /></button>
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1"><Links className="rounded-sm py-3 font-serif text-xl font-bold" /></nav>
        <div className="mt-6 border-t border-line pt-4"><AccountLink full /></div>
      </dialog>
    </header>
  );
}

function Footer() {
  const { site } = useStore();
  const social = [['Instagram', site?.instagram], ['Facebook', site?.facebook], ['TikTok', site?.tiktok]].filter(([, url]) => url);
  const link = 'text-on-dark/80 hover:text-on-dark hover:underline';
  return (
    <footer className="on-dark bg-ink text-on-dark">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="font-serif text-3xl font-bold tracking-[0.06em]">VINT</p>
          <p className="mt-3 max-w-xs text-sm text-on-dark/75">{site?.address}</p>
          <p className="mt-6 max-w-xs text-sm text-on-dark/75">For adults aged 21 and over. Please drink responsibly, and never drink and drive.</p>
        </div>
        <nav aria-label="Shop" className="space-y-2.5 text-sm"><p className="font-bold">Shop</p><Link className={`block ${link}`} to="/shop?category=wines">Wines</Link><Link className={`block ${link}`} to="/shop?category=wine-glasses">Wine glasses</Link><Link className={`block ${link}`} to="/account">Track an order</Link></nav>
        <nav aria-label="Help" className="space-y-2.5 text-sm"><p className="font-bold">Help</p><Link className={`block ${link}`} to="/faq">Questions</Link><Link className={`block ${link}`} to="/contact">Contact</Link><Link className={`block ${link}`} to="/about">Our story</Link></nav>
        <div className="space-y-2.5 text-sm">
          <p className="font-bold">Follow us</p>
          {social.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noreferrer" className={`block ${link}`}>{name}</a>)}
          {site?.email && <a href={`mailto:${site.email}`} className={`block break-all ${link}`}>{site.email}</a>}
        </div>
      </div>
    </footer>
  );
}

export const StoreLayout = () => (
  <StoreProvider>
    <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-white focus:px-4 focus:py-2">Skip to the content</a>
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main id="content" className="grow"><Suspense fallback={<Loading className="min-h-[60dvh]" />}><Outlet /></Suspense></main>
      <Footer />
    </div>
  </StoreProvider>
);
