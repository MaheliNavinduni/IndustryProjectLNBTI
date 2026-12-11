import { lazy } from 'react';
import { Guard } from './auth.jsx';

/**
 * Downloads the code of a page only when somebody opens it.
 *   page(() => import('./pages/OrdersPage.jsx'), 'orders.view')
 */
export function page(load, permission) {
  const Page = lazy(load);
  return permission ? <Guard permission={permission}><Page /></Guard> : <Page />;
}
