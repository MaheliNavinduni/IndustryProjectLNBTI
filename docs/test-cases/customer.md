# Test cases: Customer

Tester of the recorded results: automated scripts, 10 December 2026. See [the explanation](README.md).

| ID | Feature | Before you start | Steps | Expected | Actual | How | Result |
|---|---|---|---|---|---|---|---|
| CU-01 | Browse and filter (FR-CU-01, 02) | Seeded database | Open the shop, search `estate`, filter by type, sort by price | Only matching products, in the right order | As expected | API test | Pass |
| CU-02 | Matching glass (FR-CU-04) | | Open a wine | A suitable glass can be added to the cart | As expected | API test, Browser | Pass |
| CU-03 | Age limit (FR-CU-05) | Signed out | Register with a birth date below 21 years | Refused with a clear message | As expected | API test, Browser | Pass |
| CU-04 | Register (FR-CU-05) | Signed out, product opened | Press Add to cart, then register | Account is created and the customer returns to the product | As expected | Browser | Pass |
| CU-05 | Reset password (FR-CU-06) | An account | Ask for a link, open it, choose a new password, use the link again | Works once. Old sessions end | As expected | API test | Pass |
| CU-06 | Cart (FR-CU-07) | Signed in | Add a wine and a glass | Both are listed with the correct subtotal | As expected | Browser | Pass |
| CU-07 | Empty checkout form | Product in cart | Press Place order with empty fields | A message next to each field | As expected | Browser | Pass |
| CU-08 | Delivery charge and code (FR-CU-08) | Product in cart | Choose a district, enter a wrong code | Charge is added. The message explains the code | As expected | Browser | Pass |
| CU-09 | Changed price | Product in cart | Send an order with a manipulated total | Refused. The real price counts | As expected | API test | Pass |
| CU-10 | Last bottle | Stock is 1 | Two customers order at the same moment | One order, one clear refusal | As expected | API test | Pass |
| CU-11 | Double click | Product in cart | Send the same order twice | One order | As expected | API test | Pass |
| CU-12 | Cash on delivery (FR-CU-10) | Product in cart | Choose cash, place the order | Order number is shown and the cart is empty | As expected | Browser | Pass |
| CU-13 | Cancel (FR-CU-12) | Pending order | Cancel it | Status is Cancelled and the stock is free again | As expected | API test, Browser | Pass |
| CU-14 | Payment slip (FR-CU-09) | Bank transfer order | Upload a text file named `.jpg`, then a real picture | First refused, second accepted | As expected | Browser | Pass |
| CU-15 | VINT Pay (FR-CU-16, 17) | Product in cart | Try Success, Failed, Cancelled, Pending, Timeout and Network error, and retry after a failure | The right state each time. Paid only after verification | As expected | API test, Browser | Pass |
| CU-16 | Orders and tracking (FR-CU-11) | Dispatched order | Open the order in My account | Stage, courier and tracking number | As expected | Browser | Pass |
| CU-17 | Review (FR-CU-13) | One delivered and one new product | Review both | Only the delivered one is possible. It waits for approval | As expected | API test, Browser | Pass |
| CU-18 | Address (FR-CU-14) | Signed in | Change a saved address | The new address is kept | As expected | Browser | Pass |
| CU-19 | Contact form (FR-CU-15) | | Send a message | Confirmation, and Sales sees it in Enquiries | As expected | Browser | Pass |
| CU-20 | Private orders | Two customers | Open, pay and cancel the order of the other customer | Not found | As expected | API test | Pass |
