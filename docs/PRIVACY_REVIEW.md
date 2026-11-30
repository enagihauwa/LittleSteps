# Privacy review

TKT-081, 30 November 2026. An engineering check that the [privacy notice](../apps/web/features/legal/PrivacyNotice.tsx), the [DPIA](DPIA.md) and the app agree. **Not legal advice**, and not an independent review.

## Result

Two places did not match and were changed in the app. The rest of what could be checked agrees. Several statements depend on hosting that does not exist yet.

| Finding                                                | Before                                                                                                      | Now                                                                                            |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Notice: sign-in details "are removed when you log out" | They were only marked as ended and kept up to 30 days                                                       | Removed on logout, password change, reset and detected theft (tested)                          |
| Request logs, not mentioned in the notice              | Held child ids, the device and language, the referring address with its query, and any forwarded IP address | Method, path with ids blanked, status, time and request id only (the owner's decision; tested) |

## Inventory

**Cookies** (both `httpOnly`, `SameSite=Lax`, `Secure` in production):

| Name    | Purpose            | Sent to             | Lifetime         |
| ------- | ------------------ | ------------------- | ---------------- |
| `ls_at` | Signed-in access   | the app             | 15 minutes       |
| `ls_rt` | Renews the sign-in | `/api/v1/auth` only | 30 days, sliding |

**Browser storage** (this device only, never sent): `ls.soundMuted`, `ls.calmMode`, `littlesteps.dashboard.child` (the id of the child last shown). No session storage, IndexedDB, Cache storage or service worker.

**Database:** parent (email, name, password hash, break reminder), consent records (type, version, time), sign-in and reset token hashes, child (nickname, age group, avatar), lesson progress, activity attempts, badges. The same list as DPIA section 3 and the notice.

**Logs:** as above. **Email:** one kind, the password reset: the parent's address and a link; no name, no child data.

**Other recipients:** none. No analytics, advertising or third-party scripts.

## Checked

| Claim                                                             | Result                                                              | Evidence                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Nothing goes to another site; no link leaves the child area       | Agrees, for the screens exercised                                   | `e2e/tests/privacy.spec.ts`: every request while playing all eight game types     |
| Only these cookies and browser storage                            | Agrees                                                              | Same spec                                                                         |
| Logs hold no identifiers                                          | Agrees now                                                          | `logger.config.spec.ts`, and a run of the real API searched for each value        |
| Passwords only as a hash; no IP or device with consent            | Agrees                                                              | Schema, existing tests                                                            |
| Deleting a child or account erases their rows                     | Agrees                                                              | TKT-070 table-by-table test                                                       |
| Download holds everything about parent and children               | Nearly: it leaves out sign-in and reset records and "updated" times | Export field-list test. "Everything we keep" is slightly more than that (counsel) |
| No other family can see a child                                   | Agrees                                                              | TKT-076 suite                                                                     |
| "Connections are encrypted"; "stored in …"; backups up to 30 days | **Cannot be checked**: no hosting                                   | The location is still a placeholder                                               |
| "Ask for your consent again where it is needed"                   | **Not built**                                                       | TKT-105                                                                           |
| Contact address                                                   | **Placeholder** that cannot receive mail                            | TKT-105                                                                           |

Not checked: a real device's own data collection, the hosting provider and its access logs, the mail provider, backups. Developer tools (Next.js, Prisma) may send their own usage statistics from a developer's or build machine; they do not run in a visitor's browser or carry user data.

## Gaps (TKT-105)

Re-consent when the notice changes; changing the email address; deleting long-inactive accounts; a retention period for logs and backups; a real contact address, hosting location and named controller; what the notice must say about the host's access logs; the export wording; server error details in logs (also TKT-104).

## For counsel

The twelve questions in DPIA section 12 remain open, with Q8 now about the host's access logs. Also: whether "download everything we keep" is acceptable when sign-in records are left out.
