# System Administrator module

**Owner:** Yasali Edirimanna (LS04-233057)

Accounts, sign-in, permissions, settings, backups and the audit log. Every other module uses the sign-in and the permission check of this module.

## Pages

| Page | Address | What it does |
|---|---|---|
| Sign in, register, reset password | `/login`, `/register`, `/forgot-password`, `/reset-password` | For customers and staff |
| Dashboard | `/staff/admin` | Accounts, failed sign-ins, important changes |
| Accounts | `/staff/admin/users` | Invite staff, change roles, suspend, activate and unlock |
| Roles and permissions | `/staff/admin/roles` | Choose what each role may do |
| Audit log | `/staff/admin/audit-logs` | Who changed what, with old and new values |
| Login history | `/staff/admin/login-history` | Successful and failed sign-ins |
| Payment events | `/staff/admin/payment-events` | Every VINT Pay callback, also refused ones |
| Settings | `/staff/admin/settings` | Business and bank details, email, VINT Pay |
| Backups | `/staff/admin/backups` | Create, download and restore |

## Rules worth knowing

- An administrator never chooses a password for somebody else. New staff get an email with a link that works once.
- Five wrong passwords lock the account for 15 minutes. An administrator can unlock it earlier.
- Suspending an account or changing its password ends all its sessions at once.
- Staff are signed out after 30 minutes without activity.
- A changed permission works with the next request. The administrator role cannot remove its own access, and administrators cannot suspend themselves.
- The password reset answers the same for every email address, so nobody can find out who has an account.
- The VINT Pay signing secret is stored encrypted. It is shown once when it is created and never again.
- To protect a route in any module: `requirePermission('orders.view')` from `middleware/auth.js`.

## Files

- Website: `frontend/src/modules/admin`, `frontend/src/app/auth.jsx`
- API: `backend/src/modules/admin`
- Tests: `backend/tests/admin.test.js`, [test cases](../test-cases/admin.md)

## API

| Request | Permission | What it does | Send |
|---|---|---|---|
| `POST /api/auth/register` | everyone | Create a customer account (age 21 or older) | Body: name, email, phone, dateOfBirth, ageConfirmed (`true`), password |
| `POST /api/auth/login` | everyone | Sign in | Body: email, password |
| `POST /api/auth/logout` | everyone | Sign out |  |
| `GET /api/auth/me` | everyone | The signed-in user, or `null` |  |
| `POST /api/auth/forgot-password` | everyone | Send a link for a new password | Body: email |
| `POST /api/auth/reset-password` | everyone | Choose a new password with the link | Body: token, password |
| `PUT /api/auth/profile` | any signed-in user | Change own name and phone | Body: name, phone |
| `PUT /api/auth/password` | any signed-in user | Change own password | Body: currentPassword, newPassword |
| `GET /api/admin/dashboard` | `users.manage` | Numbers for the dashboard |  |
| `GET /api/admin/users` | `users.manage` | List accounts | Query: type? (`staff` `customer`), role? (`SALES_STAFF` `INVENTORY_MANAGER` `BUSINESS_MANAGER` `SYSTEM_ADMIN`), status? (`ACTIVE` `SUSPENDED` `LOCKED`), search?, page?, pageSize? |
| `POST /api/admin/users` | `users.manage` | Invite a staff member by email | Body: name, phone, role (`SALES_STAFF` `INVENTORY_MANAGER` `BUSINESS_MANAGER` `SYSTEM_ADMIN`), email |
| `PUT /api/admin/users/:id` | `users.manage` | Change name, phone or role | Body: name, phone, role (`SALES_STAFF` `INVENTORY_MANAGER` `BUSINESS_MANAGER` `SYSTEM_ADMIN`) |
| `PUT /api/admin/users/:id/status` | `users.manage` | Suspend or activate | Body: status (`ACTIVE` `SUSPENDED`), reason? |
| `POST /api/admin/users/:id/unlock` | `users.manage` | Unlock after wrong passwords |  |
| `POST /api/admin/users/:id/password-link` | `users.manage` | Send a new password link |  |
| `GET /api/admin/roles` | `roles.manage` | Roles with their permissions |  |
| `PUT /api/admin/roles/:id/permissions` | `roles.manage` | Change the permissions of a role | Body: permissions (list of text) |
| `GET /api/admin/audit-logs` | `audit.view` | Audit log | Query: from?, to?, action?, entity?, search?, page?, pageSize? |
| `GET /api/admin/audit-logs/filters` | `audit.view` | Values for the audit log filters |  |
| `GET /api/admin/login-history` | `audit.view` | Sign-in history | Query: from?, to?, result? (`success` `failed`), search?, page?, pageSize? |
| `GET /api/admin/payment-events` | `audit.view` | VINT Pay callbacks and payment events | Query: from?, to?, search?, callbackStatus? (`NOT_A_CALLBACK` `PROCESSED` `DUPLICATE` `REJECTED`), page?, pageSize? |
| `GET /api/admin/settings` | `settings.manage` | Read all settings, without secrets |  |
| `PUT /api/admin/settings` | `settings.manage` | Change settings | Body: any of the keys from `GET /api/admin/settings` |
| `POST /api/admin/settings/vintpay-secret` | `settings.manage` | Create a new signing secret. It is shown once |  |
| `GET /api/admin/backups` | `backups.manage` | List backups |  |
| `POST /api/admin/backups` | `backups.manage` | Make a backup |  |
| `GET /api/admin/backups/:name` | `backups.manage` | Download a backup |  |
| `POST /api/admin/backups/:name/restore` | `backups.manage` | Restore a backup. `confirmation` is the file name | Body: confirmation |
