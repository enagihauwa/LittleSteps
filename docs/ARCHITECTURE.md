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

| Library                                | Where       | Why it is needed                                                                                                                                      |
| -------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm workspaces                        | root        | Fast, strict dependency resolution, first-class monorepo support, no extra tooling. Turborepo is **not** adopted; `pnpm -r` is enough for 3 packages. |
| `argon2`                               | api         | Argon2id is the current recommended password hash; avoids rolling our own.                                                                            |
| `@nestjs/jwt`                          | api         | Sign/verify access tokens without Passport overhead.                                                                                                  |
| `@nestjs/throttler`                    | api         | Rate limiting on sensitive endpoints (required by brief).                                                                                             |
| `helmet`                               | api         | Secure HTTP headers.                                                                                                                                  |
| `class-validator`, `class-transformer` | api         | NestJS-standard DTO validation (brief: validate all input).                                                                                           |
| `nestjs-pino`                          | api         | Structured JSON logging with request IDs and redaction.                                                                                               |
| `@nestjs/swagger`                      | api         | OpenAPI (required).                                                                                                                                   |
| `nodemailer`                           | api         | Email abstraction for password reset (SMTP → Mailpit in dev, provider in prod).                                                                       |
| `zod`                                  | web, shared | Form/schema validation in the browser and shared constants/types; no duplicate rule definitions on the client.                                        |
| `react-hook-form`                      | web         | Accessible, performant forms for parent screens.                                                                                                      |
| `@tanstack/react-query`                | web         | Caching, retry and loading/error state for API calls; reduces bespoke fetch code.                                                                     |
| `@dnd-kit/core`                        | web         | Accessible drag-and-drop with pointer, touch and keyboard sensors. Hand-rolled DnD would fail accessibility requirements.                             |
| `@axe-core/playwright`                 | e2e         | Automated accessibility checks.                                                                                                                       |
| `husky`, `lint-staged`                 | root        | Pre-commit lint/format.                                                                                                                               |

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
