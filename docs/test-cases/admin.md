# Test cases: System Administrator

Tester of the recorded results: automated scripts, 10 December 2026. See [the explanation](README.md).

| ID | Feature | Before you start | Steps | Expected | Actual | How | Result |
|---|---|---|---|---|---|---|---|
| AD-01 | Invite staff (FR-AD-01) | Signed in as administrator | Add a staff member. Open the link in the email and choose a password | The new person can sign in with the right role | As expected | API test, Browser | Pass |
| AD-02 | Suspend (FR-AD-02) | The person is signed in | Suspend the account with a reason | The session ends at once and signing in is refused | As expected | API test, Browser | Pass |
| AD-03 | Own account | | Suspend yourself | Refused | As expected | API test | Pass |
| AD-04 | Permissions (FR-AD-03) | Five accounts | Open the routes of other roles | 403 each time | As expected | API test | Pass |
| AD-05 | Change a role (FR-AD-03) | | Give a role a new permission | It works with the next request | As expected | API test | Pass |
| AD-06 | Lock-out protection | | Remove the role permission from the administrator role | Refused | As expected | API test | Pass |
| AD-07 | Five wrong passwords (FR-AD-05) | An account | Enter a wrong password five times, then unlock it | Locked, then usable again | As expected | API test | Pass |
| AD-08 | Idle staff (NFR-03) | Staff session | Wait 30 minutes (the test moves the clock) | Signed out | As expected | API test | Pass |
| AD-09 | Password link | Existing and unknown email | Ask for a link | The same answer for both | As expected | API test | Pass |
| AD-10 | Audit log (FR-AD-04, NFR-10) | Something was changed | Open the log | Person, time, old and new value | As expected | API test, Browser | Pass |
| AD-11 | Settings (FR-AD-06) | | Change a setting, then send an unknown one | First saved, second refused | As expected | API test | Pass |
| AD-12 | Gateway secret (FR-AD-08) | | Create a new secret, then read the settings | Encrypted in the database and never listed | As expected | API test | Pass |
| AD-13 | Payment events (FR-AD-09) | Forged and repeated callbacks | Look at the events | Both are recorded with their reason | As expected | API test | Pass |
| AD-14 | Requests from other websites | Signed in | Send a change with a foreign Origin | Refused | As expected | API test | Pass |
| AD-15 | Backup and restore (FR-AD-07) | Administrator | Make a backup, change a price to 9,999, restore | The old price is back. A safety backup exists. Without the typed name, or as manager, it is refused | As expected | Script | Pass |
| AD-16 | Daily backup (NFR-04) | API runs at 2:00 | Wait until the next morning | A new daily file | The backup at the start of the API worked. The 2:00 run was not observed | | Not run |
