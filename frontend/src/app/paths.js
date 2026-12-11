// Where each kind of user lands after signing in.
const HOMES = {
  CUSTOMER: '/',
  SALES_STAFF: '/staff/sales',
  INVENTORY_MANAGER: '/staff/inventory',
  BUSINESS_MANAGER: '/staff/business',
  SYSTEM_ADMIN: '/staff/admin',
};

export const homeFor = (user) => HOMES[user.role] ?? '/staff/profile';
export const isStaff = (user) => Boolean(user) && user.role !== 'CUSTOMER';

/** Only addresses inside this website are followed after signing in. */
export const safeNext = (next) => (next && /^\/(?![/\\])/.test(next) ? next : null);
