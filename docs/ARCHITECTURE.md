# LittleSteps — System Architecture

Status: DRAFT v0.1 · Decisions are logged in [DECISIONS.md](DECISIONS.md).

## 1. Overview

```
 Browser (parent or child on a parent-authenticated device)
        │  HTTPS
        ▼
 Next.js web app (App Router)  ──── same-origin /api/* rewrite ────►  NestJS REST API (/api/v1)
   - Server components for shell,                                        - Auth, business rules, scoring
     client components for play                                          - Prisma ORM
   - Static content assets (SVG, audio)                                        │
                                                                                ▼
                                                                         PostgreSQL
```

- **Monorepo** (pnpm workspaces): `apps/web`, `apps/api`, `packages/shared`, plus root `prisma/`.
- **Frontend** renders UI and handles interaction. **All business rules** (scoring, progress, rewards, authorisation, suggestions) live in the API.
- **Same-origin proxy:** Next.js `rewrites()` forwards `/api/*` to the API so cookies are first-party (`SameSite=Lax`), no wide CORS and no tokens in JS-accessible storage.

## 2. Technology choices

Fixed by the brief: Next.js (App Router), React, TypeScript, Tailwind CSS, Framer Motion, NestJS, REST, PostgreSQL, Prisma, ESLint, Prettier, Jest, Vitest, React Testing Library, Playwright, Swagger/OpenAPI, Git/GitHub.

Proposed additions (each explained; approve with the plan):

| Library                                | Where       | Why it is needed                                                                                                                                                                                                                                                                                                                        |
| -------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm workspaces                        | root        | Fast, strict dependency resolution, first-class monorepo support, no extra tooling. Turborepo is **not** adopted; `pnpm -r` is enough for 3 packages.                                                                                                                                                                                   |
| `argon2`                               | api         | Argon2id is the current recommended password hash; avoids rolling our own.                                                                                                                                                                                                                                                              |
| `@nestjs/jwt`                          | api         | Sign/verify access tokens without Passport overhead.                                                                                                                                                                                                                                                                                    |
| `@nestjs/throttler`                    | api         | Rate limiting on sensitive endpoints (required by brief).                                                                                                                                                                                                                                                                               |
| `helmet`                               | api         | Secure HTTP headers.                                                                                                                                                                                                                                                                                                                    |
| `class-validator`, `class-transformer` | api         | NestJS-standard DTO validation (brief: validate all input).                                                                                                                                                                                                                                                                             |
| `nestjs-pino`                          | api         | Structured JSON logging with request IDs and redaction.                                                                                                                                                                                                                                                                                 |
| `@nestjs/swagger`                      | api         | OpenAPI (required).                                                                                                                                                                                                                                                                                                                     |
| `nodemailer`                           | api         | Email abstraction for password reset (SMTP → Mailpit in dev, provider in prod).                                                                                                                                                                                                                                                         |
| `zod`                                  | web, shared | Form/schema validation in the browser and shared constants/types; no duplicate rule definitions on the client.                                                                                                                                                                                                                          |
| `react-hook-form`                      | web         | Accessible, performant forms for parent screens.                                                                                                                                                                                                                                                                                        |
| `@tanstack/react-query`                | web         | Caching, retry and loading/error state for API calls; reduces bespoke fetch code.                                                                                                                                                                                                                                                       |
| `@dnd-kit/core`                        | web         | Accessible drag-and-drop with pointer, touch and keyboard sensors. Hand-rolled DnD would fail accessibility requirements.                                                                                                                                                                                                               |
| `lottie-web` 5.13.0 (light build)      | web         | **Implemented, TKT-090 (ADR-042).** Plays designed vector animations (celebrations, mascot, scenery) through `components/shared/LottieAnimation`. Light build: no expression engine, so no `unsafe-eval`. Loaded lazily, child screens only; sample files in `public/animations` listed in `lib/animation/manifest.ts`.                 |
| `three` 0.187.0 (+ `@types/three`)     | web         | **Implemented, TKT-091 (ADR-043).** A few interactive 3D accent scenes (collectible star, shape explorer, star burst) through `components/shared/Scene3D`. Plain Three.js with our own wrapper (no React Three Fiber). Lazy, after a WebGL check, with a 2D fallback; never needed to finish an activity. Lazy chunk about 144 KB gzip. |
| `packages/learning-engine` (in-repo)   | api, shared | **Core implemented, TKT-093 (planner and mastery rules; storage TKT-094, endpoint TKT-095).** The rule-based adaptive learning engine as a pure TypeScript package: no extra dependency.                                                                                                                                                |
| `@axe-core/playwright`                 | e2e         | Automated accessibility checks.                                                                                                                                                                                                                                                                                                         |
| `husky`, `lint-staged`                 | root        | Pre-commit lint/format.                                                                                                                                                                                                                                                                                                                 |

No analytics, advertising or tracking libraries will be added.

## 3. Repository layout

```
apps/
  web/                    Next.js app
    app/                  routes (route groups below)
      (marketing)/        landing, privacy, terms
      (auth)/             register, login, reset password
      (parent)/           parent area: dashboard, children, settings
      (child)/            child mode: home, category, lesson, rewards
    components/
      ui-child/           child design-system components
      ui-parent/          parent design-system components
      shared/             icons, illustration, audio button
    features/             alphabet/, numbers/, colours-shapes/, animals/, objects/, games/, lesson-player/, rewards/, parent-dashboard/, auth/, children/
    hooks/  services/  types/  styles/  lib/
    public/               illustrations, audio (allow-listed media)
  api/
    src/
      auth/ users/ children/ categories/ lessons/ activities/
      progress/ rewards/ dashboard/ privacy/ health/ mail/
      common/ (guards, filters, decorators, pipes, interceptors)
      config/ (env validation)
      prisma/ (PrismaService)
    test/                 integration (supertest) tests
packages/
  shared/                 enums, constants (age groups, activity types), API DTO types, zod schemas
prisma/
  schema.prisma  migrations/  seed.ts  seed-data/   (content as typed data files)
e2e/                      Playwright tests
docs/  tickets/  .github/workflows/
```

Deviation from the brief's sample: `e2e/` is a top-level workspace for Playwright, `privacy/`, `health/` and `mail/` API modules are added, and `seed-data/` holds content separated from seed logic.

## 4. Backend architecture (NestJS)

- **Modules** are vertical slices: controller (HTTP + Swagger + DTOs) → service (business rules) → Prisma. No Prisma calls in controllers.
- **Global:** `ValidationPipe` (whitelist, forbidNonWhitelisted, transform), exception filter producing a uniform error body, `ThrottlerGuard`, helmet, request-ID logging.
- **AuthGuard** (global, default-deny; `@Public()` opts out) resolves `req.parent`. Child-scoped endpoints load children via `findFirst({ id, parentId })` so cross-parent access returns 404 (ownership logic centralised in `ChildrenService.assertOwned`).
- **Error format:** `{ statusCode, error, message, requestId, details? }`.
- **Versioning:** URI prefix `/api/v1`.
- **Scoring and rewards:** `ProgressService` validates submitted answers against stored `AnswerOption.isCorrect`/activity config, computes stars from hints/retries, upserts `Progress`, then calls `RewardsService.evaluate(childId)` inside one transaction; the response contains `newRewards`.
- **Content delivery (ADR-007):** activity payloads include `isCorrect` so games give instant (<100 ms) feedback with no network round trip; toddler content is not secret. Scoring integrity is still server-side: the client submits its per-question outcomes (misses, hints) on completion, the server re-validates them against stored answers and computes stars; stars are never accepted from the client.

## 5. Authentication and sessions

- Argon2id password hashes.
- Access token: JWT, 15 min, httpOnly `Secure` `SameSite=Lax` cookie `ls_at`.
- Refresh token: opaque random 256-bit value, stored **hashed** in `RefreshSession`, 30-day sliding expiry, rotated on every use with reuse detection (token family revoked on reuse), cookie `ls_rt` scoped to `/api/v1/auth`.
- CSRF: SameSite=Lax cookies + required `X-Requested-With`-style custom header (`X-LS-Client: web`) on state-changing requests + strict CORS (same-origin proxy in production).
- **Implemented (TKT-023):** see "Sessions and cookies" in docs/API_DOCUMENTATION.md. Global guards run in this order: rate limit, then the client header, then login; routes are protected unless marked `@Public()`. `ls_at` has path `/` (so the web app's route protection can see that a session exists); `ls_rt` is scoped to `/api/v1/auth`.
- **Rate limiting (TKT-024):** `@nestjs/throttler` with per-route overrides (`@AuthThrottle`), an in-process per-email backoff (`LoginBackoff`), `RATE_LIMIT_SCALE` (1 in real use, enforced in production; test suites raise it) and `TRUST_PROXY` (0 by default). Details: docs/API_DOCUMENTATION.md, "Rate limiting".
- Re-authentication for sensitive actions: endpoint requires `currentPassword` in the body (no long-lived "elevated" state).
- Password reset: random token hashed at rest, 30-minute expiry, single use, revokes all sessions.

## 6. Child mode

Children have no credentials. "Child mode" is a client-side state on a **parent-authenticated** session:

1. Parent selects a profile → app navigates to `/play/[childId]`.
2. Every child API call includes the `childId` in the path; the API verifies ownership on each request.
3. Child routes render no account info. Exit button → **parent gate** (arithmetic challenge + press-and-hold) → returns to the parent area.
4. Parent-only endpoints (settings, children CRUD, dashboard, export) are not linked in child UI; the gate is a UX barrier, while the real security boundary is that the parent session is on the device already (documented limitation in SECURITY.md).

## 7. Frontend architecture (Next.js)

- App Router with **route groups** for distinct visual treatments (`(parent)` vs `(child)` layouts, different Tailwind theme roots).
- Server Components for static shells; Client Components for interactive play. Framer Motion used only in client components, with reduced-motion handling in one shared hook.
- Data via `services/` (typed API client wrapping `fetch` with credentials) and TanStack Query hooks in `features/*/hooks`.
- Types shared from `packages/shared`; the web app never imports from `apps/api`.
- Route protection via Next middleware (checks for the session cookie presence, API does the real verification).
- Audio: `AudioService` abstraction using pre-recorded files when `audioKey` exists, falling back to `speechSynthesis`; every audio control has a visible caption/icon.
- Content model is data-driven: activity `type` selects a renderer from a registry; `config` JSON customises it.

## 8. Content and assets

- Content authored as typed TypeScript/JSON in `prisma/seed-data/`, validated at seed time, inserted idempotently via upsert on slugs.
- Media referenced by **key** (e.g. `img.animal.cow`), resolved by an asset manifest to files in `apps/web/public`. The API never returns arbitrary URLs; the web app only loads same-origin media (CSP enforced).
- No user uploads in MVP (satisfies "secure handling of uploaded media" by not having any; revisit with ADR before adding).

## 9. Configuration and environments

| Env        | Database                   | Mail                   | Notes                                            |
| ---------- | -------------------------- | ---------------------- | ------------------------------------------------ |
| local      | Docker Postgres 16/17      | Mailpit                | `.env` from `.env.example`; no secrets committed |
| test       | Separate DB/schema per run | In-memory mailer       | Jest/Playwright                                  |
| production | Managed Postgres           | Transactional provider | Secrets from host secret store                   |

Environment variables are validated at boot with a schema; the app refuses to start if required values are missing or insecure in production.

## 10. Quality, CI/CD

- GitHub Actions: install → lint → typecheck → unit tests → build → (on main) e2e against Postgres service.
- Prisma migrations applied with `prisma migrate deploy` in deploy step; `migrate dev` locally.
- Conventional Commits; feature branches `feature/TKT-xxx-slug`.

## 11. Observability

Structured JSON logs (pino) with request ID and redaction of cookies/authorization/password fields; `/health` (liveness) and `/health/ready` (DB check); production error tracking selected in TKT-087 (cost approval needed if paid).

## 12. Known limitations / future work

- Child-mode gate is client-enforced (documented).
- Single-region deployment.
- No offline support; PWA possible later.
- Localisation and a content CMS are future epics; the schema leaves room (slug keys, `locale` can be added to content tables).

## Frontend data access (implemented in TKT-020)

Features never call `fetch` themselves. They use the typed API client, usually through TanStack Query.

**API client** (`apps/web/services/apiClient.ts`, errors in `services/api-error.ts`)

```ts
import { apiClient } from "@/services/apiClient";
import { childInputSchema } from "@littlesteps/shared"; // pass a schema to check a reply

const children = await apiClient.get("/children");
const created = await apiClient.post("/children", {
  nickname: "Ada",
  ageGroup: "AGE_3",
  avatarKey: "fox",
});
const checked = await apiClient.get("/some/thing", { schema: childInputSchema }); // parse error if the shape is wrong
```

- Same origin through the Next proxy (ADR-002), base path `/api/v1`, JSON only.
- Every request sends cookies (`credentials: "include"`), `Accept: application/json` and `X-LS-Client: web`.
- Every failure is an `ApiError` with `kind` (`http`, `network`, `timeout`, `parse`), `status` (0 when there was no reply), `code` (one of the shared error codes), `requestId`, `details` and `fieldErrors()` (first message per form field). Replies that are not JSON (a proxy's HTML page) are handled; unknown error codes are ignored.
- Optional `schema` (zod) checks a successful reply; a mismatch is a `parse` error.
- 15 s timeout by default (`timeoutMs` per client or per request). Passing `signal` cancels; a cancelled call rethrows the abort, not an ApiError. An already-cancelled signal sends nothing.
- **401 handling:** one shared refresh (`POST /auth/refresh`) when several requests get 401 at the same time, then each request is retried once. A request that was already in flight when another one renewed the session retries without a second refresh. If the refresh fails or the retry is still 401, the 401 is thrown and `onSessionExpired` is called (so the app can go to log in). Auth endpoints (`/auth/*`) never trigger a refresh. The refresh endpoint arrives with TKT-023; until then a 401 simply ends in the error path.
- The client itself retries nothing else.

**TanStack Query** (`lib/query`, `QueryProvider` in the root layout)

- Reads (queries) retry automatically **only** for failures that can pass by themselves (no connection, timeout, 5xx), twice, after 1 s then 2 s. 4xx errors are never retried.
- Writes (mutations) are **never** retried automatically (repeating a POST could do it twice).
- Data is fresh for 30 s; no refetch when the tab regains focus (a child mid-game must not see content jump).
- **Key conventions** (`lib/query/query-keys.ts`): always build keys with `queryKeys`; keys go from general to specific (`["children", childId, "progress"]`); child data always includes the child id; invalidate by prefix (`queryKeys.children.all()`); keys hold ids and filters only, never tokens or personal text.
- One client per browser session, created in `QueryProvider` (never a module-level singleton, so nothing is shared between users).

**Standard states** (`components/shared`)

```tsx
const query = useQuery({
  queryKey: queryKeys.children.all(),
  queryFn: ({ signal }) => apiClient.get("/children", { signal }),
});

<QueryBoundary
  query={query}
  isEmpty={(list) => list.length === 0}
  empty={<EmptyState title="No children yet" />}
>
  {(list) => <ChildList items={list} />}
</QueryBoundary>;
```

- `LoadingState`: grey placeholders announced as "Loading" (parent) or Pip thinking with the word "Loading" (child).
- `ErrorState`: friendly words chosen by the error code through `describeApiError` (never the server's text, a status number or a stack). Announced as an alert, "Try again" only when trying again can help, and a support reference (the request id) in the parent variant. The child variant is "Oops! Let's try again" with one big button and no codes.
- `QueryBoundary`: loading, error with retry, empty message, or the data.
- A demo with real calls (success, 404, no connection) is in the dev gallery ("API client, loading and error states"); it only sends requests when you press its button.

## Motion, animation and 3D (planned, EPIC 15)

- **One motion model.** `MotionLevel` is `full`, `calm` or `off`, derived from the device setting (`prefers-reduced-motion`) and the in-app calm mode (ADR-031), and every animated component reads it. Framer Motion handles interface motion (taps, transitions, celebrations); Lottie handles designed vector animations (characters, confetti, scenery); Three.js is reserved for a few interactive accent scenes where depth adds something (turning a collectible star, exploring a shape). ADR-041, ADR-042 and ADR-043 record the decisions.
- **Loading.** Lottie and Three.js code is imported lazily and only by the screens that show it (`next/dynamic`, client only). It is never in the parent area and never in the initial bundle of a screen that does not use it. A post-build check (TKT-099) enforces the budgets, like `check:build` does for the gallery.
- **Fallbacks.** Every animation has a still poster frame or static image (calm mode, load failure, hidden tab); every 3D scene has a 2D fallback (no WebGL, error, calm mode, low-power device). 3D and animation are never required to finish an activity.
- **Cost control.** Pixel ratio and frame rate are capped, rendering pauses when off-screen or when the tab is hidden, GPU resources are disposed on unmount, and a low-power mode (few CPU cores or little memory) uses simpler effects.
- **Safety.** No flashing more than 3 times a second (WCAG 2.3.1); no looping motion that cannot be paused beyond 5 seconds; every animation gets a written photosensitivity review. Nothing is read from or fingerprinted through the canvas.
- **CSP.** The strict policy (TKT-071) must not be weakened for animation: the Lottie player must not need `unsafe-eval` (use a build without the expression engine); WebAssembly (`wasm-unsafe-eval`) only with the owner's agreement.

## Adaptive learning engine (planned, EPIC 15)

ADR-044 records the decision. Summary:

- **What it is.** A rule-based, deterministic planner in `packages/learning-engine` (pure TypeScript, no database, network, clock or randomness except what is passed in). `planSession(state, catalogue, options, rng)` chooses the next session; `updateMastery(skillState, attempt, now)` updates one skill after an attempt. It is not machine learning, uses no third-party service and makes no claim about a child's development.
- **Skills.** One skill per letter, number, colour, animal or object (stable `skillKey`, for example `alphabet.b`), defined with the content.
- **Per-skill state.** A confidence level (0 to 4, never shown to the child), exposure count, last practised and next due, and the last few question variants used.
- **Planning rules.** A session mixes items due for review (lowest confidence and most overdue first), one or two new items at a pace that follows recent success, and easy wins at the start and end. Variety limits: no item twice in a row, no more than two of the same activity type in a row, shuffled options with distractors from the same category and similar difficulty, no recent exact question repeated. Difficulty adapts gently (2, 3 or 4 options; more hints after misses; an easy item after two misses and an early, encouraging finish).
- **Spacing.** Higher confidence means the item returns later and less often; a miss brings it back sooner. Intervals are documented constants, tuned by simulation tests with simulated learners (quick, slow, forgetful, random guesser).
- **Where it runs.** The API plans sessions (`GET /children/:childId/session-plan`, TKT-095) because attempts are scored on the server (ADR-007), and updates mastery when an attempt completes (TKT-094). With adaptation off, or too little data, the plain lesson order is used.
- **Data and privacy.** `SkillMastery` rows hold counts, times and a few variant ids per child and skill: no free text, no device data, no cross-child comparison. They are covered by consent, export and deletion like progress data; parents can switch adaptation off and start a child's history afresh (TKT-098). Adding the table needs the owner's approval first (TKT-094).

**Implemented in TKT-093 (the engine core; nothing is stored yet).** The package is `packages/learning-engine` (pure TypeScript; it needs only `@littlesteps/shared` for the types). Nothing in it reads a clock, a database or `Math.random`: time is passed in, and randomness is a seeded generator (`createRng`), so a plan can be reproduced exactly.

_Per skill_ (`SkillState` in `packages/shared/src/learning.ts`): confidence 0 to 4 (never shown to the child), how many times practised, when last practised and next due, struggles in a row, the last 3 question variants and the last 3 first-try outcomes.

_`updateMastery(skill, attempt, now)`._ An attempt is **perfect** (right at the first try, no hint), **ok** (right, with a hint or one wrong try) or **struggled** (not finished, two or more wrong tries, or any wrong try when only 2 answers were on offer, because that could have been a lucky guess). Perfect raises confidence by 1 (from confidence 2 upwards it takes **two perfect answers in a row**, so luck cannot make an item look secure); struggled lowers it by 1 and brings the item back in 10 minutes; ok keeps it. The next review is the interval for the new confidence.

_`planSession(state, catalogue, options, rng)`._ In order:

1. Keep only items suited to the child's age (at most one question per item per session).
2. Items **due** now are ranked: just struggled first, then the least confident, then the longest overdue.
3. **New items** come at a pace set by recent first-try success (the last 10 outcomes): 2 new when it is 80% or more, 1 when it is 50% or more, 0 when lower. When nothing at all is due one is still added so a child is never stuck. A very first session (nothing known) has 3 gentle new items.
4. An **easy win** opens the session and another closes it, so it always ends on a success with only 2 answers. They are taken from secure items (rotating, the one practised longest ago first, so it is not always the same few), else fairly known ones, else a gentle new one **only if the pace allows**, never as a new item for a child who is finding things hard.
5. The middle is shuffled. Variety: never the same item in two questions in a row; no more than 2 of one activity type in a row; wrong answers come from the same category at a similar difficulty and a set not asked recently is preferred.
6. **Answers offered:** 2 for new or shaky items (confidence 0 to 1), 3 at confidence 2, 4 from confidence 3; back to 2 after two struggles in a row; extra hints after any struggle.
7. A session is topped up with the items nearest to being due only up to a minimum of 4 questions, so a child who knows things is not drilled for the sake of length. Length is at most 8 normally, and never more than 12.

_`adaptSession`_ (during a session): **two struggles in a row** bring an easy known question next with extra hints; **three struggles in all** end the session early with one easy known question instead of pushing on.

_It never throws:_ empty or partial catalogues and states, unknown keys, odd lengths and nulls give a shorter plan or none.

| Constant                                                                                          | Value               |
| ------------------------------------------------------------------------------------------------- | ------------------- |
| Session length (normal / minimum top-up / hard limit)                                             | 8 / 4 / 12          |
| Hours until due again, by confidence 0, 1, 2, 3, 4                                                | 0, 20, 72, 168, 504 |
| Minutes until a struggled item returns                                                            | 10                  |
| New items when recent success is high (80% or more) / middling (50% or more) / low                | 2 / 1 / 0           |
| First-try outcomes the pace looks at                                                              | last 10             |
| Most of one activity type in a row; recent variants remembered per item                           | 2; 3                |
| Confidence from which two perfect answers in a row are needed; confidence that can be an easy win | 2; 3                |
| Struggles in a row that bring an easy question; struggles in all that end the session             | 2; 3                |

**Simulation results** (`pnpm --filter @littlesteps/learning-engine report`; the same simulations, with thresholds, run in `src/simulation.test.ts`). The four learners are test tools, not claims about children: _quick_ and _slow_ learn at different rates, _forgetful_ loses what it learned between days, _guesser_ knows nothing and taps at random.

Simulated learners over 40 daily sessions, 20 seeds each, on the 24-item test catalogue.

| Learner   | Median day all 24 items seen | Immediate repeats | Plan rule problems | Questions per session (min / mean / max) | Sessions ended early | New items, sessions 1 to 5 |
| --------- | ---------------------------- | ----------------- | ------------------ | ---------------------------------------- | -------------------- | -------------------------- |
| quick     | 14                           | 0                 | 0                  | 3 / 5.6 / 8                              | 3%                   | 3.0, 1.1, 1.1, 1.3, 1.8    |
| slow      | 18                           | 0                 | 0                  | 3 / 6.7 / 8                              | 12%                  | 3.0, 1.1, 0.9, 1.0, 1.2    |
| forgetful | 24                           | 0                 | 0                  | 3 / 6.9 / 8                              | 32%                  | 3.0, 1.1, 0.9, 1.1, 1.2    |
| guesser   | 38                           | 0                 | 0                  | 3 / 6.3 / 8                              | 55%                  | 3.0, 1.1, 0.9, 0.9, 0.8    |

| Learner   | Days until an item returns after a perfect answer | ...after a struggle | Share of sessions an item is in, confidence 0-1 | confidence 2 | confidence 3-4 | Mean confidence at the end | Items secure (3-4) at the end |
| --------- | ------------------------------------------------- | ------------------- | ----------------------------------------------- | ------------ | -------------- | -------------------------- | ----------------------------- |
| quick     | 4.1                                               | 1.0                 | 97%                                             | 26%          | 20%            | 3.67                       | 98%                           |
| slow      | 3.4                                               | 1.1                 | 87%                                             | 23%          | 27%            | 3.16                       | 78%                           |
| forgetful | 3.1                                               | 1.2                 | 84%                                             | 16%          | 69%            | 2.10                       | 19%                           |
| guesser   | 2.5                                               | 1.7                 | 65%                                             | 38%          | 83%            | 1.39                       | 9%                            |

What the results show: nothing repeats back to back and no plan breaks a rule; every learner who learns meets all 24 items (the guesser, held back by the pace rule, meets 22 on average within 40 sessions); items answered well come back after 3 to 4 days and fewer sessions, items struggled with after about a day; confident items fade for the learners who know them (97% of sessions for shaky items against 20% for secure ones for the quick learner); the guesser ends with 9% of items secure against 98% for the quick learner, and gets a gentle early finish in 55% of sessions against 3%; the forgetful learner's items keep returning (19% secure). Limits: these are models, not children; the two-in-a-row confirmation adds only a modest effect on the pure guesser (about 7 points more items at confidence 2 or more without it) because the other rules already hold a guesser down; the constants are tuned on this small catalogue and should be re-checked with the real catalogue (TKT-095) and, once it exists, with real usage data (with consent).

## Break reminder (implemented, TKT-060)

A gentle, parent-set nudge to rest (FR-R5). **Nothing is stored or sent**: it lives entirely in the browser's memory.

- **The clock.** `BreakReminderProvider` (`apps/web/features/break/`) wraps child mode (`app/(child)/layout.tsx`). A `PlayClock` counts play from when child mode opens; time while the page is hidden (another tab, a locked screen) is not counted. Leaving child mode (to the parent area, or closing the tab) discards it, so the next visit starts again. The time is always passed in, so the clock is a pure, tested class.
- **The setting.** `breakReminderMinutes` from the parent's profile (`GET /me`, 5 to 120, set in Settings). `null`, 0 or still loading means off.
- **Only at a stopping point.** The reminder never appears by itself and never in the middle of a game. `useBreakReminder().atBoundary()` is called when an activity is finished (lesson player) and when the child's home or a category is opened. If the minutes have passed, the rest screen shows then.
- **The rest screen.** A full-screen dialog (`role="dialog"`, `aria-modal`) with "Time for a rest", Pip asleep and kind words: no numbers, scores, warnings or red. What is behind is `inert`, so touch, keyboard and screen readers cannot reach it, and Escape or tapping does nothing.
- **Only a grown-up continues.** "I am a grown-up" opens the same parent gate as the Grown-ups door (`ParentGate`: a multiplication question, then press and hold; it now takes `onPassed`, `holdLabel` and `passedMessage`). Passing it resets the clock, so the next reminder is a full period later. Going to the parent area is still possible through the Grown-ups door once the screen is dismissed, but the screen itself cannot be skipped by a child.
- **Not a security boundary** (docs/SECURITY.md section 5): a determined adult-sized user can reload the page, which restarts the clock.

## Parent dashboard (implemented from TKT-066)

The parent's landing page (`/dashboard`, `features/dashboard/`), in the parent theme.

- **Which child.** `useChildren` lists the parent's children; `useSelectedChild` picks one. The choice is remembered **in this browser only** (`localStorage`, key `littlesteps.dashboard.child`, just the id; every read and write is in `try/catch`, so a browser that blocks storage still works), a remembered child that no longer exists is ignored, and the first child is the default. A single child has no selector.
- **What it shows.** `GET /children/:id/dashboard/summary` (TKT-064) as four labelled stat cards (stars, lessons, categories, badges, each `dt`/`dd` with the number written out), a "last played on" line, and a card with a row per category: its title, "2 of 9 lessons", an **Explored** or **Not tried yet** label (words, not colour alone) and a bar (`role="progressbar"` with a name, `aria-valuenow`, `aria-valuemax` and `aria-valuetext`). **There are no charts**, so nothing needs a table alternative: every figure is text first and the bars are a second way to see it.
- **States.** A skeleton shaped like the page while loading (`QueryBoundary` has an optional `loading` slot now), a friendly error with Try again (the shown child stays), "No children yet" with a link to add one, and "{name} has not played yet" with a link to the Children page for a child with no activity (zeros are still shown, never an error).
- **Links** to the child's progress report (`/dashboard/:id/report`, TKT-067) and activity history (`/dashboard/:id/history`, TKT-068), built by `reportHref` and `historyHref` in `lib/routes.ts`.
- **Heading order** is h1 "Dashboard" then h2 sections (a real accessibility finding in the first test run was fixed).

### Progress report (TKT-067)

`/dashboard/:childId/report` (`features/dashboard/ReportPage.tsx`, `reportData.ts`). It uses the existing summary, progress (`GET /children/:id/progress`) and rewards endpoints, so there is no new API. It shows the child's name and age group, the date it was made, at-a-glance figures, categories explored (with words, not colour alone), a captioned table for each category (lesson, status, stars, completed on) and a table of badges earned with their dates. **Printing:** a "Print this report" button calls `window.print()`; with Tailwind `print:` variants the parent frame (header and menu), the back link and the button are hidden, the page uses the full width, and each table is kept together on a page. A missing child gets a friendly message; one failed request gives Try again.

### Activity history and practice ideas (TKT-068)

- **History** (`/dashboard/:childId/history`, `features/dashboard/HistoryPage.tsx`): `GET .../dashboard/history` with `page` and a fixed page size of 10, kept while the next page loads (`keepPreviousData`). From the `md` width up it is a captioned table (date, activity, lesson and category, type in words, stars, help used); below that it is a list of cards with the same facts, so a phone never needs sideways scrolling. Previous and Next buttons are disabled at the ends, and "Page 2 of 2" is a polite live region. A child with no finished activities gets an empty state; a missing child gets the not-found message; a failed request gives Try again.
- **Practice ideas** (`PracticePanel.tsx`, on the dashboard below the category bars): "Ideas for more practice", one line per idea ("Play again: Letters G to I") with its plain reason and the fixed note that the ideas are not an assessment. **The whole panel renders nothing** while loading, on an error, and when there are no ideas, because it is a bonus and must never block or alarm the page.

## Legal pages (implemented from TKT-069)

`/privacy` and `/terms` (`app/(marketing)/`, `features/legal/`) are public, server-rendered pages in the marketing frame, with a footer link on every public page. Each page is a component (`PrivacyNotice`, `TermsOfUse`) built from `LegalDocument` and `LegalSection` (one h1, the version and its date, h2 sections) and wrapped by the route in `<main id="main-content">`. The version shown is `POLICY_VERSIONS` from `@littlesteps/shared`, also used by the API. The contact address and hosting location come from `lib/legal.ts` (`NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_HOSTING_LOCATION`, documented in `apps/web/.env.example`), with obviously placeholder fallbacks. See SECURITY.md section 10 for the launch blockers.

## Security headers and Content Security Policy (implemented from TKT-071)

`proxy.ts` runs for every page (not the API, Next's files or anything with a file extension, and not link prefetches). It still sends visitors without a session cookie to the login page, and for everything else it makes a fresh nonce, builds the policy with `buildCsp` (`lib/csp.ts`) and sets it on the request, so Next.js marks its own scripts and style tags, and on the response. The root layout is `force-dynamic` so no page is built ahead of time without a nonce. The other headers are static and come from `config/security-headers.ts` through `next.config.ts` (the reset-password rule is listed last so its `no-referrer` wins). Production is strict; development adds only `unsafe-eval`, `unsafe-inline` styles and web sockets. The child-code lint rule is in `eslint.config.mjs`. Details and limits: SECURITY.md section 4 and ADR-047.

## Data export (implemented from TKT-070)

`apps/api/src/privacy/` (`PrivacyModule`, `PrivacyController`, `ExportService`) serves `POST /me/export` and `POST /children/:childId/export` after a password check (`AccountService.confirmPassword`, shared with the other sensitive actions). `ExportService` reads from explicit `select` lists that start from the signed-in parent's id. On the web, `features/privacy/DownloadDataDialog.tsx` asks for the password, posts it in the body and saves the JSON answer on the parent's device with `lib/save-file.ts` (a local `blob:` link; nothing is uploaded anywhere), from the Settings page ("Your data") and from each child's card on the Children page. Erasure stays with `DELETE /me` and `DELETE /children/:childId` (database cascade).

## End-to-end tests (implemented from TKT-073)

The `e2e` workspace (`e2e/`, see its README) runs Playwright against a **real API, web app and database**. `global-setup.ts` checks that ports 4810 (API) and 4910 (web) are free (it never stops anything it did not start), creates a fresh database `littlesteps_e2e` on the development PostgreSQL server (the name must end in `_e2e`; it is distinct from the development and integration-test databases), applies the migrations and seeds the content, builds and starts the API, builds the web app for that API (a **production build**, so the strict CSP is on) and starts it, then waits until both answer. The returned teardown stops only those processes. Fixtures (`parent`, `child`, `newParent`) register accounts through the API with unique fake addresses and clean up; `fixtures/mailpit.ts` reads emails through Mailpit's HTTP API by recipient. Four projects: Chromium and WebKit on the desktop, and a phone-sized Chromium (Pixel 7) and WebKit (iPhone 14). On failure Playwright keeps a trace, a screenshot and the HTML report. The suite is **not** part of `pnpm test` (the script is `e2e`, not `test`); CI has a separate `e2e` job with a PostgreSQL and a Mailpit service.

**The journey test (TKT-074).** `e2e/tests/journey.spec.ts` drives the whole path through the real screens: register, log out, log in, add a child, open the dashboard, play the seeded first alphabet lesson (flashcard, picture quiz and matching, with the matching game **dragged with a mouse on a desktop and tapped on a phone**), see three stars, step through every badge earned (the first-lesson badge among them), check the progress and the badge through the API as well as the screen, and read the progress report. For quick iteration `E2E_KEEP_SERVERS=1` leaves the two servers running and `E2E_REUSE_SERVERS=1` reuses them; `stop-servers` stops exactly the process ids that were recorded.

**Edge cases and games (TKT-075).** Specs are organised by feature (`auth`, `children`, `child-area`, `games`; see `e2e/README.md`). `fixtures/games.ts` plays any seeded activity of all eight types from the data the API gives the game itself, by tap, keyboard or mouse drag, so the game tests follow the content instead of hard-coding it. The console check visits twelve core pages, waits for each to go quiet, and fails on any console error or warning, which covers Content Security Policy violations and bad headers.

**Authorisation matrix (TKT-076).** `apps/api/test/integration/authorisation-matrix.int-spec.ts` reads every route from the OpenAPI document (and checks that list against the controllers) and needs a written case for each: a child route, an account route, shared content or a public route. A new route without a case fails the suite. **When you add a route, add its case there.**
