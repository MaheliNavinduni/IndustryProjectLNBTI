# API rules

Address while developing: `http://localhost:5000/api`. The website calls the same routes through `http://localhost:5173/api`.

The routes of each module are listed in its guide:
[customer](modules/customer.md#api) · [payments](payments.md#api) · [sales](modules/sales.md#api) · [inventory](modules/inventory.md#api) · [business](modules/business.md#api) · [admin and sign-in](modules/admin.md#api)

## Answers

Success:

```json
{ "success": true, "data": { "id": 1 }, "meta": { "page": 1, "pageSize": 20, "total": 143, "totalPages": 8 } }
```

`meta` is present only for lists with pages.

Error:

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Please check the highlighted fields.", "details": { "phone": "Enter a phone number." } } }
```

`details` is present only when single fields are wrong. Show each message next to its field.

| Status | Meaning |
|---|---|
| 200, 201 | The request worked |
| 400 | A field is wrong or missing |
| 401 | Sign in first, or the session has ended |
| 403 | This role does not have the permission |
| 404 | Not found. It is also used for an order of another customer, so nobody can guess order numbers |
| 409 | Not possible in the current state, for example not enough stock |
| 422 | The prediction cannot be calculated from this data |
| 429 | Too many requests. Wait and try again |
| 503 | VINT Pay is switched off, or the prediction service is not running |

## Signing in

`POST /api/auth/login` sets the cookie `vint_session`. Browsers and Postman send it automatically afterwards. There is no token to copy.

## Values

- Money is in LKR, as a number with at most two decimals, for example `3500` or `649.5`. The database stores exact decimals.
- Days are written `2026-12-31`. Times are in UTC, for example `2026-12-31T08:30:00.000Z`.
- A question mark after a field name in the tables means that the field is optional.
- Lists accept `page` (from 1) and `pageSize`.

## Try it in Postman

1. Press **Import** in Postman and choose `docs/postman/vint-wine.postman_collection.json`.
2. Open the collection, then **Variables**. Fill in `password` (your `SEED_ACCOUNT_PASSWORD`) and `webhookSecret` (your `VINTPAY_WEBHOOK_SECRET`).
3. Start the API and run the folders from top to bottom. Each folder signs in with the right account first.
