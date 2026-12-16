# Test cases: Sales / Order Staff

Tester of the recorded results: automated scripts, 10 December 2026. See [the explanation](README.md).

| ID | Feature | Before you start | Steps | Expected | Actual | How | Result |
|---|---|---|---|---|---|---|---|
| SS-01 | Dashboard (FR-SS-09) | Signed in as sales staff | Sign in | The sales dashboard opens with current numbers | As expected | Browser | Pass |
| SS-02 | Find orders (FR-SS-01) | Several orders | Filter by status and method, search by number and name | Only matching orders | As expected | API test | Pass |
| SS-03 | Unpaid order (FR-SS-11) | Bank order without approved slip | Try to confirm | Not possible, with the reason | As expected | API test, Browser | Pass |
| SS-04 | Reject a slip (FR-SS-02, 03) | Slip uploaded | Open the slip, reject it with a reason | The customer reads the reason and can upload again | As expected | API test, Browser | Pass |
| SS-05 | Approve a slip (FR-SS-03) | New slip uploaded | Approve | Payment is Paid | As expected | API test, Browser | Pass |
| SS-06 | Order stages (FR-SS-04) | Paid order | Confirm, pack, send, deliver | Each step works in this order | As expected | API test, Browser | Pass |
| SS-07 | Wrong stage (FR-SS-04) | Pending order | Skip to Packed, or go back from Packed | Refused | As expected | API test | Pass |
| SS-08 | Courier (FR-SS-05) | Packed order | Send without, then with courier and tracking number | First refused, then accepted | As expected | Browser | Pass |
| SS-09 | Confirm together | Paid order | Two staff members confirm at the same moment | Stock is deducted once | As expected | API test | Pass |
| SS-10 | Cancel a confirmed order (FR-SS-06) | Confirmed order | Cancel with a reason | Stock is put back | As expected | API test | Pass |
| SS-11 | Return and refund (FR-SS-06) | Delivered and paid order | Record a return, then the refund | Refund due, then Refunded | As expected | API test | Pass |
| SS-12 | Documents (FR-SS-08) | Any order | Open the packing slip and the invoice | Two PDF files | As expected | API test | Pass |
| SS-13 | Forged callback (FR-SS-10) | VINT Pay order | Send a callback with a wrong signature | Refused and recorded | As expected | API test | Pass |
| SS-14 | Same callback twice (NFR-15) | Successful payment | Send several copies together | Processed once | As expected | API test | Pass |
| SS-15 | Payment after cancelling | Pending payment, cancelled order | Payment succeeds later | Refund due | As expected | API test | Pass |
| SS-16 | Enquiries | Message sent | Open Enquiries | The message is listed | As expected | Browser | Pass |
| SS-17 | Other modules are closed (FR-AD-03) | Signed in as sales staff | Open a Business Manager page | No access | As expected | Browser | Pass |
| SS-18 | Email to the customer (FR-SS-07) | SMTP account filled in | Change a stage | The email arrives in a real mailbox | Emails were only saved in `storage/outbox` | | Not run with real email |
