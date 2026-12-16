# Test cases

| Module | File |
|---|---|
| Customer | [customer.md](customer.md) |
| Sales / Order Staff | [sales.md](sales.md) |
| Inventory Manager | [inventory.md](inventory.md) |
| Business Manager | [business.md](business.md) |
| System Administrator | [admin.md](admin.md) |
| Whole system | [below](#whole-system) |

The results are from **10 December 2026** on Windows 10, Node.js 22, PostgreSQL 18 and Microsoft Edge, with sample data. The column **How** shows who did the check:

- **API test**: an automated test in `backend/tests` or `ml-service/tests`
- **Browser**: an automated script that used the pages like a person, on a 1280 px screen
- **Not run**: still to be done by the team

When you repeat a test by hand, write your own result, name and date. Do not copy these results as your own test.

## Automated tests

| Tests | Command | Result |
|---|---|---|
| API | `npm test` in `backend` | 75 of 75 passed |
| Prediction | `python -m pytest` in `ml-service` | 6 of 6 passed |
| Postman collection | Run all folders in Postman (done here with Newman) | 67 requests, 75 checks, all passed |
| Code style | `npm run lint` in `frontend` | No problems |
| Production build | `npm run build` in `frontend` | Successful |

## Whole system

| ID | What | Steps | Expected | Actual | How | Result |
|---|---|---|---|---|---|---|
| SYS-01 | One order through all modules | Customer orders and uploads a slip. Sales approves, confirms, packs, sends and delivers. Customer reviews. Manager approves the review | Each role sees the new state. Stock goes down once | As expected | Browser | Pass |
| SYS-02 | Screen widths (NFR-07) | Open 51 pages at 360, 390, 768, 1024, 1280 and 1920 px | No sideways scrolling | One page was too wide at 360 px. It was corrected | Browser | Pass after correction |
| SYS-03 | Accessibility (NFR-06) | Check the same pages with axe at 360 and 1280 px against WCAG 2.1 A and AA rules | No violations | Two small label and keyboard problems were corrected. Contrast had none | Browser | Pass after correction |
| SYS-11 | Fresh installation | Follow `docs/setup.md` with a new copy and an empty database | The shop opens with sample data | The seed failed at first because the database client was missing. `db:deploy` now creates it | Script | Pass after correction |
| SYS-04 | Speed (NFR-01) | 50 users at the same time on 13 main API routes, with 509 products and 10,143 orders, on one laptop | Below 2 seconds, no errors | Slowest: yearly sales report, 1.6 s. Other routes below 0.9 s. The report was too slow at first and was rewritten | Script | Pass after correction |
| SYS-05 | Roles (FR-AD-03) | Each of the five roles opens 13 protected API routes | Only the owner of the route gets data, others get 403 | As expected | API test | Pass |
| SYS-06 | Other browsers (NFR-07) | Repeat SYS-01 in Chrome, Firefox and Safari | Same behaviour | | | Not run |
| SYS-07 | Phone on a 4G network (NFR-01) | Open the shop on a real phone | Below 3 seconds | | | Not run |
| SYS-08 | First-time customers (NFR-06) | Ask five people to order a product | Below five minutes each | | | Not run |
| SYS-09 | Online version | Deploy and repeat SYS-01 | Same behaviour | | | Not run |
| SYS-10 | Acceptance by the client | Show the system to VINT Wine | The client accepts each module | | | Not run |
