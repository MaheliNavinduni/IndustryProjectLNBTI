import { Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, ScrollRestoration } from 'react-router';
import { Loading } from '../components/states.jsx';
import { useAuth } from './auth.jsx';
import { NotFoundPage, RouteErrorPage } from './ErrorPages.jsx';
import { StaffLayout } from './StaffLayout.jsx';
import { modules } from './modules.js';
import { homeFor } from './paths.js';

function Root() {
  const { loading } = useAuth();
  return (
    <>
      <ScrollRestoration getKey={(location) => location.pathname} />
      {loading ? <Loading className="min-h-dvh" /> : <Suspense fallback={<Loading className="min-h-dvh" />}><Outlet /></Suspense>}
    </>
  );
}

// Until the Customer module is merged, the first page is the sign-in page.
function Home() {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user) : '/login'} replace />;
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <RouteErrorPage />,
    children: [
      ...modules.flatMap((module) => module.routes ?? []),
      {
        path: '/staff',
        element: <StaffLayout />,
        children: [
          { index: true, element: <Home /> },
          { errorElement: <RouteErrorPage inside />, children: modules.flatMap((module) => module.staffRoutes ?? []) },
          { path: '*', element: <NotFoundPage inside /> },
        ],
      },
      ...(modules.some((module) => module.hasHomePage) ? [] : [{ path: '/', element: <Home /> }]),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
