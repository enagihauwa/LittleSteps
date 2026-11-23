# LittleSteps — API Documentation (planned contract)

Status: **PLANNED** — endpoints listed here are the intended contract. Each ticket updates its section when implemented; the live OpenAPI spec is served at `/api/docs` (Swagger UI) and `/api/docs-json` outside production (implemented, TKT-009); `pnpm --filter @littlesteps/api openapi:export` writes it to a file. Nothing below is implemented yet.

Base path: `/api/v1`. JSON only. Auth via httpOnly cookies (`ls_at`, `ls_rt`). State-changing requests require header `X-LS-Client: web` (**enforced since TKT-023**: `403 FORBIDDEN` without it, checked before anything else). **Every route needs a logged-in parent unless it is marked Public** (secure by default). Default is authenticated; **Public** marks exceptions.

## Conventions

- Errors (implemented, TKT-008): `{ "statusCode": 400, "error": "Bad Request", "message": "Validation failed", "requestId": "…", "code": "VALIDATION_FAILED", "details": [{ "field": "email", "message": "…" }] }`. `code` is a stable value from `ErrorCode` (`@littlesteps/shared`); `details` is present for validation errors. 5xx responses always use the generic message "Something went wrong" (details are logged server-side with the request ID). Unmatched routes return 404 "Resource not found" without echoing the URL.
- Request IDs: every response carries `X-Request-Id` (a well-formed caller-supplied `X-Request-Id` is echoed, otherwise a UUID is generated); the same ID is in error bodies and server logs.
- Validation: unknown body properties are **rejected** (400, field listed), not silently dropped; JSON bodies are limited to 100 kB (413).
- Security headers: strict `Content-Security-Policy: default-src 'none'`, `nosniff`, `no-referrer`, no `X-Powered-By`. CORS allows only the web origin (`WEB_BASE_URL`) with credentials; other origins receive no CORS headers.
- Pagination: `?page=1&pageSize=20` → `{ items, page, pageSize, total }`
- IDs: UUID. Dates: ISO 8601 UTC.
- Cross-parent access to a child returns **404**.
- Rate limits (implemented, TKT-008 and TKT-024): default 120 req/min per IP for all routes (health endpoints exempt); stricter per-route limits on the auth endpoints (see "Rate limiting" below). A throttled request gets `429` with `code: "RATE_LIMITED"` and a `Retry-After` header (seconds).

## Health

| Method | Path          | Auth   | Ticket                                                                                                                                          |
| ------ | ------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | /health       | Public | 008 — `{ "status": "ok" }` (liveness; never touches dependencies)                                                                               |
| GET    | /health/ready | Public | 008 — `200 { status, ok, checks }`, or `503` with each check `up`/`down` (no error details); includes a `database` check (implemented, TKT-010) |

## Auth (TKT-022–027)

| Method | Path                         | Auth                             | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------ | ---------------------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | /auth/register               | Public                           | **Implemented (TKT-022, signs in since TKT-023).** Create parent and sign in; body `{ email, password, displayName, consent: { privacyNoticeVersion, termsVersion, parentalConsent: true } }`. `201` returns `{ id, email, displayName, createdAt }` and sets the session cookies (no token in the body). `400 VALIDATION_FAILED`; `403` without the client header; `409 CONFLICT` for an existing email (generic message, ADR-038); `429`. Details below. |
| POST   | /auth/login                  | Public                           | **Implemented (TKT-023).** `{ email, password }`. `200` returns the parent and sets `ls_at` and `ls_rt`. `401 INVALID_CREDENTIALS` (same message and about the same time for an unknown email and a wrong password); `400`; `403` without the client header.                                                                                                                                                                                               |
| POST   | /auth/refresh                | Public (refresh cookie)          | **Implemented (TKT-023).** No body. `204` and new `ls_at` + `ls_rt`; the old refresh token is retired. A retired token presented again revokes the whole session family (`401`). `401 UNAUTHENTICATED` also for no, unknown or expired tokens; cookies are cleared.                                                                                                                                                                                        |
| POST   | /auth/logout                 | Public (uses the refresh cookie) | **Implemented (TKT-023).** `204`, revokes the session family, clears both cookies. Always succeeds, even without a session, so a parent can always log out.                                                                                                                                                                                                                                                                                                |
| POST   | /auth/password-reset/request | Public                           | **Implemented (TKT-026).** `{ email }` → always `202`, no body, whether or not the address has an account                                                                                                                                                                                                                                                                                                                                                  |
| POST   | /auth/password-reset/confirm | Public                           | **Implemented (TKT-026).** `{ token, newPassword }` → `204`; single use; ends every session; does not sign in                                                                                                                                                                                                                                                                                                                                              |
| GET    | /consent/current             | Public                           | **Implemented (TKT-027).** `{ privacyNoticeVersion, termsVersion }`: the versions a new parent must accept (date strings from `POLICY_VERSIONS` in the shared package)                                                                                                                                                                                                                                                                                     |

## Parent profile (TKT-025)

| Method | Path                | Purpose                                                                                                                     |
| ------ | ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| GET    | /me                 | **Implemented (TKT-025).** The signed-in parent: `{ id, email, displayName, breakReminderMinutes, createdAt }`              |
| PATCH  | /me                 | **Implemented (TKT-025).** `{ displayName?, breakReminderMinutes? }` (5 to 120, or `null` = off); only what is sent changes |
| POST   | /me/change-password | **Implemented (TKT-025).** `{ currentPassword, newPassword }` → `204`; ends the parent's other sessions, keeps this one     |
| DELETE | /me                 | **Implemented (TKT-025).** `{ password }` → `204`; erases the parent and all their data, clears the cookies                 |
| POST   | /me/export          | **Implemented (TKT-070).** `{ password }` → a JSON file with all your data (see "Data export" below)                        |

## Children (TKT-032)

| Method | Path                      | Purpose                                                      |
| ------ | ------------------------- | ------------------------------------------------------------ |
| GET    | /children                 | List own children                                            |
| POST   | /children                 | `{ nickname, ageGroup, avatarKey }` (max 6)                  |
| GET    | /children/:childId        | Get one                                                      |
| PATCH  | /children/:childId        | Update                                                       |
| DELETE | /children/:childId        | Delete + cascade (`{ password }` required)                   |
| POST   | /children/:childId/export | **Implemented (TKT-070).** `{ password }` → one child's data |

## Content (TKT-035–036)

| Method | Path                                        | Purpose                                                  |
| ------ | ------------------------------------------- | -------------------------------------------------------- |
| GET    | /children/:childId/categories               | Published categories with progress counts for that child |
| GET    | /children/:childId/categories/:slug/lessons | Lessons (age-filtered) with status and stars             |
| GET    | /lessons/:lessonId                          | Lesson with ordered activities (summary)                 |
| GET    | /activities/:activityId                     | Activity with questions and options                      |

## Attempts and progress (TKT-057–058)

| Method | Path                                            | Purpose                                                                                |
| ------ | ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| POST   | /children/:childId/attempts                     | Start attempt `{ activityId }`                                                         |
| POST   | /children/:childId/attempts/:attemptId/complete | Submit `{ answers[], hintsUsed, retries }` → `{ stars, lessonProgress, newRewards[] }` |
| GET    | /children/:childId/progress                     | Per-category and per-lesson progress                                                   |

## Rewards (TKT-062)

| Method | Path                       | Purpose                                                                            |
| ------ | -------------------------- | ---------------------------------------------------------------------------------- |
| GET    | /children/:childId/rewards | **Implemented (TKT-062).** The reward shelf: the catalogue with `earnedAt` or null |

## Parent dashboard (TKT-064–065)

| Method | Path                                  | Purpose                                                                           |
| ------ | ------------------------------------- | --------------------------------------------------------------------------------- |
| GET    | /children/:childId/dashboard/summary  | **Implemented (TKT-064).** Stars, lessons completed, categories explored, rewards |
| GET    | /children/:childId/dashboard/history  | **Implemented (TKT-065).** Paginated finished activities, newest first            |
| GET    | /children/:childId/dashboard/practice | **Implemented (TKT-065).** Rule-based practice ideas with a disclaimer            |

### POST /auth/register (implemented, TKT-022)

| Field         | Rules                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `email`       | Required. Trimmed and lower-cased before it is stored, so `Ada@Example.com` and `ada@example.com` are the same account. Valid address, at most 254 characters.                                                                                                                                                                                                                                               |
| `password`    | Required, 10 to 128 characters (any characters, spaces and unicode allowed). Rejected when it is a very common password (`password123`), a common word with digits or symbols added (`Welcome2024!!`, `p@ssw0rd`), a repeated or sequential pattern (`1111111111`, `abcdefghij`), or equal to the email, its local part or the display name. No "must contain a symbol" rules. Never logged, never returned. |
| `displayName` | Required, trimmed, 1 to 60 characters.                                                                                                                                                                                                                                                                                                                                                                       |
| `consent`     | Required object: `privacyNoticeVersion` and `termsVersion` (1 to 20 characters) and `parentalConsent` which must be exactly `true`. Only validated for now; stored as consent records by TKT-027, which will also check the versions against the current policy.                                                                                                                                             |

Unknown properties (at the top level or inside `consent`) are rejected with `400`; the client cannot set `id`, `passwordHash` or anything else.

Passwords are stored only as **Argon2id** hashes (19 MiB memory, 2 passes, 1 lane: the OWASP minimum recorded in docs/SECURITY.md), with a fresh salt for every hash. The settings are stored inside each hash, so they can be raised later and old hashes still verify.

**Duplicate email (ADR-038):** `409` with `code: "CONFLICT"` and the generic message "We could not create an account with those details". The response says nothing more than the status itself (it does not repeat the email), and the password is hashed before the database is touched, so a duplicate takes about as long as a success. This does let someone learn that an email is registered; that is accepted so a parent who forgot they have an account can be told, and it is limited by rate limiting (stricter limits arrive in TKT-024). Simultaneous registrations are safe: the database's unique constraint decides, so exactly one wins.

Example validation error:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "requestId": "…",
  "code": "VALIDATION_FAILED",
  "details": [
    {
      "field": "password",
      "message": "That password is too common. Choose something harder to guess."
    }
  ]
}
```

### Sessions and cookies (implemented, TKT-023)

| Cookie  | Holds                                                                              | Lifetime                                                  | Path           | Attributes                                                                       |
| ------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------- |
| `ls_at` | Access token (a signed JWT: only the parent id, issuer, audience, type and expiry) | 15 minutes                                                | `/`            | httpOnly, SameSite=Lax, Secure when `COOKIE_SECURE` is on (always in production) |
| `ls_rt` | Refresh token (256 random bits; only its SHA-256 is stored)                        | 30 days, **sliding** (every refresh starts a new 30 days) | `/api/v1/auth` | httpOnly, SameSite=Lax, Secure as above                                          |

No `Domain` is set, so cookies belong to the exact host. Tokens are never in a response body.

**Refresh rotation and reuse detection.** Each login starts a session _family_. Every refresh retires the token used and issues the next one in the same family. If a retired (or logged-out) token is presented again, someone else has a copy, so the **whole family is revoked** and that login must start again. Other logins of the same parent are unaffected. Two simultaneous refreshes with the same token look like a reuse: one wins, then the family is revoked (strict by design, ADR-039; the web client sends one refresh at a time).

**Access token checks.** Signature (HS256 only), expiry, issuer, audience and type. An expired, tampered, unsigned or differently signed token is a `401 UNAUTHENTICATED`. Only the cookie is read, never an `Authorization` header. The check does not look at the database, so an access token already issued still works until it expires (at most 15 minutes) after logout; handlers that need the live parent look it up.

**CSRF.** SameSite=Lax cookies plus the required `X-LS-Client: web` header on every POST, PATCH, PUT and DELETE (including login and register), plus a CORS allow-list that only names the web app.

**Cleanup.** Expired sessions are deleted hourly (first run a minute after start). Revoked sessions that have not expired are kept on purpose: they are how a reused token is recognised.

Example: after a refresh failure the response is `401 { "code": "UNAUTHENTICATED" }` and both cookies are cleared, which is what the web client's single refresh-and-retry expects.

### Rate limiting (implemented, TKT-024)

| Route                 | Limit per IP per minute   | Own counter |
| --------------------- | ------------------------- | ----------- |
| `POST /auth/register` | 5                         | yes         |
| `POST /auth/login`    | 10                        | yes         |
| `POST /auth/refresh`  | 30                        | yes         |
| `POST /auth/logout`   | 30                        | yes         |
| everything else       | 120 (health checks: none) | per route   |

A limit is checked before anything else about the request (before the password is looked at). `429` bodies use the uniform error format and carry `Retry-After`; no cookies are set.

**Per-email login backoff.** Separately from the IP limits, each email address gets 5 login attempts; after that, attempts for that email are refused with `429` (code `RATE_LIMITED`, `Retry-After` in seconds) for 30 seconds, then 1, 2, 4 and 8 minutes, up to 15. A successful login clears the count; the count is forgotten after 30 minutes without attempts. Properties: unknown and known emails behave identically (it cannot be used to find accounts); capitalisation and spaces do not matter; the correct password is also refused while paused (otherwise a guesser could tell when they hit it); refused attempts do not make the pause longer; an attempt counts when it starts, so parallel guesses cannot slip past. A person can be paused by someone else guessing their email (at most 15 minutes); that is the price of stopping password guessing from many addresses at once.

**Which address is "the client"?** By default (`TRUST_PROXY=0`) the connection's address, and `X-Forwarded-For` is ignored so it cannot be faked. **Behind the Next.js proxy every visitor currently shares the web server's address, so the per-IP limits act as one limit for the whole site, and the per-email backoff is what protects accounts.** Setting `TRUST_PROXY=1` with only Next in front is **not safe**: the Next rewrite passes a client's own `X-Forwarded-For` through (verified in TKT-024), so a client could fake its address and dodge the per-IP limits. Passing the real client address to the API safely is TKT-100.

**Protected routes.** Every route needs a login unless it is marked `@Public()`. A test lists every registered route and fails if the set of public routes changes without the expected list being updated, if a protected route answers anything but 401 when called without a login, or if a public route that changes something lacks its own stricter limit.

### Parent profile and account (implemented, TKT-025)

- All four routes need a login (the default) and the `X-LS-Client` header on writes. `PATCH /me` rejects unknown properties (email and password cannot be changed there).
- **Password confirmation.** Change-password and delete need the current password. A wrong one is **`403` with code `INVALID_CREDENTIALS`** (never 401, which would make the web app try to refresh the session). Confirmation shares the **login attempt limit** per email, so a stolen session cannot be used to guess the password (5 tries, then `429` with `Retry-After`). Both routes are also limited to 5 requests a minute per IP.
- **Change password:** the new password follows the registration rules, must differ from the current one, and ends every other login session of the parent. The session making the request stays signed in (the access token carries a session id, `sid`, so no extra cookie is needed). Other devices' access tokens still work until they expire (up to 15 minutes).
- **Delete account:** one database delete; children, progress, attempts, rewards, sessions, consents and reset tokens go with the parent (the schema cascades). Shared content is untouched. A leftover access token for a deleted account is answered `401`.

### Consent records (implemented, TKT-027)

- `GET /consent/current` is public. The web registration form reads it and sends those versions back in `consent`.
- `POST /auth/register` refuses (400, plain message, field named) a `consent` whose `privacyNoticeVersion` or `termsVersion` is not the current one, before any password work, so nobody consents to text they were not shown. `parentalConsent` must still be exactly `true`.
- On success three `ConsentRecord` rows are stored **in the same database statement as the parent** (all or nothing): `PRIVACY_NOTICE` and `TERMS` with their versions, and `PARENTAL_CONSENT` versioned with the terms. Each has a timestamp. **No IP address, device or other data is stored.** A duplicate email stores nothing. Deleting the account deletes its consent records.
- To change a policy: update the text, then bump its date in `POLICY_VERSIONS` (`packages/shared/src/constants.ts`). Existing parents' records keep the version they accepted; asking existing parents to accept a new version is not built yet.

### Password reset (implemented, TKT-026)

- **Request.** Always `202` with an empty body and the same headers, so it cannot be used to find accounts. If the address has an account, an email with a link is sent **in the background** (a slow mail server cannot reveal anything). Asking again within a minute sends nothing new; each request replaces the previous link, so only the newest works. Limited to 5 a minute per IP.
- **The email** has no name or other personal detail, one link, the 30-minute expiry and "if this was not you, ignore it". The link is `<WEB_BASE_URL>/reset-password#token=<token>`: the token is after the `#`, so browsers never send it to servers, logs or other sites. The reset page (TKT-030) reads it from `location.hash`.
- **Token.** 256 random bits; only its SHA-256 is stored; valid 30 minutes; single use (used in one conditional update, so two simultaneous uses cannot both win).
- **Confirm.** A wrong, used or expired token is always the same `400` on `token`. A weak, short or personal new password is a `400` on `newPassword` and does **not** use up the link. On success: the password is replaced (Argon2id), every session of the parent is revoked, other unused links are deleted, and any sign-in pause for that email is lifted. The parent is not signed in; the web app sends them to log in. Limited to 10 a minute per IP.
- **Mail.** `MailService` is an abstract class; `SmtpMailService` sends through SMTP using `MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM` (Mailpit in development: http://localhost:8125) and optionally `MAIL_USER` + `MAIL_PASSWORD` (both or neither) and `MAIL_SECURE`. Tests swap in `InMemoryMailer`. **No production email provider is chosen**; that needs your approval (PRD Q3).
- **Timing.** The two cases do almost the same work (a token is made either way; the email is not awaited), but an existing address also does a short database write, so a very precise attacker could still measure a few milliseconds; the per-IP limit makes that impractical.

### Child profiles (implemented, TKT-032)

- **Fields.** A child has only `id`, `nickname` (1–20 characters, trimmed), `ageGroup` (`AGE_2`–`AGE_5`), `avatarKey` (from the shared list) and `createdAt`. Anything else is a `400`.
- **Ownership.** Every route loads the child with `ChildrenService.findOwned(parentId, childId)`; a child of another parent, a missing id and a malformed id are all the same `404`. Other modules must load a child this way.
- **Limits.** At most 6 children per parent (`409 CONFLICT`, checked under a lock on the parent row so simultaneous requests cannot exceed it). A nickname must be unique among one parent's children (`409 CONFLICT`); two parents may use the same one.
- **Delete.** `DELETE /children/:childId` with `{ password }`; ownership is checked first (404), then the password (`403 INVALID_CREDENTIALS`, shares the login attempt limit). The database cascades to progress, attempts and rewards.

### Content read API (implemented, TKT-035)

- **`GET /children/:childId/categories`** returns published categories in order with `lessonCount` (published lessons suited to the child's age group) and `completedCount` (those the child has completed). **`GET /children/:childId/categories/:slug/lessons`** returns that category's published, age-suited lessons in order with `status` (`NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`) and `bestStars`. Both are `404` for a child that is not yours and for an unknown or unpublished category.
- **Age rule.** A lesson is shown when its `minAgeGroup` is the child's age group or younger (`isAgeAppropriate` in `@littlesteps/shared`).
- **`GET /lessons/:lessonId`** returns one published lesson (in a published category) with its published activities (`id`, `type`, `title`) in order. It has no child, so no age filter or progress; unpublished or malformed ids are `404`. Full activity content is TKT-036.
- **Caching.** The child routes send `Cache-Control: private, no-cache` (they include progress); the lesson route sends `private, max-age=300` (content only).

### Activity content API (implemented, TKT-036)

- **`GET /activities/:activityId`** returns a published activity (in a published lesson and category): `id`, `lessonId`, `type`, `title`, `instruction`, `audioKey`, `config` (checked for its type, defaults filled in), and `questions` in order, each with `prompt`, `audioKey`, `mediaKey` and `options` in order (`id`, `label`, `mediaKey`, `audioKey`, `isCorrect`, `matchGroup`).
- **Correctness is included** so games answer instantly (ADR-007); the server still works out stars from the answers submitted at the end.
- **Errors.** Unpublished, missing or malformed ids are `404`. A stored config that does not match its type is a plain `500` (logged, never described to the client); seed validation prevents it.
- **Caching.** `Cache-Control: private, max-age=300`.
- **Authoring.** Content rules, per-type `config` and the asset manifest are in `docs/CONTENT_GUIDE.md`.

### Attempts and stars (implemented, TKT-057)

The app answers instantly in the browser (ADR-007), but **only the server decides stars**. Both routes need a login and an owned child (another parent's child, or another child's attempt, is `404`).

- **`POST /children/:childId/attempts`** with `{ activityId }` starts an attempt and returns `201 { id, activityId, lessonId, status: "IN_PROGRESS", totalQuestions, startedAt, expiresAt }`. The activity must be published (with its lesson and category) and suited to the child's age group; a missing, unpublished or too-advanced activity is the same `404`. Starting abandons the child's earlier unfinished attempts at the same activity and any older than 24 hours (`status: ABANDONED`).
- **`POST /children/:childId/attempts/:attemptId/complete`** with `{ hintsUsed, retries, answers? }` finishes it and returns `200 { id, activityId, lessonId, status: "COMPLETED", stars, correctCount, totalQuestions, hintsUsed, retries, completedAt }`.
  - `hintsUsed` and `retries` (all wrong tries) are whole numbers from 0 to 1000. `answers` is optional: a list of `{ questionId, misses }`; every question must belong to the attempt's activity, none may repeat, and the misses must add up to `retries`, otherwise `400 VALIDATION_FAILED`.
  - **Anything else in the body is refused** (`400`, "property stars should not exist"): stars, status, activity or child ids can never come from the client.
  - **Idempotent.** Completing an already completed attempt returns the stored result unchanged, whatever the new body says; two requests at the same moment give one result (the database update only succeeds for an `IN_PROGRESS` row).
  - An abandoned or expired (over 24 hours) attempt is `409 CONFLICT` ("Start the activity again"); an expired one is marked abandoned.
  - Lesson progress (TKT-058) is updated in the same database transaction (see below), and the response carries `lessonProgress: { lessonId, status, bestStars }`. Rewards (TKT-061) are awarded in the same transaction and listed in `newRewards` (see below).
- **Stars formula** (one pure function, `apps/api/src/progress/stars.ts`, unit tested). Finishing always gives at least 1 star; nothing can lower a star. `units` is how many separate things the child had to get right, taken from the **stored** content: one per question (flashcards, quizzes, counting), one per pair (matching, memory), one per item (sorting), one per piece (puzzle). `allowance = max(1, floor(units / 3))`.
  - **3 stars:** no hints and wrong tries `<= allowance`.
  - **2 stars:** otherwise, if wrong tries `<= 3 * allowance` (a hint, or a few more tries).
  - **1 star:** otherwise.
  - `correctCount` is the number of questions right at the first try (questions with no misses when `answers` is sent; otherwise assuming each wrong try was on a different question).
- **Stored per attempt:** child, activity, lesson, status, stars, counts, per-question misses (`answers` as `[{ q, m }]`), start and completion times. No device, address or free text is stored. Deleting the child or the parent deletes the attempts.

### Lesson progress (implemented, TKT-058)

- **What is kept.** One `Progress` row per child and lesson, created when the child first **finishes** an activity of it (starting alone changes nothing) and updated in the same transaction as each finished attempt.
- **Rules** (one pure function, `apps/api/src/progress/aggregate.ts`, unit tested):
  - The lesson is `IN_PROGRESS` until **every published activity of the lesson** has a finished attempt, then `COMPLETED`. Unpublished activities do not count. A completed lesson stays completed, even if an activity is added later.
  - `bestStars` is the **average of the child's best stars at each published activity** (an unfinished activity counts as 0), rounded to the nearest whole star, so it grows as the child finishes more. It **never goes down**: a replay can only improve it.
  - `completedAt` is set once, when the lesson first completes; `lastPlayedAt` is updated by every finished attempt.
- **Concurrency.** Finishing two activities of one lesson at the same moment cannot miss the completion: completing an attempt takes a PostgreSQL advisory lock for that child and lesson (`pg_advisory_xact_lock`, released at the end of the transaction), so the lesson updates run one after the other; the unique `(childId, lessonId)` constraint guarantees one row. Completing the same attempt twice changes nothing.
- **`GET /children/:childId/progress`** returns every published category in order, each with `slug`, `title`, `lessonCount` and `completedCount` (lessons suited to the child's age group), `stars` (total of the lessons' best stars) and `lessons[]` (`id`, `slug`, `title`, `status` NOT_STARTED, IN_PROGRESS or COMPLETED, `bestStars`, `completedAt`, `lastPlayedAt`). `Cache-Control: private, no-cache`. Another parent's child or a malformed id is `404`. The content API's lesson list and category counts (`status`, `bestStars`, `completedCount`) read the same rows, so they now show real progress.

### Reward engine (implemented, TKT-061)

Gentle badges and milestones for what a child has done. Rewards are **awarded on the server, inside the transaction that finishes an attempt**, so a reward is never earned without the progress behind it and is rolled back with it.

- **Catalogue.** The `Reward` table, seeded by `pnpm db:seed` from `prisma/seed-data/rewards.ts` (11 rewards): First lesson; 5, 10 and 25 lessons; one badge for finishing every lesson of each of the 5 categories; Explorer (played in every category); Super game (a game finished with no wrong tries and no hints). Seeding matches on `code`, so it is safe to repeat and applies edits; it leaves `isActive` alone, so a reward an operator switched off stays off. Rewards are never deleted.
- **Rules** (`apps/api/src/rewards/rules.ts`, pure functions of what the child has done; settings per rule are checked by `@littlesteps/shared`): `FIRST_LESSON`; `LESSONS_COMPLETED { count }`; `CATEGORY_COMPLETED { categorySlug }` (every published lesson of that category **suited to the child's age group** is complete); `ALL_CATEGORIES_TRIED` (something finished in every category that has lessons for the child); `PERFECT_ACTIVITY` (this attempt had no wrong tries and no hints). **No rule looks at the clock**: no streaks, no coming back, nothing that is lost. A new rule is a new evaluator entry, a settings schema and a `RewardRule` value. A reward whose settings do not fit its rule is skipped, so one bad row cannot break play.
- **Exactly once.** After a finished attempt updates the lesson progress, every active reward the child does not have yet is checked and the new ones are inserted with `ON CONFLICT DO NOTHING` on the unique `(childId, rewardId)`, which also says which were really new. A PostgreSQL advisory lock for the child makes two lessons finished at the same moment be checked one after the other, so neither can stop one short of "five lessons" and nobody misses the reward.
- **In the attempt response.** `POST /children/:childId/attempts/:attemptId/complete` returns `newRewards: [{ code, title, description, type, iconKey }]` (empty when nothing new). It comes from the awards stored against the attempt, so completing the same attempt again returns the same list. The reward shelf (`GET /children/:childId/rewards`) is TKT-062.

### Reward shelf (implemented, TKT-062)

- **`GET /children/:childId/rewards`** returns the child's shelf as a list in the catalogue's order: `{ code, title, description, type, iconKey, earnedAt }`, where `earnedAt` is the time **this child** earned it or `null` while it is still to be found. `Cache-Control: private, no-cache`. A child with no catalogue yet gets an empty list.
- **Active rewards are listed. A reward an operator switched off later is still listed if this child already earned it** (nothing a child has earned is taken away); one that was switched off and never earned is hidden.
- **Ownership.** Another parent's child, a missing child and a malformed id are the same `404 NOT_FOUND`, and nothing about the catalogue is leaked in the error.
- **Locked rewards** carry the same words as earned ones; the app decides how to show them (a silhouette and a gentle hint, never "you failed").
- **With the attempt response.** `POST .../attempts/:id/complete` lists `newRewards` for the attempt just finished; a reward is reported as new only by the attempt that earned it (a later attempt reports nothing for it), and completing the same attempt again returns the same list, so a response lost to a network failure is not lost to the child. The shelf shows the same rewards afterwards.

### Dashboard summary (implemented, TKT-064)

`GET /children/:childId/dashboard/summary` (a parent's login; `Cache-Control: private, no-cache`) returns one child's progress at a glance:

```json
{
  "totalStars": 6,
  "lessons": { "completed": 2, "total": 22 },
  "categories": [
    {
      "slug": "alphabet",
      "title": "Alphabet",
      "lessonCount": 9,
      "completedCount": 2,
      "stars": 6,
      "explored": true
    }
  ],
  "categoriesExplored": 1,
  "rewards": { "earned": 2, "total": 11 },
  "lastPlayedAt": "2026-11-21T08:50:31.316Z",
  "completedLessons": [
    {
      "id": "...",
      "title": "Letters D to F",
      "categorySlug": "alphabet",
      "categoryTitle": "Alphabet",
      "bestStars": 3,
      "completedAt": "..."
    }
  ]
}
```

- **What is counted.** Only published lessons in published categories that **suit the child's age group** (the same lessons the child sees). `totalStars` is the total of the lessons' best stars (the stars on the child's lesson tiles); a category's `stars` is the same for that category. `lessons.total` is the number of those lessons, `completed` the ones with a completed progress row.
- **Explored.** A category is explored once the child has **finished** at least one activity in it. A merely started or abandoned attempt does not count (the same meaning as the Explorer badge).
- **Rewards.** `earned` is the badges this child has earned; `total` is the shelf size: the active rewards plus any switched off later that the child earned.
- **Last played.** The completion time of the child's newest finished attempt, or `null`.
- **Nothing is mixed between children.** Everything is filtered by this child's id, so a sibling's stars, play and badges never appear.
- **A child who has not played** gets zeros, `lastPlayedAt: null` and an empty `completedLessons`, never an error; with no content at all, empty lists too. Every published category is always listed, in order.
- **Efficiency.** Five queries whatever the amount of content (categories with their lessons and this child's progress in one query; distinct finished lessons; the newest finished attempt; two reward counts), all using the `childId` indexes; the lists are put together in memory (no query per lesson or category).
- **Ownership.** Another parent's child, a missing child and a malformed id are the same `404 NOT_FOUND`.

### Dashboard history and practice ideas (implemented, TKT-065)

Both need a parent's login, are `private, no-cache`, and give the same `404` for another parent's child, a missing child and a malformed id.

- **`GET /children/:childId/dashboard/history?page=1&pageSize=20`** returns `{ items, page, pageSize, total }`. `pageSize` is 1 to 100 (default 20); `page` starts at 1. A bad or unknown query parameter is `400 VALIDATION_FAILED`. Items are the child's **finished** activities (started or abandoned attempts are not history), **newest first** by completion time with the attempt id as the tie-break, so pages never repeat or skip an item even when two activities finish at the same moment. Each item has `attemptId`, `completedAt`, `stars`, `hintsUsed`, `retries`, `activity { id, title, type }`, `lessonTitle`, `categorySlug` and `categoryTitle`. A page past the end is an empty `items` with the real `total`.
- **`GET /children/:childId/dashboard/practice`** returns `{ disclaimer, suggestions }`. The rules are a pure function (`apps/api/src/dashboard/practice-rules.ts`) of simple counts, with named thresholds, so every idea can be checked:
  - **Too little data:** fewer than `MIN_ATTEMPTS_OVERALL` (3) finished activities in all gives **no suggestions** (the disclaimer is still returned).
  - **`PLAY_AGAIN`:** a lesson with at least `MIN_LESSON_ATTEMPTS` (3) finished attempts where each attempt needed on average at least `HIGH_HELP_PER_ATTEMPT` (2) second tries and hints together. `basedOn: { attempts, helpPerAttempt }`. Highest average first.
  - **`FINISH_LESSON`:** a lesson that is in progress (started, not completed), at most `MAX_FINISH_IDEAS` (2), the furthest along first. `basedOn: { activitiesFinished, activitiesTotal }`.
  - **`TRY_CATEGORY`:** a category with lessons suited to the child and no finished attempts, at most `MAX_TRY_IDEAS` (2). `basedOn: { attempts: 0, lessons }`.
  - The order is play again, finish, try; a lesson is never suggested twice; at most `MAX_SUGGESTIONS` (5) in all. Only lessons suited to the child's age group and published count.
  - **Wording.** Each idea has a plain `reason` for a parent ("Letters A to C has had a few hints and second tries. Playing it again together could be fun."): no scores, no comparison with other children, **no claim about development or ability**. A test scans every possible reason and the fixed `disclaimer` for banned words (delay, behind, weak, slow, struggle, problem, below, average, deficit, concern, ...) and for digits. The `disclaimer` says the ideas come from simple counts, are not an assessment and say nothing about how the child is developing.
  - Later, the adaptive learning skill data (TKT-094) may add friendlier skill words ("new", "practising", "going well"); that needs the owner's approval first.

### Data export (implemented, TKT-070)

- **`POST /me/export`** and **`POST /children/:childId/export`**, both with `{ password }`. They are `POST`, not `GET` as first planned, because the password must travel in the body and never in an address (addresses end up in logs, history and referrers). They only read.
- **Answers:** `200` with `Cache-Control: no-store` and `Content-Disposition: attachment`. A missing password is `400`, a wrong one `403 INVALID_CREDENTIALS` (and shares the login backoff), no login is `401`. For the child route, **ownership is checked first**: another parent's child, a missing child and a malformed id are the same `404`, whatever password was sent. Limited to **5 a minute** per address, like the other password-protected actions.
- **Full export** (`format: "littlesteps-export-v1"`): `{ format, exportedAt, parent, consents, children }`. `parent` is `{ id, email, displayName, breakReminderMinutes, createdAt }`; `consents` is `{ type, version, acceptedAt }` each; each child has `id, nickname, ageGroup, avatarKey, createdAt`, `lessonProgress` (lesson and category names, status, best stars, dates), `attempts` (id, activity and lesson names, type, status, stars, correct count, total questions, hints, second tries, the recorded answers, start and finish times) and `badges` (code, title, date earned). The child export is `{ format, exportedAt, child }` with the same child detail.
- **Never in an export:** the password hash, login (refresh) tokens, password-reset tokens, internal keys such as `parentId`, anything of another parent, and the shared learning content itself (only the names of the lessons and activities used).
- **Kept honest by tests:** the export is built from explicit field lists, and a test compares them with every column of every table that holds a parent's or child's data, so **a new column fails the test until it is either exported or listed as excluded with a reason**. When the adaptive learning data (TKT-094, `SkillMastery`) arrives it must be added to the export and the deletion test, which will fail until it is.
