# Customer module

**Owner:** P. G. M. Navinduni (LS04-233024)

The public shop: everything a visitor or customer sees, from the home page to the delivered order.

## Pages

| Page | Address | What it does |
|---|---|---|
| Home | `/` | Introduces the wines. All products come from the database |
| Collection | `/shop` | Wines and glasses with search, filters by category, type, price and stock, sorting and pages |
| Product | `/shop/:slug` | Pictures, description, size, price, stock, matching glass and reviews |
| Register, sign in, password | `/register`, `/login`, `/forgot-password` | Screens are shared with the Admin module, which owns the sign-in rules. Customers must be 21 or older |
| Cart | `/cart` | Change quantities and remove products |
| Checkout | `/checkout` | Address, delivery charge, discount code, payment method |
| VINT Pay | `/vint-pay/:token` | The sandbox payment page |
| Payment result | `/payment/result` | Shows what the API confirmed, with a way to try again |
| Order placed | `/order-placed/:orderNumber` | Order number and next steps. Bank details and slip upload for transfers |
| My account | `/account` | Orders with tracking, details, addresses and reviews |
| Our story, Contact, Questions | `/about`, `/contact`, `/faq` | Information about the business and a contact form |

## Rules worth knowing

- The cart is saved in the database, so it is the same on a phone and a laptop. Guests must sign in to use it.
- The checkout sends the total the customer saw. If a price changed meanwhile, the API answers with the new total and nothing is ordered.
- `placeOrder` in `checkout.service.js` runs one transaction: lock the cart, check stock, calculate prices, reserve stock, create the order and its first payment, empty the cart. A double click therefore creates one order.
- An order can be cancelled by the customer only while it is **Pending**.
- A product can be reviewed only after it was delivered, and a review appears after the Business Manager approves it.
- The payment result page never decides that a payment worked. It asks the API.

## Files

- Website: `frontend/src/modules/customer`, `frontend/src/modules/payments`
- API: `backend/src/modules/customer`, and the checkout part of `backend/src/modules/payments`
- Tests: `backend/tests/customer.test.js`, [test cases](../test-cases/customer.md)

## API

| Request | Permission | What it does | Send |
|---|---|---|---|
| `GET /api/catalogue/categories` | everyone | Categories with their product types |  |
| `GET /api/catalogue/products` | everyone | Search and filter products | Query: category?, type?, search?, minPrice? (number), maxPrice? (number), featured? (`true` `false`), inStock? (`true` `false`), sort? (`featured` `price-asc` `price-desc` `name` `newest`), page?, pageSize? |
| `GET /api/catalogue/products/:slug` | everyone | One product with its matching glass |  |
| `GET /api/catalogue/products/:slug/reviews` | everyone | Approved reviews | Query: page?, pageSize? |
| `GET /api/site` | everyone | Business details, social links and districts |  |
| `POST /api/contact` | everyone | Send a contact message | Body: name, email, phone?, subject, message |
| `GET /api/cart` | `shop.order` | The cart with prices |  |
| `POST /api/cart/items` | `shop.order` | Add a product | Body: productId (number), quantity? (number) |
| `PUT /api/cart/items/:productId` | `shop.order` | Change a quantity | Body: quantity (number) |
| `DELETE /api/cart/items/:productId` | `shop.order` | Remove a product |  |
| `POST /api/checkout/quote` | `shop.order` | Calculate delivery and discount before ordering | Body: district? (one of the 25 districts), discountCode? |
| `POST /api/orders` | `shop.order` | Place an order | Body: recipientName, phone, addressLine1, addressLine2?, city, district (one of the 25 districts), customerNote?, paymentMethod (`COD` `BANK_TRANSFER` `VINT_PAY`), discountCode?, expectedTotal (number), saveAddress? (true/false), ageConfirmed (`true`) |
| `GET /api/orders` | `shop.order` | Own orders | Query: page?, pageSize? |
| `GET /api/orders/:orderNumber` | `shop.order` | One own order |  |
| `POST /api/orders/:orderNumber/cancel` | `shop.order` | Cancel a pending order | Body: reason? |
| `GET /api/account/addresses` | `shop.order` | Saved addresses |  |
| `POST /api/account/addresses` | `shop.order` | Add an address | Body: label, recipientName, phone, line1, line2?, city, district (one of the 25 districts), isDefault? (true/false) |
| `PUT /api/account/addresses/:id` | `shop.order` | Change an address | Body: label, recipientName, phone, line1, line2?, city, district (one of the 25 districts), isDefault? (true/false) |
| `DELETE /api/account/addresses/:id` | `shop.order` | Remove an address |  |
| `GET /api/account/reviews` | `reviews.write` | Own reviews and products to review |  |
| `PUT /api/account/reviews` | `reviews.write` | Write or change a review | Body: productId (number), rating (number), comment |
| `DELETE /api/account/reviews/:productId` | `reviews.write` | Remove a review |  |

Payment routes are in [payments.md](../payments.md#api). Sign-in routes are in [admin.md](admin.md#api).
