# LittleSteps — API Documentation (planned contract)

Status: **PLANNED** — endpoints listed here are the intended contract. Each ticket updates its section when implemented; the live OpenAPI spec is served at `/api/docs` (Swagger UI) and `/api/docs-json` outside production (implemented, TKT-009); `pnpm --filter @littlesteps/api openapi:export` writes it to a file. Nothing below is implemented yet.

Base path: `/api/v1`. JSON only. Auth via httpOnly cookies (`ls_at`, `ls_rt`). State-changing requests require header `X-LS-Client: web`. Default is authenticated; **Public** marks exceptions.

## Conventions

- Errors (implemented, TKT-008): `{ "statusCode": 400, "error": "Bad Request", "message": "Validation failed", "requestId": "…", "code": "VALIDATION_FAILED", "details": [{ "field": "email", "message": "…" }] }`. `code` is a stable value from `ErrorCode` (`@littlesteps/shared`); `details` is present for validation errors. 5xx responses always use the generic message "Something went wrong" (details are logged server-side with the request ID). Unmatched routes return 404 "Resource not found" without echoing the URL.
- Request IDs: every response carries `X-Request-Id` (a well-formed caller-supplied `X-Request-Id` is echoed, otherwise a UUID is generated); the same ID is in error bodies and server logs.
- Validation: unknown body properties are **rejected** (400, field listed), not silently dropped; JSON bodies are limited to 100 kB (413).
- Security headers: strict `Content-Security-Policy: default-src 'none'`, `nosniff`, `no-referrer`, no `X-Powered-By`. CORS allows only the web origin (`WEB_BASE_URL`) with credentials; other origins receive no CORS headers.
- Pagination: `?page=1&pageSize=20` → `{ items, page, pageSize, total }`
- IDs: UUID. Dates: ISO 8601 UTC.
- Cross-parent access to a child returns **404**.
- Rate limits: default 120 req/min per IP for all routes (implemented, TKT-008; health endpoints exempt), `429` with `Retry-After`. Stricter limits for auth endpoints (5–10 req/min/IP + per-email backoff) arrive in TKT-024. Behind a reverse proxy the real client IP needs `trust proxy` configuration (deployment ticket TKT-085).

## Health

| Method | Path          | Auth   | Ticket                                                                                                                                          |
| ------ | ------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | /health       | Public | 008 — `{ "status": "ok" }` (liveness; never touches dependencies)                                                                               |
| GET    | /health/ready | Public | 008 — `200 { status, ok, checks }`, or `503` with each check `up`/`down` (no error details); includes a `database` check (implemented, TKT-010) |

## Auth (TKT-022–027)

| Method | Path                         | Auth                    | Purpose                                                                                                                        |
| ------ | ---------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| POST   | /auth/register               | Public                  | Create parent; body `{ email, password, displayName, consent: { privacyNoticeVersion, termsVersion, parentalConsent: true } }` |
| POST   | /auth/login                  | Public                  | `{ email, password }` → sets cookies                                                                                           |
| POST   | /auth/refresh                | Public (refresh cookie) | Rotate refresh token                                                                                                           |
| POST   | /auth/logout                 | Parent                  | Revoke current session                                                                                                         |
| POST   | /auth/password-reset/request | Public                  | `{ email }` → always 202                                                                                                       |
| POST   | /auth/password-reset/confirm | Public                  | `{ token, newPassword }`                                                                                                       |
| GET    | /consent/current             | Public                  | Current policy versions                                                                                                        |

## Parent profile (TKT-025)

| Method | Path                | Purpose                                       |
| ------ | ------------------- | --------------------------------------------- |
| GET    | /me                 | Current parent                                |
| PATCH  | /me                 | Update displayName, breakReminderMinutes      |
| POST   | /me/change-password | `{ currentPassword, newPassword }`            |
| DELETE | /me                 | `{ password }` — deletes account and all data |
| GET    | /me/export          | Export all data (JSON) — TKT-070              |

## Children (TKT-032)

| Method | Path                      | Purpose                                     |
| ------ | ------------------------- | ------------------------------------------- |
| GET    | /children                 | List own children                           |
| POST   | /children                 | `{ nickname, ageGroup, avatarKey }` (max 6) |
| GET    | /children/:childId        | Get one                                     |
| PATCH  | /children/:childId        | Update                                      |
| DELETE | /children/:childId        | Delete + cascade (`{ password }` required)  |
| GET    | /children/:childId/export | Export child data — TKT-070                 |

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

| Method | Path                       | Purpose                               |
| ------ | -------------------------- | ------------------------------------- |
| GET    | /children/:childId/rewards | Catalogue with earned flags and dates |

## Parent dashboard (TKT-064–065)

| Method | Path                                  | Purpose                                                |
| ------ | ------------------------------------- | ------------------------------------------------------ |
| GET    | /children/:childId/dashboard/summary  | Stars, lessons completed, categories explored, rewards |
| GET    | /children/:childId/dashboard/history  | Paginated attempts                                     |
| GET    | /children/:childId/dashboard/practice | Rule-based practice suggestions                        |
