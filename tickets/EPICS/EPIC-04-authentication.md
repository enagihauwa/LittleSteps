# EPIC 04 — Authentication (Milestone 3)

Goal: secure parent accounts and sessions. Standard DoD: see [../README.md](../README.md). Reference: [SECURITY.md](../../docs/SECURITY.md).

---

**TICKET ID:** TKT-022
**TICKET TITLE:** Parent registration endpoint
**EPIC:** 04 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-008, TKT-010, TKT-012

**DESCRIPTION / OBJECTIVE:** `POST /auth/register` with secure password storage.
**SCOPE:** `auth` and `users` modules; DTO validation (email format, normalise lower-case, password 10–128 chars, common-password denylist, displayName 1–60); Argon2id hashing (verify package installs on Windows and CI — ADR-006); duplicate email handling without leaking beyond necessity; consent payload validated (details stored in TKT-027); Swagger docs.
**IMPLEMENTATION NOTES:** Password never logged or returned. Uses throttling (TKT-024 tightens limits).
**ACCEPTANCE CRITERIA:** Valid request creates a parent with hashed password; duplicate email → 409/generic message per decision; weak/short passwords → 400; response excludes hash.
**TESTING REQUIREMENTS:** Unit (service, hashing); integration (success, duplicate, validation, password never in response/logs).
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md updated.

---

**TICKET ID:** TKT-023
**TICKET TITLE:** Login, logout and refresh with cookie sessions
**EPIC:** 04 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-022

**DESCRIPTION / OBJECTIVE:** Session lifecycle per ARCHITECTURE §5.
**NOTE (from TKT-020):** the web API client already calls `POST /api/v1/auth/refresh` (cookies only, header `X-LS-Client: web`) once on a 401 and treats any non-2xx as failure; match that contract.
**SCOPE:** `POST /auth/login`, `/auth/refresh`, `/auth/logout`; JWT access (15 min) in httpOnly cookie; opaque refresh token hashed in `RefreshSession` with rotation and family reuse detection; cookie attributes (`Secure` in production, `SameSite=Lax`, path scoping); generic invalid-credential errors with timing equalisation; scheduled cleanup of expired sessions; `X-LS-Client` header requirement on mutations.
**IMPLEMENTATION NOTES:** `@nestjs/jwt`; secrets from env; auto-registration also signs in (reuses session creation).
**ACCEPTANCE CRITERIA:** Login sets cookies; refresh rotates the token and invalidates the old one; reusing an old refresh token revokes the family; logout revokes session and clears cookies; expired access token yields 401.
**TESTING REQUIREMENTS:** Unit (token service); integration (login ok/fail, refresh rotation, reuse detection, logout, expiry, header requirement).
**DEFINITION OF DONE:** Standard DoD + add `loginAs(parent)` (authenticated agent) to the TKT-012 harness (`test/helpers/create-test-app.ts`) and make `createFactories().parent()` hash a known password.

---

**TICKET ID:** TKT-024
**TICKET TITLE:** Global AuthGuard, CurrentParent decorator and sensitive-endpoint throttling
**EPIC:** 04 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-023

**DESCRIPTION / OBJECTIVE:** Default-deny authentication and rate limits.
**NOTE (from TKT-023):** the global `JwtAuthGuard`, `@Public()`, the `CurrentParent` decorator and the `ClientHeaderGuard` already exist (built in TKT-023 with tests). This ticket's remaining work is the stricter throttling (per route and per account) and a review of those pieces.
**SCOPE:** Global guard with `@Public()` opt-out; `@CurrentParent()` decorator; per-route throttle overrides (login/register/reset 5–10 per minute per IP, plus per-email failed-login backoff); health and public routes explicitly marked; guard-coverage test that fails if any new route lacks a decision.
**IMPLEMENTATION NOTES:** A test enumerates registered routes and asserts each is either `@Public()` or protected.
**ACCEPTANCE CRITERIA:** Unauthenticated access to protected routes returns 401; throttled requests return 429 with `Retry-After`; route-coverage test passes.
**TESTING REQUIREMENTS:** Integration tests for 401/429; route enumeration test.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-025
**TICKET TITLE:** Parent profile endpoints (get, update, change password, delete account)
**EPIC:** 04 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-024

**DESCRIPTION / OBJECTIVE:** Parent-controlled account management and erasure.
**SCOPE:** `GET/PATCH /me`, `POST /me/change-password` (requires current password; revokes other sessions), `DELETE /me` (password required; cascades all data; clears cookies); `breakReminderMinutes` setting (5–120 or null) validated.
**IMPLEMENTATION NOTES:** Deletion in one transaction. Rate limit sensitive routes.
**ACCEPTANCE CRITERIA:** Wrong current password rejected; password change invalidates other sessions; deleting account removes parent and all related rows (verified by counting); session invalid afterwards.
**TESTING REQUIREMENTS:** Unit + integration including cascade verification across all child tables.
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md updated.

---

**TICKET ID:** TKT-026
**TICKET TITLE:** Password reset API and mail abstraction
**EPIC:** 04 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-024, TKT-004

**DESCRIPTION / OBJECTIVE:** Secure email-based password reset.
**SCOPE:** `mail` module (`MailService` interface; SMTP transport via nodemailer for Mailpit/production; in-memory transport for tests); `POST /auth/password-reset/request` (always 202, constant-time-ish), `/confirm` (single-use hashed token, 30-minute expiry, revokes all sessions); plain-text + simple HTML email template; link built from configured `WEB_BASE_URL`.
**IMPLEMENTATION NOTES:** Production provider requires user approval (PRD Q3) — ticket completes with SMTP config only. Tokens never logged. Wire the real `MailService` so `createTestApp()` can swap in `InMemoryMailer` (`test/helpers/in-memory-mailer.ts`, built in TKT-012 with the `MailMessage` shape); align the production interface with that shape.
**ACCEPTANCE CRITERIA:** Existing and non-existing emails get identical responses; valid token resets password once; expired/used/invalid tokens rejected; all sessions revoked; email visible in Mailpit during dev.
**TESTING REQUIREMENTS:** Unit (token generation/hash); integration (full flow, expiry, reuse, enumeration safety).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-027
**TICKET TITLE:** Consent records and policy versioning
**EPIC:** 04 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-022

**DESCRIPTION / OBJECTIVE:** Record parental consent and accepted policy versions.
**SCOPE:** `GET /consent/current` returning current versions (config constants in shared package); registration persists `ConsentRecord` rows for privacy notice, terms and parental consent atomically with the parent; registration rejected when `parentalConsent !== true` or versions are stale.
**IMPLEMENTATION NOTES:** No IP address stored. Versions stored as date strings.
**ACCEPTANCE CRITERIA:** Registration without consent fails with 400; successful registration creates 3 records with current versions and timestamps.
**TESTING REQUIREMENTS:** Integration tests (missing, stale, valid consent; atomicity on failure).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-028
**TICKET TITLE:** Registration page with consent
**EPIC:** 04 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-016, TKT-017, TKT-020, TKT-027

**DESCRIPTION / OBJECTIVE:** Parents can register in the web app.
**NOTE (from TKT-017):** TKT-017 added a placeholder `/register` page (app/(auth)/register/page.tsx); replace it.
**SCOPE:** `/register` form (react-hook-form + zod): display name, email, password with strength guidance, consent checkbox with links to privacy/terms pages (placeholders replaced in TKT-069), server error mapping, redirect to child-profile onboarding on success.
**IMPLEMENTATION NOTES:** Messages are plain-language; password field supports paste and password managers.
**ACCEPTANCE CRITERIA:** Valid submission registers and signs in; client validation errors inline and announced; server errors displayed; consent required; works with keyboard only.
**TESTING REQUIREMENTS:** RTL form validation and submission tests with mocked API; axe check.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-029
**TICKET TITLE:** Login, logout and route protection
**EPIC:** 04 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-028

**DESCRIPTION / OBJECTIVE:** Complete the sign-in experience.
**NOTE (from TKT-017):** TKT-017 added a placeholder `/login` page (app/(auth)/login/page.tsx); replace it. Add Sign out to the parent account menu (components/shell/AccountMenu).
**SCOPE:** `/login` page; logout in account menu; Next middleware redirecting unauthenticated users from `(parent)`/`(child)` routes to login (with safe `returnTo` allow-list to prevent open redirects); session bootstrap hook (`useParent`); expired-session handling.
**IMPLEMENTATION NOTES:** Next.js 16 renamed `middleware` to **`proxy`** (`proxy.ts`); use that convention. It checks only cookie presence; the API is the authority.
**ACCEPTANCE CRITERIA:** Login succeeds/fails with correct messages; protected routes redirect; `returnTo` only accepts internal paths; logout clears session and returns to login.
**TESTING REQUIREMENTS:** RTL tests; unit tests for `returnTo` sanitiser; middleware unit test.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-030
**TICKET TITLE:** Password reset pages
**EPIC:** 04 · **PRIORITY:** P2 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-026, TKT-029

**DESCRIPTION / OBJECTIVE:** Web flow for forgotten passwords.
**SCOPE:** `/forgot-password` and `/reset-password?token=` pages; neutral confirmation message; token invalid/expired states; token removed from URL after load (history replace) and `Referrer-Policy: no-referrer` on the page.
**IMPLEMENTATION NOTES:** Reuse form components.
**ACCEPTANCE CRITERIA:** Full flow works against Mailpit in dev; invalid/expired token shows recovery path.
**TESTING REQUIREMENTS:** RTL tests for states.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-031
**TICKET TITLE:** Parent settings page
**EPIC:** 04 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-025, TKT-029

**DESCRIPTION / OBJECTIVE:** Parent-controlled account area.
**SCOPE:** `/settings`: edit display name, change password, break-reminder minutes (UI for TKT-060 setting), calm-mode toggle, delete account (confirmation dialog + password), sign out.
**IMPLEMENTATION NOTES:** Sensitive actions require typing the password in a dialog. The calm-mode toggle calls `useMotionPreference().setCalmMode` (TKT-018) and its label states what it does ("Calm mode: reduce movement").
**ACCEPTANCE CRITERIA:** Each action works end-to-end and shows success/error states; deleting the account signs out and redirects to a farewell page.
**TESTING REQUIREMENTS:** RTL tests for each form/dialog; axe check.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-100
**TICKET TITLE:** Trusted client-address forwarding from the web proxy to the API
**EPIC:** 04 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-024, TKT-082

**DESCRIPTION / OBJECTIVE:** Per-IP rate limits (and any audit that needs a client address) must see the real visitor, not the Next.js server. Found in TKT-024: the Next rewrite does not add the client address and passes a client's own `X-Forwarded-For` through, so trusting that header lets anyone fake their address, while ignoring it makes every visitor share one bucket.
**SCOPE:** Decide with the hosting choice (TKT-082) how the API learns the real address, then build and test it. Options to evaluate: (a) replace the `/api/*` rewrite with a Next route handler or proxy step that computes the client address from the hosting platform's trusted header, strips any inbound copy and sends it to the API in a header protected by a shared secret (`PROXY_SHARED_SECRET`) that the API checks; (b) keep the rewrite and make the platform proxy the only way to reach the API, with `TRUST_PROXY` set to the exact number of proxies that append the address. Add the chosen setting to the environment check and `.env.example`; the API's throttler tracker uses the verified address.
**IMPLEMENTATION NOTES:** Never trust a header a client could have set. The per-email login backoff already works without a client address and must keep doing so. Verify with real servers (spoofed headers, direct access to the API port if reachable) as in TKT-024.
**ACCEPTANCE CRITERIA:** Two different visitors get separate rate-limit buckets; a visitor cannot choose their own bucket by sending headers; the API refuses (or ignores) the forwarding header when the secret is missing or wrong; documented in SECURITY.md and the runbook.
**TESTING REQUIREMENTS:** Integration tests for the tracker (valid, missing, wrong secret, spoofed header); a real-server check through the proxy; a negative check for each protection.
**DEFINITION OF DONE:** Standard DoD.
