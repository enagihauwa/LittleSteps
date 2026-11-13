# CLAUDE.md — Project instructions for Claude

Read [AGENTS.md](AGENTS.md) first; it applies in full. This file adds Claude-specific guidance.

## Project

LittleSteps: toddler learning web app (pnpm monorepo: `apps/web` Next.js, `apps/api` NestJS, `packages/shared`, root `prisma/`). Plan: [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Tickets: [tickets/BACKLOG.md](tickets/BACKLOG.md).

## Current phase

Planning delivered; **do not write application code until the user approves the plan.** After approval, work tickets in backlog order starting with TKT-001.

## Working rules

- Environment: Windows 11, PowerShell/Git Bash, Node 24, pnpm 10, Docker, local PostgreSQL 18 and other projects' containers also run here (LittleSteps Docker uses host ports 5442 Postgres, 1125 SMTP, 8125 Mailpit UI; never touch other projects' containers). Use forward-slash paths in scripts; keep scripts cross-platform.
- Before editing, read existing files; never overwrite work you haven't understood.
- Verify, don't assume: run tests/lint/typecheck and quote real results. Check current stable versions of Next, Nest, Prisma before pinning (ADR-012); read their docs for breaking changes.
- Keep scope tight to the ticket; if you spot extra work, add it to the backlog instead of doing it.
- Ask the user before: pushing to a remote, creating paid resources, adding analytics/third-party services, changing agreed stack, destructive DB/repo actions, anything affecting child privacy.
- **Never kill a process by looking up what listens on a port** — other projects' servers run on this machine (a past mistake). Before starting a server check the port is free and abort if not; keep the PID you launched and stop only that PID.
- Never put real personal data, real secrets, or the user's email in code, tests, fixtures, logs or commits. Dev seed uses clearly fake data (`demo@littlesteps.local`).
- UI work: follow [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md); child and parent areas look different; verify in a browser (run the app) where the change is visual, and say if you couldn't.
- Honest reporting: if a test fails, a step is skipped, or something can't be verified (e.g. real iOS device audio), say so plainly.
- Commit trailer: follow the attribution configured for the session.

## Definition of done reminder

Acceptance criteria met and verified · tests pass · docs/CHANGELOG/TASKS/ticket files updated · committed on the ticket branch.
