# Business Manager module

**Owner:** I. D. Movindi Disalma (LS04-233018)

Reports, prices, promotions, delivery charges, reviews, and the import and prediction of sales.

## Pages

| Page | Address | What it does |
|---|---|---|
| Dashboard | `/staff/business` | Sales today and this month, orders by status, best sellers, low stock, forecast |
| Sales report | `/staff/business/reports/sales` | By day or month, product and category. Compares wines and glasses. CSV and PDF |
| Inventory report | `/staff/business/reports/inventory` | Stock value, movements and slow products. CSV and PDF |
| Prices and promotions | `/staff/business/promotions` | Prices, promotions with dates, discount codes |
| Delivery charges | `/staff/business/delivery` | Charge per district |
| Reviews | `/staff/business/reviews` | Approve or hide |
| Historical sales | `/staff/business/imports` | CSV and photo import, checking and correcting |
| Sales prediction | `/staff/business/predictions` | Train, forecast, compare with real sales. CSV and PDF |

Import and prediction are explained in [sales-prediction.md](../sales-prediction.md).

## Rules worth knowing

- A **sale** is an order that staff confirmed and that was not cancelled or returned. It counts on the day the customer ordered, in Sri Lankan time.
- A product gets the best running promotion, never two together. A discount code is applied to the subtotal afterwards.
- A percentage can be at most 90, and a price can never fall below zero.
- A price change affects only new orders.
- Delivery charges are marked as samples until somebody saves them.
- Sample sales never appear in reports.

## Files

- Website: `frontend/src/modules/business`
- API: `backend/src/modules/business`
- Prediction program: `ml-service`
- Tests: `backend/tests/business.test.js`, `ml-service/tests`, [test cases](../test-cases/business.md)

## API

| Request | Permission | What it does | Send |
|---|---|---|---|
| `GET /api/business/dashboard` | `dashboard.view` | Numbers and charts for the dashboard |  |
| `GET /api/business/reports/sales` | `reports.view` | Sales report | Query: from, to, groupBy? (`day` `month`), categoryId? (number), productId? (number) |
| `GET /api/business/reports/sales/export` | `reports.view` | Sales report as a file | Query: from, to, groupBy? (`day` `month`), categoryId? (number), productId? (number), format (`csv` `pdf`) |
| `GET /api/business/reports/inventory` | `reports.view` | Inventory report | Query: from, to, categoryId? (number) |
| `GET /api/business/reports/inventory/export` | `reports.view` | Inventory report as a file | Query: from, to, categoryId? (number), format (`csv` `pdf`) |
| `GET /api/business/prices` | `promotions.manage` or `reports.view` or `history.import` | Products with their prices | Query: search?, page?, pageSize? |
| `PUT /api/business/prices/:id` | `promotions.manage` | Change a price | Body: price (number) |
| `GET /api/business/promotions` | `promotions.manage` | List promotions |  |
| `POST /api/business/promotions` | `promotions.manage` | Add a promotion | Body: name, type (`PERCENTAGE` `FIXED`), value (number), startDay, endDay, isActive? (true/false), scope (`ALL` `CATEGORY` `PRODUCT`), productId? (number), categoryId? (number) |
| `PUT /api/business/promotions/:id` | `promotions.manage` | Change a promotion | Body: name, type (`PERCENTAGE` `FIXED`), value (number), startDay, endDay, isActive? (true/false), scope (`ALL` `CATEGORY` `PRODUCT`), productId? (number), categoryId? (number) |
| `GET /api/business/discount-codes` | `promotions.manage` | List discount codes |  |
| `POST /api/business/discount-codes` | `promotions.manage` | Add a discount code | Body: code, type (`PERCENTAGE` `FIXED`), value (number), startDay, endDay, isActive? (true/false), minOrderAmount? (number), maxUses? (number) |
| `PUT /api/business/discount-codes/:id` | `promotions.manage` | Change a discount code | Body: code, type (`PERCENTAGE` `FIXED`), value (number), startDay, endDay, isActive? (true/false), minOrderAmount? (number), maxUses? (number) |
| `GET /api/business/delivery-charges` | `delivery.manage` | Charges of all districts |  |
| `PUT /api/business/delivery-charges` | `delivery.manage` | Save charges | Body: charges (list of { id, fee, isActive }) |
| `GET /api/business/reviews` | `reviews.moderate` | Reviews by state | Query: status? (`PENDING` `APPROVED` `HIDDEN`), page?, pageSize? |
| `PUT /api/business/reviews/:id` | `reviews.moderate` | Approve or hide a review | Body: status (`APPROVED` `HIDDEN`) |
| `GET /api/business/imports` | `history.import` | List imports | Query: page?, pageSize? |
| `POST /api/business/imports` | `history.import` | Upload a CSV file or a picture | File: file. Body: isSample? (`true` `false`) |
| `GET /api/business/imports/:id` | `history.import` | One import with all rows |  |
| `GET /api/business/imports/:id/file` | `history.import` | Show the uploaded file |  |
| `PUT /api/business/imports/:id/rows/:rowId` | `history.import` | Correct, leave out or accept a row | Body: orderDate?, quantity?, amount?, orderReference?, productId? (number), isExcluded? (true/false), allowDuplicate? (true/false) |
| `POST /api/business/imports/:id/commit` | `history.import` | Save the correct rows as sales records |  |
| `DELETE /api/business/imports/:id` | `history.import` | Delete an import and its records |  |
| `GET /api/business/predictions` | `predictions.manage` | Data state, latest model and forecast |  |
| `POST /api/business/predictions` | `predictions.manage` | Train a model | Body: source (`REAL` `SAMPLE`), horizon? (number) |
| `GET /api/business/predictions/export` | `predictions.manage` | Latest forecast as a file | Query: format (`csv` `pdf`) |
