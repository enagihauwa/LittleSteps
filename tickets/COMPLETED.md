# Completed

## TKT-001 — Initialise Git repository and project conventions (2026-11-13)
- **Implemented:** `git init` on `main`; planning docs committed as the initial commit; `.gitignore` (deps, env/secrets with `.env.example` kept, build output, test artefacts, editor files); `.gitattributes` (LF normalisation, binary types); licence decision ADR-013 (none for now); ADRs 001–012 marked Accepted. Branch/commit conventions already in AGENTS.md.
- **Files:** `.gitignore`, `.gitattributes`, `docs/DECISIONS.md`, `TASKS.md`, ticket status files.
- **Tests:** manual — `git check-ignore` confirmed `.env`, `.env.local`, `node_modules/` ignored and `.env.example` not ignored.
- **Commit:** initial `4796272` on `main`; ticket commit on `feature/TKT-001-project-setup` (see git log).
- **Outstanding:** none. No remote configured (by design).
- **Next:** TKT-002 (pnpm workspace + TypeScript base).
