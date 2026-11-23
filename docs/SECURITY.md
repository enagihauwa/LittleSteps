# LittleSteps — Security, Privacy and Child Safety

Status: DRAFT v0.1 (planned controls — none implemented yet). This is engineering guidance, **not legal advice**; legal review is required before public launch (see PRD Q5).

## 1. Principles

Parent-managed accounts · data minimisation · default-deny authorisation · no tracking or advertising · safe by default for children.

## 2. Threat model summary

| Asset              | Threats                                              | Controls                                                                                                                                            |
| ------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parent credentials | Brute force, credential stuffing, leaks              | Argon2id, rate limiting + backoff, generic errors, breached-password-style minimum rules (length ≥ 10, deny very common passwords)                  |
| Sessions           | Theft, CSRF, fixation                                | httpOnly+Secure+SameSite cookies, short access tokens, rotating hashed refresh tokens with reuse detection, custom header on mutations, strict CORS |
| Child data         | Cross-parent access (IDOR)                           | Ownership checks in every child-scoped query, 404 on mismatch, automated isolation tests                                                            |
| Child              | Contact with strangers, exposure to external content | No messaging, no profiles visible to others, no external links in child UI, CSP restricting origins, no UGC                                         |
| Infrastructure     | Secrets leakage, injection, XSS, dependency vulns    | Env-only secrets, Prisma parameterised queries, output encoding (React), CSP, helmet, dependency audit in CI                                        |
| Privacy            | Over-collection, retention                           | Minimal fields, deletion cascade, export, no IP/device data attached to children                                                                    |

## 3. Requirement checklist (from brief §8) and planned implementation

| #   | Requirement                           | Plan / Ticket                                                                                                                                            |
| --- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Parent-managed accounts               | Children have no credentials (TKT-032, 034)                                                                                                              |
| 2   | Secure auth and hashing               | Argon2id, JWT cookies (TKT-022–024)                                                                                                                      |
| 3   | Strict authorisation                  | Global AuthGuard, ownership helper (TKT-024, 032, 076)                                                                                                   |
| 4   | Parent–child isolation                | Isolation suite (TKT-076)                                                                                                                                |
| 5   | Validation and sanitisation           | Global ValidationPipe (whitelist + reject unknown properties), 100 kB body limit, React escaping, no raw HTML rendering; API side implemented in TKT-008 |
| 6   | Rate limiting                         | `@nestjs/throttler` on auth/reset/delete (TKT-024)                                                                                                       |
| 7   | Secure API config                     | helmet, CORS allow-list, body size limits, disabled `x-powered-by` (TKT-008)                                                                             |
| 8–9 | Env secrets, no hardcoded credentials | Env schema validation; secret scanning in CI (TKT-004, 005, 007)                                                                                         |
| 10  | No public child profiles              | No public routes expose child data (TKT-076)                                                                                                             |
| 11  | No child messaging                    | Out of scope by design; documented                                                                                                                       |
| 12  | No unrestricted external links        | **Implemented (TKT-071):** strict CSP, security headers and a lint rule for child code (see section 4 and the TKT-071 note)                              |
| 13  | No unnecessary PII                    | Nickname/age group/avatar only (TKT-010)                                                                                                                 |
| 14  | Consent and privacy notices           | ConsentRecord, notice pages (TKT-027, 069)                                                                                                               |
| 15  | Secure media handling                 | No uploads in MVP; allow-listed same-origin assets; ADR required before adding uploads (TKT-036)                                                         |

## 4. Password and session policy

- Minimum 10 characters, max 128; reject top common passwords list; no composition rules that encourage weak patterns.
- Argon2id (memory ≥ 19 MiB, time cost ≥ 2, parallelism 1 — OWASP minimum, tuned in TKT-022).
- **Implemented in TKT-022:** Argon2id with memory 19,456 KiB, time cost 2, parallelism 1 (about 70 ms per hash on the development machine, Windows, Node 24); the settings live inside every hash and `needsRehash` lets a login upgrade old hashes. Password rules are in `packages/shared/src/passwords.ts` (shared by the web form and the API): a denylist of common passwords, common words with digits or look-alike symbols, repeated or sequential patterns, and passwords built from the email or name. This is **not a breach check** and cannot replace a breached-password service; revisit before launch (see the open items in the ticket record).
- Access token 15 min; refresh 30 days sliding; logout and password change revoke sessions.
- **Implemented in TKT-023:** refresh tokens are 256 random bits stored only as SHA-256; rotation with family reuse detection; cookies httpOnly, SameSite=Lax, Secure in production, no Domain; the JWT algorithm is pinned to HS256 with issuer, audience and type checks; the `X-LS-Client` header is required on every write; login failures are generic and timing-equalised with a dummy hash; old password hashes are upgraded after a successful login. **Known limits:** (1) an issued access token works for up to 15 minutes after logout (no database lookup); (2) two simultaneous refreshes from two tabs can log the parent out (strict reuse rule); (3) there is no per-account login lockout or tighter login rate limit yet (TKT-024); (4) password reset and password-change revocation arrive with TKT-025 to TKT-027.
- **Implemented in TKT-024:** per-route per-IP limits on register (5/min), login (10/min), refresh and logout (30/min) with `429` and `Retry-After`; a per-email failed-login backoff (5 attempts, then 30 s doubling to 15 min, identical for unknown emails, held as hashes in memory); a route-coverage test that enforces default-deny. **Known limits:** (1) behind the Next.js proxy all visitors share one per-IP bucket until the real client address is forwarded safely (TKT-100); `TRUST_PROXY` must stay 0 with only Next in front because the Next rewrite does not add the client address and passes a client's own `X-Forwarded-For` through; (2) the backoff counters are in memory, so they reset on restart and are not shared between servers (fine for one server, move to the database or Redis before scaling out); (3) an attacker can pause a victim's login for up to 15 minutes by guessing their email; (4) account-level lockout notification emails do not exist yet.
- **Implemented in TKT-025:** password confirmation for change-password and account deletion (403 on a wrong password, shared per-email attempt limit, 5 a minute per IP); change-password ends the other sessions; deletion erases everything in one cascade; the access token now carries the session id (`sid`) so the current session can be told apart without widening the refresh cookie's path.
- **Implemented in TKT-027:** consent is recorded at registration (privacy notice, terms, parental confirmation) with the current policy version and a timestamp, atomically with the parent, and stale versions are refused. No IP or device data is stored with consent. **Known limits:** the policy texts now exist (TKT-069) and show the same versions; re-consent for existing parents after a policy change is not built; whether this wording and evidence satisfy the NDPA needs legal review (PRD Q5).
- **Implemented in TKT-026:** email password reset: single-use 256-bit link tokens stored only as SHA-256, 30-minute expiry, token in the URL fragment, identical `202` for known and unknown addresses, a one-minute cooldown, only the newest link valid, a weak new password does not burn the link, success ends all sessions and lifts a sign-in pause, mail sent in the background, no address or token ever logged. **Known limits:** a tiny timing difference remains (see API docs); the email is only as private as the parent's mailbox; no notification email is sent after a successful reset yet; no production mail provider is chosen (PRD Q3).
- Login failures return a generic error; timing equalised by hashing a dummy value for unknown emails.

- **Implemented in TKT-071 (security headers, CSP and the external-link guard).**
  - **Content Security Policy** (`apps/web/lib/csp.ts`, set per response by `apps/web/proxy.ts`): `default-src 'self'`; scripts only from our own files or with a fresh per-response **nonce** (`strict-dynamic`), **no `unsafe-inline` and no `unsafe-eval` in production, and no WebAssembly**; styles from our files or nonce-marked tags (style attributes, used for bar widths and puzzle pieces, are allowed by `style-src-attr` only, which cannot run script); images only `self`, `data:` and `blob:`; fonts, media, API calls, manifests and workers from our own address; `frame-src 'none'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`. Nothing from another site can load, run or be called. The API is reached through the same origin, so `connect-src` needs no other host.
  - **Other headers** (`apps/web/config/security-headers.ts`, every page): `Referrer-Policy: strict-origin-when-cross-origin` (the reset-password page keeps `no-referrer`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy` switching camera, microphone, geolocation, payment and USB off.
  - **Every page is rendered per request** (`dynamic = "force-dynamic"` in the root layout) because a nonce cannot exist in a page built ahead of time. The proxy skips the API, Next's own files and anything with a file extension.
  - **Development differs** and is relaxed on purpose: `unsafe-eval` (React rebuilds server error stacks), `unsafe-inline` styles and web sockets (hot reload). Production is strict. Both keep `frame-ancestors 'none'` and the same-origin rules.
  - **External-link guard:** an ESLint rule (`eslint.config.mjs`, `CHILD_FILES`) fails the build on any link, image or form pointing off the site (`http(s):`, `//`, `mailto:`, `tel:`, `javascript:`, `data:`), `<iframe>`, `<embed>`, `<object>`, `target="_blank"`, `window.open`, setting `location.href`, and router navigation to another site, in the child area, the games, rewards, the break reminder and the child components. 24 tests prove each selector fires. Parent code is not covered, because it legitimately has `mailto:` links.
  - **Known limits:** (1) the headers are set by the Next.js server; if a CDN or another proxy sits in front, it must pass them through. (2) `Strict-Transport-Security` and `upgrade-insecure-requests` are **not** set here (they depend on the hosting decision and would break plain `http://localhost` checks); the host must serve HTTPS only and send HSTS (launch blocker, section 10). (3) The CSP has **no reporting endpoint**, so a violation shows only in the visitor's console. (4) WebGL and the 3D scene are used only on the development gallery, which production does not serve, so they were checked only in development. (5) Inline `style=""` attributes are still allowed (`style-src-attr`).

- **Implemented in TKT-070 (access and erasure).** A parent can download all their data (`POST /me/export`) or one child's (`POST /children/:childId/export`) after re-entering the password; the password is in the body, the reply is `no-store`, the route is limited to 5 a minute, and another parent's child is a plain 404. The export holds the parent's profile, consents, and each child's profile, progress, attempts and badges, and **never** a hash, token or another family's data; a test ties the exported fields to the schema so a new column cannot be forgotten silently. **Erasure** (delete a child, delete the account) was built earlier and is now verified table by table: the test reads the table list from the database (every table with a `parentId` or `childId` column), proves each has rows before and none after, and fails when a new such table appears until it is covered. **Known limits:** (1) the file the parent saves is plain, unencrypted JSON on their own device, and the page says so; (2) backups made by the host can keep deleted data until they expire (up to about 30 days, as the privacy notice says); (3) the logs hold no child or parent details, so they need no erasure (pino redaction, section 7), but that is not tested by this ticket; (4) the export is built in one request, which is fine for the data of a family but would need streaming if a family could have very large histories.

## 5. Child-mode limitations (honest disclosure)

Child mode runs inside the parent's authenticated browser session. The parent gate is a **UX barrier** against accidental exits, not a security boundary against a determined older child using the same device. The gate (`/grown-ups`) asks an adult multiplication question (6�9 times 6�9, four choices, a new question after a wrong answer) and then needs a press-and-hold of about 1.5 seconds (pointer, or Space/Enter held); screen-reader users can activate the button normally, so the question is the barrier for them. Nothing about the gate is stored. Mitigations: sensitive actions (change password, delete child/account, export) always require re-entering the password; child routes expose no account data. Documented in the privacy notice.

## 6. Privacy and NDPA alignment (Nigeria Data Protection Act 2023)

Planned measures (to be reviewed by counsel): lawful basis = parental consent, recorded with version and time; purpose limitation (learning and progress only); minimisation; storage limitation (deletion on request, cleanup of tokens); data subject rights (access/export, rectification, erasure) exposed in the parent area; security safeguards (this document); DPIA completed before launch (TKT-072); assess NDPC registration/compliance-audit obligations based on volume; breach response procedure documented (incident contact, 72-hour notification target to the NDPC where required); cross-border transfer note if hosting is outside Nigeria (processor agreements, safeguards). Other regimes (GDPR-K, COPPA, UK Age Appropriate Design Code) are used as design references where users from those regions are expected; not formally certified.

## 7. Logging and data handling

No passwords, tokens, cookies or email addresses in logs (pino redaction). Child nickname is not logged. Backups encrypted by the host; retention 14–30 days; deletion requests propagate on backup expiry (documented).

## 8. Secure development practices

Dependency audit and secret scanning in CI; Dependabot or equivalent; code review checklist in AGENTS.md; security review (TKT-080) and privacy review (TKT-081) before MVP sign-off.

## 9. Incident response (outline)

Detect → contain (revoke sessions, rotate secrets) → assess scope → notify affected parents and regulator as required → remediate → post-incident review. Full runbook in TKT-088.

## Adaptive learning data and animation (planned, EPIC 15)

- **New child data (needs owner approval before TKT-094).** Per child and per skill: a confidence level, an exposure count, last practised, next due and a few recent question variant ids. No free text, no device data, no timings finer than needed, no comparison between children. It is learning data of the same sensitivity as progress: covered by consent, included in export, deleted with the child, readable by the owning parent only (404 across parents).
- **Purpose limitation.** Used only to plan the child's next practice. Not analytics, not profiling, not shared, no third-party or machine-learning service, no claim of assessment or diagnosis.
- **Parent control.** A per-child switch to turn adaptation off and a "start fresh" reset (TKT-098), with a plain-language explanation in the privacy notice.
- **Animation and 3D.** The strict CSP must stay strict (no `unsafe-eval`; the Lottie player is lottie-web's light build, checked by a test to contain no `eval` or `new Function`); nothing is read from or fingerprinted through the canvas or WebGL (the 3D code never reads pixels or asks for the renderer or vendor name; a test checks this); animation and model files are same-origin and allow-listed like other media; no third-party animation CDNs.

- **Implemented in TKT-069:** the privacy notice (`/privacy`) and terms of use (`/terms`) are public pages, written in plain words from what the system really stores (parent email, name, password hash, consent records without IP or device data, hashed sign-in tokens, the break reminder setting; for a child a nickname, age group, avatar, attempts, progress and badges; nothing else) and state: no adverts, tracking or sharing; the cookies and browser storage used; where the data is stored (from configuration); retention (erased on deletion, backups expire in up to about 30 days); the parent's choices; and a contact address (from configuration). Both show their version and date, taken from `POLICY_VERSIONS` in the shared package, the same constant the API returns from `GET /consent/current` and records at registration, so the two cannot drift apart. **Whenever the data model changes, change these pages and bump the version.** The footer links to both.

## 10. Launch blockers (to settle before real families use the app)

The wording of the notice and terms is **a draft pending legal review** (this marker is kept here and in the ticket records, not in the pages). Counsel should check, at least: the lawful basis and consent wording for a child's data, the Nigeria Data Protection Act 2023 duties (registration with the regulator, the rights wording, breach notification), the retention period, any cross-border transfer statement once hosting is chosen, governing law and the limitation of liability in the terms (the terms currently have none), and whether the "up to six children" and age statements are right.

Items for the owner (tracked again in TKT-088):

1. **Legal review** of `/privacy` and `/terms`, then bump `POLICY_VERSIONS` if the text changes.
2. **`NEXT_PUBLIC_CONTACT_EMAIL`**: a real mailbox. Until it is set the pages show `privacy@littlesteps.local`, which cannot receive mail.
3. **`NEXT_PUBLIC_HOSTING_LOCATION`**: the country where the data is stored, once the hosting decision (PRD Q4) is made. Until then the notice says the country will be named before launch.
4. Confirm that production uses HTTPS only and that the host's backups expire within the period the notice states.
5. **HTTPS and HSTS:** serve HTTPS only and send `Strict-Transport-Security` (see the TKT-071 note in section 4).
6. (Done in TKT-070.) The self-service data download exists; the notice says where to find it.
