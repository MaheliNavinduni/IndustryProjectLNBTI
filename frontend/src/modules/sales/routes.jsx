// Sales / Order Staff module - owner: W. A. Rashandi Tharushika (LS04-233046)
import { Banknote, LayoutDashboard, Mail, ShoppingBag, Truck, Undo2 } from 'lucide-react';
import { page } from '../../app/page.jsx';

export default {
  order: 1,
  staffRoutes: [
    { path: 'sales', element: page(() => import('./pages/SalesDashboardPage.jsx'), 'orders.view') },
    { path: 'sales/orders', element: page(() => import('./pages/OrdersPage.jsx'), 'orders.view') },
    { path: 'sales/orders/:orderNumber', element: page(() => import('./pages/OrderPage.jsx'), 'orders.view') },
    { path: 'sales/payments', element: page(() => import('./pages/PaymentsPage.jsx'), 'payments.view') },
    { path: 'sales/deliveries', element: page(() => import('./pages/DeliveriesPage.jsx'), 'orders.view') },
    { path: 'sales/cancellations', element: page(() => import('./pages/CancellationsPage.jsx'), 'orders.view') },
    { path: 'sales/enquiries', element: page(() => import('./pages/EnquiriesPage.jsx'), 'enquiries.view') },
  ],
  menu: {
    title: 'Sales',
    items: [
      { to: '/staff/sales', label: 'Dashboard', icon: LayoutDashboard, permission: 'orders.view', end: true },
      { to: '/staff/sales/orders', label: 'Orders', icon: ShoppingBag, permission: 'orders.view' },
      { to: '/staff/sales/payments', label: 'Payments', icon: Banknote, permission: 'payments.view' },
      { to: '/staff/sales/deliveries', label: 'Deliveries', icon: Truck, permission: 'orders.view' },
      { to: '/staff/sales/cancellations', label: 'Cancelled and returned', icon: Undo2, permission: 'orders.view' },
      { to: '/staff/sales/enquiries', label: 'Enquiries', icon: Mail, permission: 'enquiries.view' },
    ],
  },
};
