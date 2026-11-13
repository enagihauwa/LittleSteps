# LittleSteps

Interactive, play-based learning web app for toddlers (ages 2–5), with a parent-managed account and a separate parent dashboard. Working name.

> **Status: planning complete, implementation not started.** Everything below describing commands or services is the _target_ setup and becomes accurate as tickets land (see `TASKS.md`).

## Documentation

| Doc                                                        | Purpose                                              |
| ---------------------------------------------------------- | ---------------------------------------------------- |
| [docs/PRD.md](docs/PRD.md)                                 | Product requirements (FR/NFR, scope, open questions) |
| [docs/USER_STORIES.md](docs/USER_STORIES.md)               | User stories and acceptance criteria                 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)               | System architecture                                  |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)         | Schema and Prisma proposal                           |
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)     | Planned API contract                                 |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)             | Design standards                                     |
| [docs/SECURITY.md](docs/SECURITY.md)                       | Security, privacy, child safety                      |
| [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Milestones and order                                 |
| [docs/DECISIONS.md](docs/DECISIONS.md)                     | Decision log (ADRs)                                  |
| [tickets/](tickets/README.md)                              | Ticket system and 88-ticket backlog                  |
| [TASKS.md](TASKS.md) · [CHANGELOG.md](CHANGELOG.md)        | Progress and changes                                 |
| [AGENTS.md](AGENTS.md) · [CLAUDE.md](CLAUDE.md)            | Instructions for contributors and AI agents          |

## Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS · Framer Motion · NestJS · PostgreSQL · Prisma · pnpm workspaces · Jest · Vitest + React Testing Library · Playwright · Swagger/OpenAPI.

## Target repository layout

```
apps/web  apps/api  packages/shared  prisma/  e2e/  docs/  tickets/
```

## Prerequisites (target)

Node.js 24 (or the version in `.nvmrc`), pnpm 10, Docker (PostgreSQL + Mailpit), Git.

## Getting started (available after TKT-002/004/007/010/013)

```bash
pnpm install
cp .env.example .env           # fill local values; never commit .env
docker compose up -d           # Postgres + Mailpit
pnpm db:migrate && pnpm db:seed
pnpm dev                       # web on :3000, API on :4000 (docs at /api/docs)
```

Common scripts: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e`.

## Principles

Child safety and privacy first: no ads, no tracking, no child accounts, no external links in the child experience. Business logic lives in the API. Ticket-driven development: no feature without a ticket, no ticket marked DONE without verified acceptance criteria.
