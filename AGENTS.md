# AGENTS.md — Shared instructions for contributors and AI agents

## Source of truth

`tickets/EPICS/` (ticket detail) → `tickets/BACKLOG.md` (order) → `TASKS.md` (progress) → `docs/` (design). Keep them consistent with the code. When code and docs diverge, fix whichever is wrong in the same ticket.

## Workflow (every ticket)

1. Pick the next READY ticket whose dependencies are DONE. 2. Move it to `tickets/IN_PROGRESS.md`, status IN PROGRESS. 3. Read acceptance criteria; inspect existing code before changing it. 4. Implement **only** the ticket's scope. 5. Run relevant tests, lint, typecheck. 6. Fix failures before moving on. 7. Self-review for security, privacy, accessibility, maintainability. 8. Update docs/CHANGELOG. 9. Update ticket status. 10. Commit and record summary in `tickets/COMPLETED.md`. 11. Report: ticket, what was implemented, files changed, tests run + results, commit ref, outstanding issues, next ticket.
   Never mark DONE unless acceptance criteria are verified. Never invent test results. Record blockers in `tickets/BLOCKED.md` immediately.

## Approval required before

Major architecture changes · replacing agreed technologies · significant paid services · scope changes · destructive DB/repo changes · features affecting child privacy or safety · pushing to a remote or force-pushing.

## Git

- `main` stays clean and green. Branch per ticket: `feature/TKT-xxx-slug`.
- Conventional Commits: `feat(auth): implement parent registration`. Keep commits focused.
- Never commit secrets or `.env`. Never rewrite shared history without approval.

## Code standards

- TypeScript strict; no `any` without a justified comment. Small modules, clear names, no dead code.
- Backend: NestJS vertical modules; controllers thin; business logic in services; Prisma only in services; DTOs validated (whitelist); errors via the shared filter. Every child-scoped query filters by the owning parent.
- Frontend: Server Components by default, Client Components for interactivity; data via `services/` + TanStack Query; no business rules in components; shared types from `packages/shared`; reuse design-system components instead of ad-hoc markup.
- No new dependency without a one-line justification in the ticket/PR (prefer none). No analytics, ads or third-party scripts.
- Prisma migrations only (no manual schema edits); seeds are idempotent.

## Child-safety rules (non-negotiable)

Child UI: no external links, no text-heavy screens, no account/email data visible, no failure/punishment language, no timers or streaks, audio always paired with visible text, touch targets ≥ 48 px (default 64 px), reduced-motion respected. Collect only nickname, age group, avatar for children.

## Testing

Unit + integration tests accompany every feature ticket (Jest backend; Vitest + RTL frontend); Playwright for journeys. Tests must be deterministic and independent; test DB name guard must never be bypassed. Report real results only.

## Review checklist

Authorisation on every endpoint · input validation · no secrets/PII in logs · errors don't leak internals · keyboard + screen-reader operable · contrast · reduced motion · docs updated · tests added.
