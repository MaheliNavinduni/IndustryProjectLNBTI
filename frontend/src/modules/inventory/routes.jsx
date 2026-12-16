// Inventory Manager module - owner: K. A. Samindi Tharinsa (LS04-233016)
import { Boxes, ClipboardList, LayoutDashboard, Tags, Truck, Wine } from 'lucide-react';
import { page } from '../../app/page.jsx';

const editor = () => import('./pages/ProductEditorPage.jsx');

export default {
  order: 2,
  staffRoutes: [
    { path: 'inventory', element: page(() => import('./pages/InventoryDashboardPage.jsx'), 'stock.view') },
    { path: 'inventory/products', element: page(() => import('./pages/ProductsPage.jsx'), 'products.manage') },
    { path: 'inventory/products/new', element: page(editor, 'products.manage') },
    { path: 'inventory/products/:id', element: page(editor, 'products.manage') },
    { path: 'inventory/categories', element: page(() => import('./pages/CategoriesPage.jsx'), 'products.manage') },
    { path: 'inventory/stock', element: page(() => import('./pages/StockPage.jsx'), 'stock.view') },
    { path: 'inventory/movements', element: page(() => import('./pages/MovementsPage.jsx'), 'stock.view') },
    { path: 'inventory/suppliers', element: page(() => import('./pages/SuppliersPage.jsx'), 'suppliers.manage') },
  ],
  menu: {
    title: 'Inventory',
    items: [
      { to: '/staff/inventory', label: 'Dashboard', icon: LayoutDashboard, permission: 'stock.view', end: true },
      { to: '/staff/inventory/products', label: 'Products', icon: Wine, permission: 'products.manage' },
      { to: '/staff/inventory/categories', label: 'Categories', icon: Tags, permission: 'products.manage' },
      { to: '/staff/inventory/stock', label: 'Stock levels', icon: Boxes, permission: 'stock.view' },
      { to: '/staff/inventory/movements', label: 'Stock movements', icon: ClipboardList, permission: 'stock.view' },
      { to: '/staff/inventory/suppliers', label: 'Suppliers', icon: Truck, permission: 'suppliers.manage' },
    ],
  },
};
