// Every permission in the system, grouped by the module that owns it.
// The seed script copies this list into the database. The administrator then
// decides, on the Roles and Permissions page, which role has which permission.
export const PERMISSIONS = [
  ['shop.order', 'customer', 'Use the cart, place orders and pay'],
  ['reviews.write', 'customer', 'Review purchased products'],

  ['orders.view', 'sales', 'View all customer orders'],
  ['orders.manage', 'sales', 'Change order status, cancel and return orders'],
  ['payments.view', 'sales', 'View payment slips and transactions'],
  ['payments.verify', 'sales', 'Verify bank transfers and record collections and refunds'],
  ['deliveries.manage', 'sales', 'Record courier and tracking details'],
  ['enquiries.view', 'sales', 'Read contact form enquiries'],

  ['products.manage', 'inventory', 'Add, edit and deactivate products'],
  ['stock.view', 'inventory', 'View stock levels and movements'],
  ['stock.manage', 'inventory', 'Record receipts, adjustments and reorder levels'],
  ['suppliers.manage', 'inventory', 'Manage suppliers'],

  ['dashboard.view', 'business', 'View the business dashboard'],
  ['reports.view', 'business', 'View and export sales and inventory reports'],
  ['promotions.manage', 'business', 'Change prices, promotions and discount codes'],
  ['delivery.manage', 'business', 'Set delivery charges'],
  ['reviews.moderate', 'business', 'Approve or hide reviews'],
  ['history.import', 'business', 'Import historical sales records'],
  ['predictions.manage', 'business', 'Train the prediction model and view predictions'],

  ['users.manage', 'admin', 'Manage staff and customer accounts'],
  ['roles.manage', 'admin', 'Change role permissions'],
  ['audit.view', 'admin', 'View audit logs and login history'],
  ['settings.manage', 'admin', 'Change system and payment gateway settings'],
  ['backups.manage', 'admin', 'Create and restore database backups'],
];

export const ROLES = [
  ['CUSTOMER', 'Customer', 1, 'Buys products, tracks orders and writes reviews', 'customer'],
  ['SALES_STAFF', 'Sales / Order Staff', 2, 'Processes orders, payments and deliveries', 'sales'],
  ['INVENTORY_MANAGER', 'Inventory Manager', 3, 'Maintains products, stock and suppliers', 'inventory'],
  ['BUSINESS_MANAGER', 'Business Manager', 4, 'Reports, prices, promotions and predictions', 'business'],
  ['SYSTEM_ADMIN', 'System Administrator', 5, 'Accounts, security and system settings', 'admin'],
];

export const STAFF_ROLES = ['SALES_STAFF', 'INVENTORY_MANAGER', 'BUSINESS_MANAGER', 'SYSTEM_ADMIN'];

export const DISTRICTS = [
  'Ampara', 'Anuradhapura', 'Badulla', 'Batticaloa', 'Colombo', 'Galle', 'Gampaha', 'Hambantota',
  'Jaffna', 'Kalutara', 'Kandy', 'Kegalle', 'Kilinochchi', 'Kurunegala', 'Mannar', 'Matale', 'Matara',
  'Moneragala', 'Mullaitivu', 'Nuwara Eliya', 'Polonnaruwa', 'Puttalam', 'Ratnapura', 'Trincomalee',
  'Vavuniya',
];

export const MINIMUM_AGE = 21;

// Orders in these states count as sales in every report.
export const SALE_STATUSES = ['CONFIRMED', 'PACKED', 'DISPATCHED', 'DELIVERED'];
