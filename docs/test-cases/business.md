# Test cases: Business Manager

Tester of the recorded results: automated scripts, 10 December 2026. See [the explanation](README.md).

| ID | Feature | Before you start | Steps | Expected | Actual | How | Result |
|---|---|---|---|---|---|---|---|
| BM-01 | Dashboard (FR-BM-01) | Signed in as business manager | Sign in | Current sales, best sellers and low stock | As expected | Browser | Pass |
| BM-02 | What is a sale (FR-BM-02) | Confirmed, pending and cancelled orders | Open the sales report | Only the confirmed order counts | As expected | API test | Pass |
| BM-03 | Day change | Order shortly after midnight | Open the report of that day | It belongs to the new Sri Lankan day | As expected | API test | Pass |
| BM-04 | Export (FR-BM-05) | Some sales | Download CSV and PDF | Two files with the same numbers as the page | As expected | API test, Browser | Pass |
| BM-05 | Price (FR-BM-06) | | Change a price | The shop shows the new price | As expected | Browser | Pass |
| BM-06 | Promotion (FR-BM-06) | | Enter 95%, then a correct value | First refused, then the shop shows the lower price | As expected | API test, Browser | Pass |
| BM-07 | Discount code (FR-BM-06) | Product in a customer's cart | Create a code and use it. Test minimum, limit and dates | The total is lower only when all rules fit | As expected | API test, Browser | Pass |
| BM-08 | Delivery charge (FR-BM-03) | | Save a new charge for one district | Checkout uses it. It is marked as confirmed | As expected | API test, Browser | Pass |
| BM-09 | Reviews (FR-BM-08) | A waiting review | Approve it | It appears in the shop | As expected | Browser | Pass |
| BM-10 | CSV import (FR-BM-09, 10, NFR-12) | Sample CSV with one wrong row | Upload, try to save, correct the row, save | Saving is blocked until the row is correct. 736 records are saved | As expected | API test, Browser | Pass |
| BM-11 | Wrong CSV | File without a quantity column | Upload | Refused. The message names the columns | As expected | API test | Pass |
| BM-12 | OCR import (FR-BM-09, 10) | Printed sample page | Upload the picture | Rows are read and can be corrected | As expected | Browser | Pass |
| BM-13 | Too little data (FR-BM-11) | Less than 12 months | Train | Refused with the number of months | As expected | API test | Pass |
| BM-14 | Train (FR-BM-11, 12, NFR-13, 14) | 24 months of sample data | Train and predict | Forecast, MAE, version and date | MAE about 1.4 units, simple rule about 1.8 | API test, Browser | Pass |
| BM-15 | Compare with real sales (FR-BM-13) | Trained model | Open the test table | Predicted and sold units of the hidden months | As expected | Browser | Pass |
| BM-16 | Sample data stays separate | Sample and real sales | Open reports and prediction | Reports never include samples. The prediction shows a warning | As expected | Browser, code check | Pass |
| BM-17 | Client's records | Real records from VINT Wine | Import, train and write down the MAE | A measured error for real data | | | Not run, needs the client |
| BM-18 | Handwritten page | Photo of a handwritten book | Upload | Handwriting is expected to be read badly | | | Not run |
