// Business Manager module - owner: I. D. Movindi Disalma (LS04-233018)
import { ChartColumn, FileUp, LayoutDashboard, PackageSearch, Star, Tag, TrendingUp, Truck } from 'lucide-react';
import { page } from '../../app/page.jsx';

export default {
  order: 3,
  staffRoutes: [
    { path: 'business', element: page(() => import('./pages/BusinessDashboardPage.jsx'), 'dashboard.view') },
    { path: 'business/reports/sales', element: page(() => import('./pages/SalesReportPage.jsx'), 'reports.view') },
    { path: 'business/reports/inventory', element: page(() => import('./pages/InventoryReportPage.jsx'), 'reports.view') },
    { path: 'business/promotions', element: page(() => import('./pages/PromotionsPage.jsx'), 'promotions.manage') },
    { path: 'business/delivery', element: page(() => import('./pages/DeliveryChargesPage.jsx'), 'delivery.manage') },
    { path: 'business/reviews', element: page(() => import('./pages/ReviewModerationPage.jsx'), 'reviews.moderate') },
    { path: 'business/imports', element: page(() => import('./pages/ImportsPage.jsx'), 'history.import') },
    { path: 'business/imports/:id', element: page(() => import('./pages/ImportReviewPage.jsx'), 'history.import') },
    { path: 'business/predictions', element: page(() => import('./pages/PredictionsPage.jsx'), 'predictions.manage') },
  ],
  menu: {
    title: 'Business',
    items: [
      { to: '/staff/business', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view', end: true },
      { to: '/staff/business/reports/sales', label: 'Sales report', icon: ChartColumn, permission: 'reports.view' },
      { to: '/staff/business/reports/inventory', label: 'Inventory report', icon: PackageSearch, permission: 'reports.view' },
      { to: '/staff/business/promotions', label: 'Prices and promotions', icon: Tag, permission: 'promotions.manage' },
      { to: '/staff/business/delivery', label: 'Delivery charges', icon: Truck, permission: 'delivery.manage' },
      { to: '/staff/business/reviews', label: 'Reviews', icon: Star, permission: 'reviews.moderate' },
      { to: '/staff/business/imports', label: 'Historical sales', icon: FileUp, permission: 'history.import' },
      { to: '/staff/business/predictions', label: 'Sales prediction', icon: TrendingUp, permission: 'predictions.manage' },
    ],
  },
};
