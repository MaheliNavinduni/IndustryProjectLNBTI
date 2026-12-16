# Architecture

```mermaid
flowchart LR
  browser["Browser<br>React website"]
  api["API<br>Node.js and Express"]
  db[("PostgreSQL")]
  files[("storage folder<br>images, slips, scans, backups")]
  ml["Prediction service<br>Python and scikit-learn"]
  mail["Email server<br>or outbox folder"]

  browser -- "/api, session cookie" --> api
  api -- Prisma --> db
  api --> files
  api -- "monthly sales" --> ml
  api --> mail

  subgraph api_box [Inside the API]
    shop["Shop side of payments"]
    gate["VINT Pay sandbox"]
    gate -- "signed callback" --> shop
    shop -- "verify" --> gate
  end
  api --- api_box
```

The system has three tiers, as planned in the proposal: the website, the API and the database. The prediction service is a small separate program because the machine learning tools are written in Python.

## One request, step by step

1. The browser sends a request to `/api/...`. The session cookie goes with it.
2. General checks run: security headers, request limit, and the origin check that stops other websites from sending requests.
3. `attachUser` reads the session, so the API knows who is asking.
4. `requirePermission('orders.manage')` refuses the request when the role does not have that permission.
5. `validate(...)` checks every field with Zod and sends back clear messages for the form.
6. The controller calls a service. Services hold the business rules and use the database.
7. Errors go to one error handler, so every answer has the same shape.

## Folders in a module

```
backend/src/modules/sales/
  index.js          registers the routes
  routes/           address + permission + validation
  validation/       what each request may contain
  controllers/      turns a request into a service call
  services/         business rules and database work

frontend/src/modules/sales/
  routes.jsx        pages, menu entries and permissions
  pages/            one file per page
  components/       parts used by several pages of this module
```

## How the modules use each other

The arrows mean "needs". There are no circles, so the modules can be merged from left to right.

```mermaid
flowchart LR
  shared[Shared core] --> admin[Admin<br>sign-in, permissions] --> inventory[Inventory<br>stock] --> payments[Payments<br>VINT Pay] --> sales[Sales<br>orders] --> customer[Customer<br>shop] --> business[Business<br>reports]
```

## Important decisions

| Decision | Reason |
|---|---|
| The session is an httpOnly cookie with a signed JWT that points to a session row | Page scripts cannot steal it, and an account can be signed out immediately |
| Permissions are stored in the database and checked on every request | The administrator can change them without new code |
| Placing an order, changing its status and moving stock run in one transaction with a row lock | Two customers can never buy the same last bottle, and a failure never leaves half an order |
| `Inventory` has `onHand` and `reserved` | Available = on hand − reserved. An order reserves, a confirmation deducts, a cancellation releases |
| Order items keep a copy of the name and price | Old orders stay correct after a price change |
| Each payment attempt is a new `Payment` row | The complete payment history is kept |
| Prices, totals and discounts are always calculated by the API | The browser cannot change what a customer pays |
| Dates are stored in UTC and reported in Sri Lankan time | An order at 00:30 belongs to the right day |
| Sample sales and real sales are never mixed | Invented data can never influence a real prediction |

## Security summary

Passwords use bcrypt (cost 12). Five wrong passwords lock an account for 15 minutes. Staff sessions end after 30 minutes without activity. Sign-in, email and upload routes have stricter request limits. Uploaded images are checked by their content and get random names. Payment slips and scanned records can be opened only by permitted staff. Secrets stay in `.env` or encrypted in the database. Important changes are written to the audit log with the old and new values.
