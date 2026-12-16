import { Suspense } from 'react';
import { Link, Outlet } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Loading } from '../../components/states.jsx';

export const AuthLayout = () => (
  <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <div className="relative hidden bg-ink lg:block">
      <img src="/images/site/legacy.webp" alt="" className="absolute inset-0 size-full object-cover opacity-85" />
    </div>
    <main className="flex min-h-dvh flex-col px-gutter py-6">
      <div className="flex items-center justify-between">
        <Link to="/" className="font-serif text-2xl font-bold tracking-wide text-burgundy">VINT</Link>
        <Link to="/" className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-burgundy"><ArrowLeft size={16} aria-hidden />Back to the shop</Link>
      </div>
      <div className="m-auto w-full max-w-md py-10"><Suspense fallback={<Loading />}><Outlet /></Suspense></div>
    </main>
  </div>
);

export const AuthHeading = ({ title, children }) => (
  <div className="mb-7"><h1 className="text-3xl">{title}</h1>{children && <p className="mt-2 text-muted">{children}</p>}</div>
);
