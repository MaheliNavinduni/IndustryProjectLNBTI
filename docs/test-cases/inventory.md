# Test cases: Inventory Manager

Tester of the recorded results: automated scripts, 10 December 2026. See [the explanation](README.md).

| ID | Feature | Before you start | Steps | Expected | Actual | How | Result |
|---|---|---|---|---|---|---|---|
| IM-01 | Dashboard | Signed in as inventory manager | Sign in | The inventory dashboard opens | As expected | Browser | Pass |
| IM-02 | Product (FR-IM-01) | | Add, edit and hide a product | Saved. A hidden product is not in the shop | As expected | API test | Pass |
| IM-03 | Same SKU | Product exists | Add a product with the same SKU | Refused | As expected | API test | Pass |
| IM-04 | Picture (FR-IM-01) | Product exists | Upload a text file named as a picture, then a real one | First refused, second saved | As expected | API test | Pass |
| IM-05 | Supplier (FR-IM-08) | | Add a supplier | It is listed and can be chosen | As expected | Browser | Pass |
| IM-06 | Receive stock (FR-IM-03) | Supplier exists | Record a receipt | On hand goes up. Supplier is in the history | As expected | API test, Browser | Pass |
| IM-07 | Breakage (FR-IM-04) | Stock exists | Record a breakage without, then with a reason | First refused, then on hand goes down | As expected | API test, Browser | Pass |
| IM-08 | Count correction (FR-IM-04) | Stock exists | Enter the counted quantity | On hand becomes this number | As expected | API test | Pass |
| IM-09 | Reserved stock (FR-IM-05) | An open order | Remove more than the free quantity | Refused | As expected | API test | Pass |
| IM-10 | Order and stock (FR-IM-05) | Product with stock | Order, confirm, and cancel another order | Reserved, deducted and released | As expected | API test, Browser | Pass |
| IM-11 | Alerts (FR-IM-06) | Set a reorder level | Let stock fall to the level and to zero | Low stock, then Out of stock | As expected | API test | Pass |
| IM-12 | Receipt and breakage together (FR-IM-02, 07) | Known quantity | Receive 12, then record 2 broken | On hand is 10 higher and both movements are listed | As expected | Browser | Pass |
| IM-13 | 500 products (NFR-08) | 509 products | Open stock levels with 50 users together | Below 2 seconds | 0.12 s at most | Script | Pass |
| IM-14 | Real opening stock | Client counts the stock | Enter each number as a count correction | The sample numbers are replaced | | | Not run, needs the client |
