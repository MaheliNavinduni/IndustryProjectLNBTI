# Sales / Order Staff module

**Owner:** W. A. Rashandi Tharushika (LS04-233046)

Staff see new orders, check payments, pack and send parcels, and handle cancellations and returns.

## Pages

| Page | Address | What it does |
|---|---|---|
| Dashboard | `/staff/sales` | New orders, slips to check, orders ready to pack or send, refunds due |
| Orders | `/staff/sales/orders` | Search by order number or customer. Filter by stage, payment, method and date |
| Order | `/staff/sales/orders/:orderNumber` | Items, address, payment history, next step, packing slip and invoice (PDF) |
| Payments | `/staff/sales/payments` | Slips to approve or reject, cash, VINT Pay references, refunds |
| Deliveries | `/staff/sales/deliveries` | Courier name and tracking number |
| Cancelled and returned | `/staff/sales/cancellations` | Reasons and refunds |
| Enquiries | `/staff/sales/enquiries` | Messages from the contact form |

## Order stages

```mermaid
stateDiagram-v2
  [*] --> PENDING : customer orders, stock is reserved
  PENDING --> CONFIRMED : payment is fine, stock is deducted
  CONFIRMED --> PACKED
  PACKED --> DISPATCHED : courier and tracking number
  DISPATCHED --> DELIVERED
  PENDING --> CANCELLED : reserved stock is released
  CONFIRMED --> CANCELLED : stock is put back
  PACKED --> CANCELLED : stock is put back
  DISPATCHED --> RETURNED : stock is put back
  DELIVERED --> RETURNED : stock is put back
```

## Rules worth knowing

- The allowed steps are written once, in `transitions.js`. Skipping or going back is refused.
- Bank transfer and VINT Pay orders must be **Paid** before they can be confirmed. Cash orders can be confirmed before payment.
- Two staff members who press Confirm together deduct the stock only once, because the order row is locked.
- A paid order that is cancelled or returned becomes **Refund due**. Staff return the money outside the system and record how.
- The customer gets an email after every change of stage. A mail problem never stops the order.
- Returned bottles go back to stock. If one is broken, the Inventory Manager records a breakage afterwards.

## Files

- Website: `frontend/src/modules/sales`
- API: `backend/src/modules/sales`, and `services` in `backend/src/modules/payments`
- Tests: `backend/tests/sales.test.js`, `backend/tests/payments.test.js`, [test cases](../test-cases/sales.md)

## API

| Request | Permission | What it does | Send |
|---|---|---|---|
| `GET /api/sales/dashboard` | `orders.view` | Numbers for the dashboard |  |
| `GET /api/sales/orders` | `orders.view` | List orders. `status` and `paymentStatus` accept several values, separated by commas | Query: from?, to?, search?, status?, paymentMethod? (`COD` `BANK_TRANSFER` `VINT_PAY`), paymentStatus?, page?, pageSize? |
| `GET /api/sales/orders/:orderNumber` | `orders.view` | One order with payments and history |  |
| `PUT /api/sales/orders/:orderNumber/status` | `orders.manage` | Next stage. `DISPATCHED` needs courier and tracking number | Body: status (`CONFIRMED` `PACKED` `DISPATCHED` `DELIVERED`), note?, courierName and trackingNumber (only for `DISPATCHED`) |
| `POST /api/sales/orders/:orderNumber/cancel` | `orders.manage` | Cancel an order | Body: reason |
| `POST /api/sales/orders/:orderNumber/return` | `orders.manage` | Record a return | Body: reason |
| `PUT /api/sales/orders/:orderNumber/delivery` | `deliveries.manage` | Correct courier details | Body: courierName, trackingNumber, note? |
| `GET /api/sales/orders/:orderNumber/invoice` | `orders.view` | Invoice as PDF |  |
| `GET /api/sales/orders/:orderNumber/packing-slip` | `orders.view` | Packing slip as PDF |  |
| `GET /api/sales/payments` | `payments.view` | List payment attempts | Query: from?, to?, search?, method? (`COD` `BANK_TRANSFER` `VINT_PAY`), status?, page?, pageSize? |
| `GET /api/sales/payments/:id/slip` | `payments.view` | Show the uploaded slip |  |
| `POST /api/sales/payments/:id/review` | `payments.verify` | Approve or reject a slip | Body: approve (true/false), reason? |
| `POST /api/sales/payments/:id/collect` | `payments.verify` | Cash was collected |  |
| `POST /api/sales/payments/:id/refund` | `payments.verify` | Money was returned | Body: note |
| `POST /api/sales/payments/:id/recheck` | `payments.verify` | Ask VINT Pay for the result |  |
| `GET /api/sales/enquiries` | `enquiries.view` | Messages from the contact form | Query: handled? (`true` `false`), page?, pageSize? |
| `PUT /api/sales/enquiries/:id` | `enquiries.view` | Mark a message as done or open | Body: handled (true/false) |
