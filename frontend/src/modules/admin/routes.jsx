// System Administrator module - owner: Yasali Edirimanna (LS04-233057)
import { CreditCard, DatabaseBackup, History, LayoutDashboard, ScrollText, Settings, ShieldCheck, Users } from 'lucide-react';
import { Guard } from '../../app/auth.jsx';
import { page } from '../../app/page.jsx';
import { AuthLayout } from './AuthLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';

export default {
  order: 4,
  routes: [
    {
      element: <AuthLayout />,
      children: [
        { path: '/login', element: <LoginPage /> },
        { path: '/register', element: page(() => import('./pages/RegisterPage.jsx')) },
        { path: '/forgot-password', element: page(() => import('./pages/ForgotPasswordPage.jsx')) },
        { path: '/reset-password', element: page(() => import('./pages/ResetPasswordPage.jsx')) },
      ],
    },
  ],
  staffRoutes: [
    { path: 'profile', element: <Guard>{page(() => import('./pages/StaffProfilePage.jsx'))}</Guard> },
    { path: 'admin', element: page(() => import('./pages/AdminDashboardPage.jsx'), 'users.manage') },
    { path: 'admin/users', element: page(() => import('./pages/UsersPage.jsx'), 'users.manage') },
    { path: 'admin/roles', element: page(() => import('./pages/RolesPage.jsx'), 'roles.manage') },
    { path: 'admin/audit-logs', element: page(() => import('./pages/AuditLogPage.jsx'), 'audit.view') },
    { path: 'admin/login-history', element: page(() => import('./pages/LoginHistoryPage.jsx'), 'audit.view') },
    { path: 'admin/payment-events', element: page(() => import('./pages/PaymentEventsPage.jsx'), 'audit.view') },
    { path: 'admin/settings', element: page(() => import('./pages/SettingsPage.jsx'), 'settings.manage') },
    { path: 'admin/backups', element: page(() => import('./pages/BackupsPage.jsx'), 'backups.manage') },
  ],
  menu: {
    title: 'Administration',
    items: [
      { to: '/staff/admin', label: 'Dashboard', icon: LayoutDashboard, permission: 'users.manage', end: true },
      { to: '/staff/admin/users', label: 'Accounts', icon: Users, permission: 'users.manage' },
      { to: '/staff/admin/roles', label: 'Roles and permissions', icon: ShieldCheck, permission: 'roles.manage' },
      { to: '/staff/admin/audit-logs', label: 'Audit log', icon: ScrollText, permission: 'audit.view' },
      { to: '/staff/admin/login-history', label: 'Login history', icon: History, permission: 'audit.view' },
      { to: '/staff/admin/payment-events', label: 'Payment events', icon: CreditCard, permission: 'audit.view' },
      { to: '/staff/admin/settings', label: 'Settings', icon: Settings, permission: 'settings.manage' },
      { to: '/staff/admin/backups', label: 'Backups', icon: DatabaseBackup, permission: 'backups.manage' },
    ],
  },
};
