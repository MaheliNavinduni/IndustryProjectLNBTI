# Progress against the proposal

State on 10 December 2026. **Completed** means built and checked as described in the [test cases](test-cases/README.md).

## Customer

| ID | Requirement | State |
|---|---|---|
| FR-CU-01 to 03 | Browse, search, filter, product details | Completed |
| FR-CU-04 | Matching glass | Completed. Only Classic Blanc with the White Wine Glass follows from the product. The client should confirm the other three pairs |
| FR-CU-05, 06 | Register (21+), sign in, reset password | Completed |
| FR-CU-07, 08 | Cart and checkout | Completed |
| FR-CU-09, 10 | Payment slip, order number, email | Completed. Email was tested with saved files, not with a real mailbox |
| FR-CU-11 to 14 | Orders, cancelling, reviews, profile | Completed |
| FR-CU-15 | Contact form and social links | Completed. The WhatsApp button appears when the administrator enters a number |
| FR-CU-16, 17 | Online payment | Completed with the VINT Pay sandbox. **Not a real payment provider** |

## Sales / Order Staff

| ID | Requirement | State |
|---|---|---|
| FR-SS-01 to 06 | Orders, slips, stages, courier, cancelling, returns | Completed |
| FR-SS-07 | Email when the status changes | Completed, needs an SMTP account for real delivery |
| FR-SS-08, 09 | PDF documents, dashboard | Completed |
| FR-SS-10, 11 | Online payment status and protection | Completed |

## Inventory Manager

| ID | Requirement | State |
|---|---|---|
| FR-IM-01 to 08 | Products, stock, receipts, adjustments, alerts, history, suppliers | Completed. Opening stock is sample data |

## Business Manager

| ID | Requirement | State |
|---|---|---|
| FR-BM-01, 02, 04, 05, 07 | Dashboard, reports, export, comparison | Completed |
| FR-BM-03 | Delivery charges | Completed. Waiting for the client's real charges |
| FR-BM-06, 08 | Prices, promotions, codes, reviews | Completed |
| FR-BM-09, 10 | CSV and OCR import | Completed for CSV files and printed pages. Handwriting is not reliable |
| FR-BM-11 to 13 | Prediction and accuracy | Completed and measured with sample data. Waiting for the client's records |

## System Administrator

| ID | Requirement | State |
|---|---|---|
| FR-AD-01 to 06 | Accounts, roles, audit log, lock, settings | Completed |
| FR-AD-07 | Backup and restore | Completed |
| FR-AD-08, 09 | Gateway settings, event records | Completed |

## Quality requirements

| ID | State |
|---|---|
| NFR-01 Speed | 50 users at once: below 2 seconds on a laptop. The 4G page speed is not measured |
| NFR-02, 03, 11 Security | Completed. HTTPS comes from the hosting provider |
| NFR-04 Reliable, backed up | Completed. Uploaded files need a separate copy |
| NFR-05 99% availability | Not started. It can be measured only after deployment |
| NFR-06 Easy to use | Contrast and labels were checked automatically. The five-minute test with real people is not done |
| NFR-07 Browsers and widths | Edge and 360 to 1920 px are checked. Chrome, Firefox and Safari are not |
| NFR-08, 09, 10, 12 to 15 | Completed |

## Differences from the proposal

| Proposal | Built | Reason |
|---|---|---|
| External payment gateway | VINT Pay sandbox inside the project | A real gateway needs a registered merchant and contract |
| Cloudinary for files | Files on the server's own disk (Multer) | Free and works without an account. A hosted version needs a permanent disk or Cloudinary |
| Render PostgreSQL | Any PostgreSQL. The guide uses Neon | Render deletes its free database after 30 days |
| Only Node.js | A small Python service for the prediction | scikit-learn is available only for Python |
| No enquiries page | Enquiries page for Sales staff | Contact messages need somebody who reads them |

## Waiting for decisions

| Topic | State |
|---|---|
| AI modal | Not started. The team will first describe what it should do |
| Bank account, delivery charges, stock count, WhatsApp number, sales records | Needed from VINT Wine |
| Deployment | Guide is ready, not carried out |
