// Customer module - owner: P. G. M. Navinduni (LS04-233024)
import { Guard } from '../../app/auth.jsx';
import { page } from '../../app/page.jsx';
import { NotFoundPage, RouteErrorPage } from '../../app/ErrorPages.jsx';
import { StoreLayout } from './StoreLayout.jsx';
import { AccountLayout } from './AccountLayout.jsx';
import HomePage from './pages/HomePage.jsx';

const SHOP = 'shop.order';

export default {
  hasHomePage: true,
  routes: [
    {
      element: <StoreLayout />,
      children: [
        {
          errorElement: <RouteErrorPage inside />,
          children: [
            { path: '/', element: <HomePage /> },
            { path: '/shop', element: page(() => import('./pages/ShopPage.jsx')) },
            { path: '/shop/:slug', element: page(() => import('./pages/ProductPage.jsx')) },
            { path: '/about', element: page(() => import('./pages/AboutPage.jsx')) },
            { path: '/contact', element: page(() => import('./pages/ContactPage.jsx')) },
            { path: '/faq', element: page(() => import('./pages/FaqPage.jsx')) },
            { path: '/cart', element: page(() => import('./pages/CartPage.jsx'), SHOP) },
            { path: '/checkout', element: page(() => import('./pages/CheckoutPage.jsx'), SHOP) },
            { path: '/order-placed/:orderNumber', element: page(() => import('./pages/OrderPlacedPage.jsx'), SHOP) },
            { path: '/payment/result', element: page(() => import('./pages/PaymentResultPage.jsx'), SHOP) },
            {
              path: '/account',
              element: <Guard permission={SHOP}><AccountLayout /></Guard>,
              children: [
                { index: true, element: page(() => import('./pages/OrdersPage.jsx')) },
                { path: 'orders/:orderNumber', element: page(() => import('./pages/OrderPage.jsx')) },
                { path: 'details', element: page(() => import('./pages/DetailsPage.jsx')) },
                { path: 'addresses', element: page(() => import('./pages/AddressesPage.jsx')) },
                { path: 'reviews', element: page(() => import('./pages/ReviewsPage.jsx')) },
              ],
            },
            { path: '*', element: <NotFoundPage inside /> },
          ],
        },
      ],
    },
  ],
};
