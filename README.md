# LittleSteps

Play-based learning for children aged 2 to 5, run through a parent's account. A child plays short, calm games; the parent sees how it is going. Built as a web app for phones, tablets and computers.

> **Status (December 2026): a working app that runs locally. It is not hosted, and not ready for real families** (see [Limitations](#limitations)).

## What it does

**For a child**

- A home screen with five topics: alphabet, numbers, colours and shapes, animals, everyday objects (24 lessons, 84 activities).
- Eight kinds of activity: flashcards, multiple choice, picture recognition, matching, memory, puzzles, sorting and counting. Each works by tap and keyboard; matching, puzzles and sorting also by drag.
- Kind feedback (no red crosses, scores or timers), stars and 11 badges.
- Spoken words using the device's voice, always written on screen too.
- A calm mode, and no movement for devices set to reduce motion.

**For a parent**

- Register, log in and reset a forgotten password.
- Up to six child profiles: a nickname, an age group and a picture. Nothing else about a child is asked for.
- A dashboard, a printable progress report, activity history and gentle ideas for what to play next.
- A break reminder, and a "grown-ups" question that keeps little fingers out of the parent area.
- Download all your data, or delete a child or the whole account.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24, [pnpm](https://pnpm.io) 10, [Docker](https://www.docker.com) (running) and Git.

```bash
git clone https://github.com/enagihauwa/LittleSteps.git
cd LittleSteps
pnpm install

cp apps/api/.env.example apps/api/.env          # settings; the examples work as they are
cp apps/web/.env.example apps/web/.env.local

pnpm infra:up                                   # PostgreSQL and a test mailbox, in Docker
pnpm --filter @littlesteps/shared build
pnpm db:migrate:deploy                          # create the tables
pnpm db:seed                                    # load the lessons and badges
pnpm dev
```

(In Windows PowerShell, `cp` works the same way.)

Then open **http://localhost:4900** and choose **Create account**. Use made-up details.

| What                    | Where                          |
| ----------------------- | ------------------------------ |
| The app                 | http://localhost:4900          |
| API documentation       | http://localhost:4800/api/docs |
| Emails the app has sent | http://localhost:8125          |

Password-reset emails are caught by the test mailbox; nothing is sent to the internet. Use `localhost`, not `127.0.0.1`. Stop the databases with `pnpm infra:down` (data is kept).

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Framer Motion on the front; NestJS, Prisma and PostgreSQL behind; Playwright, Vitest and Jest for tests.

```
apps/web          the website (child, parent and public screens)
apps/api          the REST API: accounts, content, progress, rewards
packages/shared   rules and types used by both
packages/learning-engine   adaptive practice logic (built and tested, not yet used by the app)
prisma/           database schema, migrations and lesson content
e2e/              tests in real browsers
docs/, tickets/   design, decisions, reviews and the work record
```

## Tests

```bash
pnpm lint && pnpm typecheck
pnpm test                                  # unit and integration tests (needs pnpm infra:up)
pnpm install:browsers                      # once
pnpm --filter @littlesteps/e2e e2e         # real browsers; about 30 minutes
```

At the time of writing: about 2,600 unit and integration tests (shared 124, learning engine 110, API 722, web about 1,650). The browser tests cover Chromium and WebKit, desktop and phone sizes; the last full run on GitHub had 218 passed and 9 skipped, with 2 that passed on a second try. GitHub Actions runs all of this, and a secret scan, on every push to `main`.

## Safety and privacy

- No child accounts, no adverts, no analytics, no third-party scripts, no links out of the children's area.
- Every request for a child's data checks it belongs to the signed-in parent; a test covers every API route.
- Passwords are stored only as Argon2id hashes; sign-in uses `httpOnly` cookies; a strict content security policy.
- The log of requests keeps no names, ids, device details or internet addresses (details of server errors are still to be trimmed).
- Reviews written up, with their open points: [security](docs/SECURITY_REVIEW.md), [privacy](docs/PRIVACY_REVIEW.md), [accessibility](docs/ACCESSIBILITY.md), [performance](docs/PERFORMANCE.md), [data protection assessment](docs/DPIA.md).

## Limitations

Stated plainly, because they matter:

- **Not hosted.** A free setup is proposed in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and has not been tried.
- **One serious security point is open:** behind the web server all visitors share one rate limit, so it must be fixed before going live.
- **No legal review** of the privacy notice or terms, and no independent security review.
- **No real phones or tablets** were used, and **no screen reader** was tried. Sound, speech and touch drag need checking on real devices.
- **Speed on slow phones:** child screens show their content in about 1 s in the simulated test and about 3 s when really slowed (target 2.5 s); taps can take longer than the 100 ms target.
- **Adaptive difficulty is not built.** The logic exists in `packages/learning-engine`, but the app does not use it.
- Pictures are emoji for now, and there are no animal sound recordings (animal sounds are spoken as words).

## Documentation

[Product requirements](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE_DESIGN.md) · [API](docs/API_DOCUMENTATION.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Security](docs/SECURITY.md) · [Decisions](docs/DECISIONS.md) · [Content guide](docs/CONTENT_GUIDE.md) · [Asset licences](docs/ASSET_LICENSES.md)

Progress: [TASKS.md](TASKS.md), [CHANGELOG.md](CHANGELOG.md) and [tickets/](tickets/README.md). For contributors and AI tools: [AGENTS.md](AGENTS.md).

## Notes for developers

- The API checks its settings at start-up and lists every problem; in production it refuses placeholder secrets, development database passwords, insecure cookies and plain `http`.
- API tests use their own databases whose names must end in `_test`; browser tests use `littlesteps_e2e` and their own ports (4810, 4910). Neither touches your development data. More in [e2e/README.md](e2e/README.md).
- Database commands (run from the repository root): `pnpm db:migrate`, `db:status`, `db:generate`, and `db:reset` (**deletes your local data**).
- `pnpm infra:reset` also deletes the local database.

## Licence

All rights reserved to the project owner. Third-party fonts and other assets are listed in [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md).
