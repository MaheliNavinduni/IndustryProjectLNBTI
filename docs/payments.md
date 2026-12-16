# Payments and the VINT Pay sandbox

Customers can choose three methods.

| Method | How it becomes paid |
|---|---|
| Cash on delivery | Sales staff record the cash when the parcel is delivered |
| Bank transfer | The customer uploads a photo of the slip. Sales staff check it, then approve it or reject it with a reason |
| VINT Pay (sandbox) | The customer chooses a test result. The gateway tells the shop with a signed callback, and the shop verifies it |

> **VINT Pay is not a real payment company.** It is part of this project and shows how a hosted payment page works. It has no card form, contacts no bank and moves no money. It is not certified to handle cards and must never be presented as a real payment service. For real online payments, VINT Wine must sign up with a licensed provider, and the folder `backend/src/modules/payments/vintpay` must be replaced by that provider's connection.

## What happens in an online payment

```mermaid
sequenceDiagram
  actor C as Customer
  participant S as Shop API
  participant G as VINT Pay sandbox
  C->>S: Place order (VINT_PAY)
  S->>S: Check prices and stock, reserve stock
  S->>G: Create session (reference, amount)
  S-->>C: Address of the VINT Pay page
  C->>G: Choose a test result
  G->>S: Callback with HMAC signature
  S->>S: Check signature, amount and event id
  S->>G: Is this result true?
  G-->>S: Confirmed
  S->>S: Update the payment once
  C->>S: Return page asks for the result
  S-->>C: Paid, failed, cancelled, pending or timed out
```

## Test results

| Choice | Payment becomes | Customer can |
|---|---|---|
| Success | Paid | see the confirmation |
| Failed | Failed | try again or change the method |
| Cancelled | Cancelled | try again or change the method |
| Pending | Pending | wait. The payment later succeeds or fails on the VINT Pay page |
| Timeout | Timed out | try again or change the method |
| Network error | Failed | The callback gets lost on purpose. The shop finds the result by asking the gateway |

The order keeps its number and its stock through all of these. Every attempt stays in the payment history.

## How the shop is protected

- The browser's return page never marks an order as paid. Only a verified callback or a direct check with the gateway can.
- The signature is `HMAC-SHA256(request body, VINTPAY_WEBHOOK_SECRET)` in hexadecimal, sent in the header `X-VintPay-Signature`. A wrong signature is refused and recorded.
- The amount, currency, reference and transaction number must match the order.
- Every callback has an `eventId`, which is unique in the database. A copy is answered with `DUPLICATE` and changes nothing.
- Money that arrives for a cancelled order becomes **refund due**, so it is not forgotten.
- Staff cannot mark an online payment as paid by hand, and an unpaid online order cannot be confirmed.

## Where staff see payments

- Sales staff: **Payments** lists every attempt with its reference. The order page shows each event. **Ask VINT Pay** checks an unfinished payment again.
- Administrator: **Payment events** lists all callbacks, including refused ones. **Settings** can switch VINT Pay off, set the session time and create a new signing secret.

## Test it in Postman

Use the folder **3 VINT Pay** of the [collection](postman/vint-wine.postman_collection.json). It places an order, completes the payment, sends the callback again with a correct signature, sends the same event twice and finally sends a forged one. A script in Postman calculates the signature.

## API

| Request | Permission | What it does | Send |
|---|---|---|---|
| `GET /api/payments/options` | `shop.order` | Methods and bank details for the checkout |  |
| `POST /api/payments/vintpay/callback` | everyone | Callback of the gateway. Protected by the header `X-VintPay-Signature` |  |
| `GET /api/payments/:ref/result` | `shop.order` | Result of a payment. The API verifies it first |  |
| `POST /api/orders/:orderNumber/payments` | `shop.order` | Try again or change the method | Body: method (`COD` `BANK_TRANSFER` `VINT_PAY`) |
| `POST /api/orders/:orderNumber/slip` | `shop.order` | Upload a bank slip (JPG, PNG, WEBP, at most 5 MB) | File: slip |
| `GET /api/vintpay/sessions/:token` | everyone | VINT Pay page: amount and state |  |
| `POST /api/vintpay/sessions/:token/complete` | everyone | VINT Pay page: the chosen test result | Body: outcome (`SUCCESS` `FAILED` `CANCELLED` `PENDING` `TIMEOUT` `NETWORK_ERROR`) |

The callback body is JSON: `eventId`, `transactionId`, `merchantRef`, `status` (`PROCESSING` `SUCCEEDED` `FAILED` `CANCELLED` `EXPIRED`), `amount` (text such as `"3900.00"`) and `currency` (`LKR`).
