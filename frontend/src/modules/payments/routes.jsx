// VINT Pay sandbox page - shared by the Customer and Sales modules.
// It stands alone, without the header of the shop, like a real payment page.
import { page } from '../../app/page.jsx';

export default {
  routes: [{ path: '/vint-pay/:token', element: page(() => import('./VintPayPage.jsx')) }],
};
