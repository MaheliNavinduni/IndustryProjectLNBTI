# Inventory Manager module

**Owner:** K. A. Samindi Tharinsa (LS04-233016)

Products, stock, suppliers and the history of every stock change.

## Pages

| Page | Address | What it does |
|---|---|---|
| Dashboard | `/staff/inventory` | Low and empty stock, latest movements |
| Products | `/staff/inventory/products` | Add, edit, hide and show products. Upload pictures |
| Categories | `/staff/inventory/categories` | Wines, Wine Glasses and new categories |
| Stock levels | `/staff/inventory/stock` | On hand, reserved and available. Reorder level |
| Stock movements | `/staff/inventory/movements` | Who changed what, when and why |
| Suppliers | `/staff/inventory/suppliers` | Contact details and deliveries |

## How stock is counted

`available = on hand − reserved`

| Event | On hand | Reserved | Movement type |
|---|---|---|---|
| A customer places an order | | + | RESERVATION |
| Staff confirm the order | − | − | DEDUCTION |
| A pending order is cancelled | | − | RELEASE |
| A confirmed order is cancelled or returned | + | | RETURN |
| Goods arrive from a supplier | + | | RECEIPT |
| Breakage, damage or a count | + or − | | ADJUSTMENT |

## Rules worth knowing

- Only `stock.service.js` changes stock. It locks the row, checks the result and writes a movement in the same transaction. The Customer and Sales modules call it.
- Stock can never go below the quantity that is reserved for orders.
- An adjustment always needs a reason.
- Products are hidden, not deleted, because old orders refer to them.
- **Low stock** means that the available quantity reached the reorder level.
- Uploaded pictures are checked by their content. A renamed program is refused.

## Files

- Website: `frontend/src/modules/inventory`
- API: `backend/src/modules/inventory`
- Tests: `backend/tests/inventory.test.js`, [test cases](../test-cases/inventory.md)

## API

| Request | Permission | What it does | Send |
|---|---|---|---|
| `GET /api/inventory/dashboard` | `stock.view` | Numbers and alerts for the dashboard |  |
| `GET /api/inventory/products` | `products.manage` or `stock.view` | List products | Query: search?, categoryId? (number), active? (`true` `false`), page?, pageSize? |
| `POST /api/inventory/products` | `products.manage` | Add a product | Body: sku, name, description, type?, volumeMl? (number), capacityMl? (number), price (number), categoryId (number), pairedGlassId? (number), isFeatured? (true/false), reorderLevel? (number) |
| `GET /api/inventory/products/:id` | `products.manage` | One product |  |
| `PUT /api/inventory/products/:id` | `products.manage` | Change a product | Body: sku, name, description, type?, volumeMl? (number), capacityMl? (number), price (number), categoryId (number), pairedGlassId? (number), isFeatured? (true/false), reorderLevel? (number) |
| `PUT /api/inventory/products/:id/status` | `products.manage` | Show or hide a product | Body: isActive (true/false) |
| `POST /api/inventory/products/:id/images` | `products.manage` | Add a picture | File: image. Body: altText? |
| `DELETE /api/inventory/products/:id/images/:imageId` | `products.manage` | Remove a picture |  |
| `PUT /api/inventory/products/:id/images/:imageId/main` | `products.manage` | Use as main picture |  |
| `GET /api/inventory/categories` | `products.manage` or `stock.view` or `reports.view` or `promotions.manage` | List categories |  |
| `POST /api/inventory/categories` | `products.manage` | Add a category | Body: name, kind (`WINE` `GLASS` `OTHER`), description? |
| `PUT /api/inventory/categories/:id` | `products.manage` | Change a category | Body: name, kind (`WINE` `GLASS` `OTHER`), description? |
| `GET /api/inventory/stock` | `stock.view` | Stock levels | Query: search?, status? (`IN_STOCK` `LOW_STOCK` `OUT_OF_STOCK`), categoryId? (number), includeInactive? (`true` `false`), page?, pageSize? |
| `PUT /api/inventory/stock/:id/reorder-level` | `stock.manage` | Set the reorder level | Body: reorderLevel (number) |
| `POST /api/inventory/receipts` | `stock.manage` | Record goods from a supplier | Body: productId (number), supplierId (number), quantity (number), unitCost? (number), referenceNo?, note? |
| `POST /api/inventory/adjustments` | `stock.manage` | Record breakage, damage or a count | Body: productId (number), reason (`BREAKAGE` `DAMAGE` `COUNT_CORRECTION` `OTHER`), quantity? (number), countedQuantity? (number), change? (number), note? |
| `GET /api/inventory/movements` | `stock.view` | Stock history | Query: productId? (number), supplierId? (number), type? (`RECEIPT` `ADJUSTMENT` `RESERVATION` `RELEASE` `DEDUCTION` `RETURN`), from?, to?, page?, pageSize? |
| `GET /api/inventory/suppliers` | `suppliers.manage` or `stock.manage` | List suppliers | Query: search?, active? (`true` `false`), page?, pageSize? |
| `POST /api/inventory/suppliers` | `suppliers.manage` | Add a supplier | Body: name, contactPerson?, phone?, email?, address?, notes?, isActive? (true/false) |
| `GET /api/inventory/suppliers/:id` | `suppliers.manage` | One supplier with deliveries |  |
| `PUT /api/inventory/suppliers/:id` | `suppliers.manage` | Change a supplier | Body: name, contactPerson?, phone?, email?, address?, notes?, isActive? (true/false) |
