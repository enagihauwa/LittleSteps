# EPIC 02 — API Foundation and Database (Milestones 1 & 3)

Goal: a running, documented NestJS API on PostgreSQL via Prisma with a reliable test harness. Standard DoD: see [../README.md](../README.md).

---

**TICKET ID:** TKT-007
**TICKET TITLE:** Scaffold NestJS app with typed, validated configuration
**EPIC:** 02 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-002, TKT-004

**DESCRIPTION / OBJECTIVE:** Create `apps/api` with modular structure and fail-fast environment validation.
**SCOPE:** Nest app (strict TS), `ConfigModule` with schema validation (zod or class-validator), `/api/v1` global prefix, empty module folders per architecture, Jest config, scripts (`start:dev`, `build`, `test`, `test:e2e`).
**IMPLEMENTATION NOTES:** Production mode rejects placeholder/weak secrets and missing vars. Port default 4800 (4000 is used by other local projects; 4008–4407 is reserved by Windows here).
**ACCEPTANCE CRITERIA:** API starts with valid env; fails with a clear message with missing/invalid env; `GET /api/v1` returns 404 JSON (no stack traces); Jest sample test passes.
**TESTING REQUIREMENTS:** Unit tests for env validation (valid, missing, weak-in-production).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-008
**TICKET TITLE:** API common infrastructure (validation, errors, logging, security headers, health)
**EPIC:** 02 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-007

**DESCRIPTION / OBJECTIVE:** Cross-cutting behaviour every later endpoint relies on.
**SCOPE:** Global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform); uniform exception filter and error body with request ID; `nestjs-pino` logging with redaction (authorization, cookie, password, token, email); helmet; cookie-parser; strict CORS allow-list; body size limit; `x-powered-by` off; global `ThrottlerModule` defaults; `HealthController` (`/health`, `/health/ready` — DB check wired in TKT-010); graceful shutdown hooks.
**IMPLEMENTATION NOTES:** Files in `src/common/` and `src/config/`. Never leak internal error messages in 5xx.
**ACCEPTANCE CRITERIA:** Invalid DTO returns 400 with field details; unknown properties rejected; 500 returns generic body; logs contain request IDs and no secrets (verified by test); security headers present; `/health` returns 200.
**TESTING REQUIREMENTS:** Unit tests for filter and redaction; supertest integration tests for validation, headers, throttling, health.
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md conventions confirmed.

---

**TICKET ID:** TKT-009
**TICKET TITLE:** Swagger/OpenAPI documentation setup
**EPIC:** 02 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-008

**DESCRIPTION / OBJECTIVE:** Serve interactive API docs and a JSON spec.
**SCOPE:** `@nestjs/swagger` at `/api/docs` (disabled or protected in production — decision recorded), cookie auth scheme documentation, tags per module, export of `openapi.json` via script.
**IMPLEMENTATION NOTES:** Use the Swagger CLI plugin for DTO inference; document the `X-LS-Client` header requirement.
**ACCEPTANCE CRITERIA:** `/api/docs` renders and lists health endpoints; `pnpm --filter api openapi:export` writes a valid spec; production exposure follows documented decision.
**TESTING REQUIREMENTS:** Integration test that `/api/docs-json` is valid JSON with expected paths.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-010
**TICKET TITLE:** Prisma setup and identity schema migration (Parent, Child, sessions, consent)
**EPIC:** 02 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-007, TKT-004

**DESCRIPTION / OBJECTIVE:** Introduce Prisma and the first migration.
**SCOPE:** Verify current stable Prisma and config conventions (ADR-012); `prisma/schema.prisma` at repo root with generator/datasource and models Parent, RefreshSession, PasswordResetToken, ConsentRecord, Child + enums; CHECK constraints via SQL in migration; `PrismaModule`/`PrismaService` with shutdown hooks; readiness check uses DB; scripts `db:migrate`, `db:generate`, `db:reset`.
**IMPLEMENTATION NOTES:** Follow DATABASE_DESIGN.md; update it if the schema diverges. Decide email normalisation vs `citext`.
**ACCEPTANCE CRITERIA:** `prisma migrate dev` creates tables on local Postgres; client generates; `/health/ready` returns 200 with DB and 503 when DB is down; constraints enforced (verified).
**TESTING REQUIREMENTS:** Integration tests for unique (email, parent+nickname), cascade delete (parent → children), CHECK constraints.
**DEFINITION OF DONE:** Standard DoD + DATABASE_DESIGN.md synced.

---

**TICKET ID:** TKT-011
**TICKET TITLE:** Content and progress schema migration
**EPIC:** 02 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-010

**DESCRIPTION / OBJECTIVE:** Add Category, Lesson, Activity, Question, AnswerOption, Progress, ActivityAttempt, Reward, ChildReward.
**SCOPE:** Models, enums, relations, unique constraints, indexes and CHECK constraints per DATABASE_DESIGN.md; second migration.
**IMPLEMENTATION NOTES:** `onDelete` behaviour exactly as documented (Restrict on content from learner data, Cascade from Child).
**ACCEPTANCE CRITERIA:** Migration applies cleanly on empty DB and on top of TKT-010 DB; relationships and delete behaviour verified; ordering constraints work.
**TESTING REQUIREMENTS:** DB relationship tests: cascade from Child, Restrict on Lesson/Activity delete when attempts exist, unique `ChildReward`, stars CHECK.
**DEFINITION OF DONE:** Standard DoD + DATABASE_DESIGN.md synced.

---

**TICKET ID:** TKT-012
**TICKET TITLE:** Backend test harness (test DB, factories, seed utilities)
**EPIC:** 02 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-010

**DESCRIPTION / OBJECTIVE:** Reliable, isolated integration tests for every later ticket.
**SCOPE:** Test DB lifecycle (migrate before suite, truncate between tests or transaction rollback), factories for Parent/Child/Content, helper to create an authenticated supertest agent (completed once TKT-023 exists), in-memory mailer stub, Jest projects `unit` and `integration`, coverage reporting, seed-data loader callable from tests.
**IMPLEMENTATION NOTES:** Uses `littlesteps_test` DB from TKT-004; tests must never touch the dev DB (guard on DB name).
**ACCEPTANCE CRITERIA:** `pnpm --filter api test` runs unit and integration tests; tests are independent and repeatable; running against a non-test DB name aborts.
**TESTING REQUIREMENTS:** Sample integration test using factories; test for the DB-name guard.
**DEFINITION OF DONE:** Standard DoD.
