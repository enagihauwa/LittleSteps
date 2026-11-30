# EPIC 14 — Deployment (Milestone 9)

Standard DoD: see [../README.md](../README.md). **Hosting providers, region and any paid service require user approval before provisioning** (brief §16, PRD Q3/Q4). Nothing is deployed or paid for without explicit go-ahead.

---

**TICKET ID:** TKT-082
**TICKET TITLE:** Hosting decision and production configuration
**EPIC:** 14 · **PRIORITY:** P0 · **STATUS:** IN PROGRESS · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-005 (decision input needed from user)

**DESCRIPTION / OBJECTIVE:** Choose providers and define config.
**SCOPE:** Options memo (web, API, Postgres, email; cost, region/latency for Nigeria, data-residency implications), user approval, production env var inventory in `docs/DEPLOYMENT.md`, secret generation procedure, domain/TLS plan, cookie domain and rewrite target decisions.
**IMPLEMENTATION NOTES:** Record as ADR.
**ACCEPTANCE CRITERIA:** Approved providers and env inventory documented; no secrets in repo.
**TESTING REQUIREMENTS:** Review checklist.
**DEFINITION OF DONE:** Standard DoD + ADR added.

---

**TICKET ID:** TKT-083
**TICKET TITLE:** Containerise the API and define migration strategy
**EPIC:** 14 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-081

**DESCRIPTION / OBJECTIVE:** Reproducible production artefact.
**SCOPE:** Multi-stage `Dockerfile` for API (non-root user, minimal image, Prisma client generation, `prisma migrate deploy` as a release step not at app boot), `.dockerignore`, local run test with Compose against production-like env, seed policy (content seed idempotent in prod; demo parent never).
**IMPLEMENTATION NOTES:** Argon2 native binaries verified in the image.
**ACCEPTANCE CRITERIA:** Image builds; container starts, passes `/health/ready`, runs migrations from a clean DB; runs as non-root.
**TESTING REQUIREMENTS:** Build and run smoke script.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-084
**TICKET TITLE:** Production database provisioning and backups
**EPIC:** 14 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-082

**DESCRIPTION / OBJECTIVE:** Managed Postgres with backups.
**SCOPE:** Provision DB (after approval), TLS-enforced connection, least-privilege app role, migrations applied, automated backups with retention documented, restore test procedure executed once.
**IMPLEMENTATION NOTES:** Backup retention noted in privacy notice.
**ACCEPTANCE CRITERIA:** Migrations applied; restore tested and documented; app role cannot alter schema.
**TESTING REQUIREMENTS:** Restore drill evidence.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-085
**TICKET TITLE:** Deploy the API
**EPIC:** 14 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-083, TKT-084

**DESCRIPTION / OBJECTIVE:** API live behind HTTPS.
**SCOPE:** Deploy container, set env vars from secret store, run migrations and content seed, configure CORS/allowed origins, restrict Swagger per decision, CI/CD deploy workflow (manual approval).
**IMPLEMENTATION NOTES:** Zero secrets in workflow logs.
**ACCEPTANCE CRITERIA:** `/health/ready` OK in production; migrations applied; Swagger per policy; deploy reproducible by workflow.
**TESTING REQUIREMENTS:** Post-deploy smoke script.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-086
**TICKET TITLE:** Deploy the web app
**EPIC:** 14 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-085

**DESCRIPTION / OBJECTIVE:** Frontend live and talking to the API same-origin.
**SCOPE:** Deploy Next.js, configure API rewrite target and cookie domain, strict CSP in production, custom domain and TLS, production email provider wired (if approved) for password reset, verify dev gallery route absent.
**ACCEPTANCE CRITERIA:** Registration through lesson play works on the production URL; security headers present; reset email delivered.
**IMPLEMENTATION NOTES:** Check Secure cookies work across the chosen topology.
**TESTING REQUIREMENTS:** Production smoke using the E2E journey in read-safe mode (dedicated test account, cleaned up).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-087
**TICKET TITLE:** Monitoring, logging, error handling and housekeeping
**EPIC:** 14 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-085

**DESCRIPTION / OBJECTIVE:** Know when production breaks, without tracking children.
**SCOPE:** Uptime check on `/health/ready`; error tracking on API and parent area only (scrubbed of PII; free tier or self-hosted — approval needed for paid); log retention; scheduled cleanup job for expired sessions/reset tokens; alert contact documented; no monitoring scripts in child routes.
**ACCEPTANCE CRITERIA:** Induced error appears in tracker without PII; uptime alert fires when API stopped (tested); cleanup job verified.
**IMPLEMENTATION NOTES:** ADR-009 compliance.
**TESTING REQUIREMENTS:** Induced-failure drill documented.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-088
**TICKET TITLE:** Production verification, runbook and MVP sign-off
**EPIC:** 14 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-086, TKT-087, TKT-077, TKT-080

**DESCRIPTION / OBJECTIVE:** Confirm launch readiness.
**SCOPE:** Run all eight critical journeys in production; verify launch-blocker checklist (legal review of notice/terms done, contact email configured, backups verified, secrets rotated, demo data absent); incident runbook in `docs/RUNBOOK.md`; final docs consistency pass; tag `v1.0.0`; CHANGELOG release entry.
**IMPLEMENTATION NOTES:** Items needing user decision are listed explicitly, not assumed.
**ACCEPTANCE CRITERIA:** Checklist fully ticked with evidence; no open P0/P1; docs match implementation.
**TESTING REQUIREMENTS:** Production journey run recorded.
**DEFINITION OF DONE:** Standard DoD + release tag.
