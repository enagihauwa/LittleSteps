# Backlog — ordered index (100 tickets)

Full ticket text: `tickets/EPICS/`. Order = recommended implementation order (dependencies first). Status here mirrors the epic files; only TKT-001 is READY until the plan is approved.
Effort: S/M/L · Priority: P0–P3.

| Order | ID      | Title                                                                        | Epic | Pri | Effort | Depends on              | Status  |
| ----- | ------- | ---------------------------------------------------------------------------- | ---- | --- | ------ | ----------------------- | ------- |
| 1     | TKT-001 | Initialise Git repository and project conventions                            | 01   | P0  | S      | approval                | DONE    |
| 2     | TKT-002 | Configure pnpm workspace and TypeScript base                                 | 01   | P0  | S      | 001                     | DONE    |
| 3     | TKT-003 | ESLint, Prettier, EditorConfig, pre-commit hooks                             | 01   | P1  | M      | 002                     | BACKLOG |
| 4     | TKT-004 | Local dev environment (Docker Compose, env files)                            | 01   | P0  | M      | 002                     | DONE    |
| 5     | TKT-006 | Create `packages/shared`                                                     | 01   | P1  | S      | 002                     | DONE    |
| 6     | TKT-005 | GitHub Actions CI pipeline                                                   | 01   | P1  | M      | 003                     | DONE    |
| 7     | TKT-007 | Scaffold NestJS app with validated config                                    | 02   | P0  | M      | 002, 004                | DONE    |
| 8     | TKT-008 | API common infrastructure                                                    | 02   | P0  | L      | 007                     | DONE    |
| 9     | TKT-009 | Swagger/OpenAPI setup                                                        | 02   | P1  | S      | 008                     | DONE    |
| 10    | TKT-010 | Prisma setup + identity schema migration                                     | 02   | P0  | M      | 007, 004                | DONE    |
| 11    | TKT-011 | Content and progress schema migration                                        | 02   | P0  | M      | 010                     | DONE    |
| 12    | TKT-012 | Backend test harness                                                         | 02   | P0  | M      | 010                     | DONE    |
| 13    | TKT-013 | Scaffold Next.js + Tailwind + Vitest                                         | 03   | P0  | M      | 002, 003, 006           | DONE    |
| 14    | TKT-014 | Design tokens, themes, typography                                            | 03   | P0  | M      | 013                     | DONE    |
| 15    | TKT-018 | Motion and accessibility utilities                                           | 03   | P1  | S      | 013                     | DONE    |
| 16    | TKT-015 | Child UI primitives                                                          | 03   | P0  | L      | 014, 018                | DONE    |
| 17    | TKT-016 | Parent UI primitives                                                         | 03   | P0  | L      | 014                     | DONE    |
| 18    | TKT-017 | Layout shells and navigation                                                 | 03   | P1  | M      | 015, 016                | DONE    |
| 19    | TKT-019 | Audio service and AudioButton                                                | 03   | P0  | L      | 015                     | DONE    |
| 20    | TKT-020 | Typed API client + TanStack Query                                            | 03   | P0  | M      | 013, 006                | DONE    |
| 21    | TKT-021 | Dev component gallery + a11y checks                                          | 03   | P2  | M      | 015, 016, 019           | DONE    |
| 22    | TKT-022 | Parent registration endpoint                                                 | 04   | P0  | M      | 008, 010, 012           | DONE    |
| 23    | TKT-023 | Login, logout, refresh sessions                                              | 04   | P0  | L      | 022                     | DONE    |
| 24    | TKT-024 | AuthGuard, CurrentParent, throttling                                         | 04   | P0  | M      | 023                     | DONE    |
| 25    | TKT-027 | Consent records and policy versioning                                        | 04   | P1  | S      | 022                     | DONE    |
| 26    | TKT-025 | Parent profile endpoints                                                     | 04   | P1  | M      | 024                     | DONE    |
| 27    | TKT-026 | Password reset API + mail abstraction                                        | 04   | P1  | M      | 024, 004                | DONE    |
| 28    | TKT-028 | Registration page with consent                                               | 04   | P0  | M      | 016, 017, 020, 027      | DONE    |
| 29    | TKT-029 | Login, logout, route protection                                              | 04   | P0  | M      | 028                     | DONE    |
| 30    | TKT-030 | Password reset pages                                                         | 04   | P2  | S      | 026, 029                | DONE    |
| 31    | TKT-031 | Parent settings page                                                         | 04   | P1  | M      | 025, 029                | DONE    |
| 32    | TKT-032 | Child profile API                                                            | 05   | P0  | M      | 024, 011                | DONE    |
| 33    | TKT-033 | Child profile management UI                                                  | 05   | P0  | M      | 032, 016, 029           | DONE    |
| 34    | TKT-034 | Child mode entry + parent gate                                               | 05   | P0  | M      | 033, 017, 018           | DONE    |
| 35    | TKT-089 | Child motion and colour direction                                            | 15   | P1  | M      | 014, 015, 018           | DONE    |
| 36    | TKT-035 | Content read API (categories, lessons)                                       | 06   | P0  | M      | 032, 011                | DONE    |
| 37    | TKT-036 | Activity content API + authoring conventions                                 | 06   | P0  | L      | 035                     | DONE    |
| 38    | TKT-037 | Seed content — Alphabet                                                      | 06   | P0  | L      | 036                     | DONE    |
| 39    | TKT-038 | Seed content — Numbers                                                       | 06   | P1  | M      | 036                     | DONE    |
| 40    | TKT-039 | Seed content — Colours and shapes                                            | 06   | P1  | M      | 036                     | BACKLOG |
| 41    | TKT-040 | Seed content — Animals and sounds                                            | 06   | P1  | M      | 036, 019                | BACKLOG |
| 42    | TKT-041 | Seed content — Everyday objects                                              | 06   | P1  | M      | 036                     | BACKLOG |
| 43    | TKT-090 | Lottie animation support                                                     | 15   | P1  | M      | 015, 018, 089           | BACKLOG |
| 44    | TKT-091 | Three.js scene foundation (lazy, with fallbacks)                             | 15   | P1  | L      | 018, 089                | BACKLOG |
| 45    | TKT-092 | Delight kit: animated feedback, backgrounds and mascot reactions             | 15   | P1  | L      | 015, 019, 090, 091      | BACKLOG |
| 46    | TKT-042 | Child dashboard (home) UI                                                    | 06   | P0  | L      | 035, 034, 015, 019, 092 | BACKLOG |
| 47    | TKT-043 | Lesson player shell                                                          | 06   | P0  | L      | 036, 042                | BACKLOG |
| 48    | TKT-093 | Learning engine core (rule-based, adaptive, deterministic)                   | 15   | P1  | L      | 006, 011                | BACKLOG |
| 49    | TKT-044 | Flashcard activity renderer                                                  | 07   | P0  | M      | 043, 019                | BACKLOG |
| 50    | TKT-045 | Alphabet learning experience                                                 | 07   | P0  | M      | 044, 037                | BACKLOG |
| 51    | TKT-046 | Numbers and counting experience                                              | 07   | P1  | M      | 044, 038                | BACKLOG |
| 52    | TKT-047 | Colours and shapes experience                                                | 07   | P1  | M      | 044, 039                | BACKLOG |
| 53    | TKT-048 | Animals and sounds experience                                                | 07   | P1  | M      | 044, 040                | BACKLOG |
| 54    | TKT-049 | Everyday objects experience                                                  | 07   | P1  | S      | 044, 041                | BACKLOG |
| 55    | TKT-050 | Gentle feedback system                                                       | 08   | P0  | M      | 043, 018                | BACKLOG |
| 56    | TKT-051 | Multiple-choice / picture recognition                                        | 08   | P0  | M      | 050                     | BACKLOG |
| 57    | TKT-052 | Drag-and-drop matching (accessible)                                          | 08   | P0  | L      | 050                     | BACKLOG |
| 58    | TKT-053 | Memory game                                                                  | 08   | P1  | M      | 050                     | BACKLOG |
| 59    | TKT-055 | Object sorting                                                               | 08   | P1  | M      | 052                     | BACKLOG |
| 60    | TKT-054 | Simple puzzles                                                               | 08   | P2  | L      | 052                     | BACKLOG |
| 61    | TKT-056 | Seed activity wiring and renderer integration pass                           | 08   | P1  | M      | 045–055                 | BACKLOG |
| 62    | TKT-057 | Attempt API with server-side scoring                                         | 09   | P0  | L      | 036, 032                | BACKLOG |
| 63    | TKT-058 | Lesson progress aggregation + progress API                                   | 09   | P0  | M      | 057                     | BACKLOG |
| 64    | TKT-059 | Connect lesson player to attempts/progress                                   | 09   | P0  | M      | 058, 043, 051           | BACKLOG |
| 65    | TKT-094 | Mastery storage and attempt integration                                      | 15   | P1  | M      | 057, 058, 093           | BACKLOG |
| 66    | TKT-095 | Adaptive session plan API                                                    | 15   | P1  | M      | 032, 036, 094           | BACKLOG |
| 67    | TKT-096 | Question variation: templates and item pools                                 | 15   | P1  | M      | 037, 051, 093           | BACKLOG |
| 68    | TKT-097 | Adaptive play session UI                                                     | 15   | P1  | L      | 042, 059, 092, 095      | BACKLOG |
| 69    | TKT-061 | Reward catalogue and award engine                                            | 10   | P0  | L      | 058                     | BACKLOG |
| 70    | TKT-062 | Rewards API                                                                  | 10   | P0  | S      | 061                     | BACKLOG |
| 71    | TKT-063 | Celebration animations and rewards shelf                                     | 10   | P1  | L      | 062, 059, 015, 092      | BACKLOG |
| 72    | TKT-060 | Break reminder                                                               | 09   | P2  | M      | 043, 025, 031           | BACKLOG |
| 73    | TKT-064 | Dashboard summary API                                                        | 11   | P0  | M      | 058, 062                | BACKLOG |
| 74    | TKT-065 | History and practice suggestions API                                         | 11   | P1  | M      | 064                     | BACKLOG |
| 75    | TKT-066 | Parent dashboard overview page                                               | 11   | P0  | M      | 064, 016, 033           | BACKLOG |
| 76    | TKT-067 | Progress report page                                                         | 11   | P1  | M      | 066                     | BACKLOG |
| 77    | TKT-068 | History and practice panel UI                                                | 11   | P1  | M      | 065, 066                | BACKLOG |
| 78    | TKT-098 | Parent controls and explanation for adaptive learning                        | 15   | P1  | M      | 066, 094                | BACKLOG |
| 79    | TKT-069 | Privacy notice and terms pages                                               | 12   | P1  | M      | 017, 027                | BACKLOG |
| 80    | TKT-071 | CSP, security headers, external-link guard                                   | 12   | P0  | M      | 017, 013                | BACKLOG |
| 81    | TKT-070 | Data export and deletion verification                                        | 12   | P1  | M      | 058, 062, 031           | BACKLOG |
| 82    | TKT-072 | DPIA and NDPA checklist                                                      | 12   | P1  | M      | 069                     | BACKLOG |
| 83    | TKT-073 | Playwright setup and E2E environment                                         | 13   | P0  | M      | 029, 012                | BACKLOG |
| 84    | TKT-074 | E2E — complete parent and child journey                                      | 13   | P0  | L      | 073, 059, 063, 067      | BACKLOG |
| 85    | TKT-075 | E2E — edge cases, errors, games                                              | 13   | P1  | L      | 074, 056, 071           | BACKLOG |
| 86    | TKT-076 | Authorisation and isolation suite                                            | 13   | P0  | M      | 065, 070                | BACKLOG |
| 87    | TKT-077 | Accessibility audit and fixes                                                | 13   | P1  | L      | 075                     | BACKLOG |
| 88    | TKT-078 | Responsive layout checks                                                     | 13   | P2  | M      | 075                     | BACKLOG |
| 89    | TKT-079 | Performance checks                                                           | 13   | P2  | M      | 075                     | BACKLOG |
| 90    | TKT-099 | Motion, 3D and animation QA (performance, low-end devices, photosensitivity) | 15   | P1  | M      | 079, 092, 097           | BACKLOG |
| 91    | TKT-080 | Security review                                                              | 13   | P0  | L      | 076, 071                | BACKLOG |
| 92    | TKT-081 | Privacy review                                                               | 13   | P0  | M      | 070, 072                | BACKLOG |
| 93    | TKT-082 | Hosting decision and production config                                       | 14   | P0  | M      | 005 + **user decision** | BACKLOG |
| 94    | TKT-100 | Trusted client-address forwarding (web proxy to API)                         | 04   | P0  | M      | 024, 082                | BACKLOG |
| 95    | TKT-083 | Containerise API, migration strategy                                         | 14   | P0  | M      | 081                     | BACKLOG |
| 96    | TKT-084 | Production database and backups                                              | 14   | P0  | M      | 082                     | BACKLOG |
| 97    | TKT-085 | Deploy the API                                                               | 14   | P0  | M      | 083, 084                | BACKLOG |
| 98    | TKT-086 | Deploy the web app                                                           | 14   | P0  | M      | 085                     | BACKLOG |
| 99    | TKT-087 | Monitoring, error handling, housekeeping                                     | 14   | P1  | M      | 085                     | BACKLOG |
| 100   | TKT-088 | Production verification, runbook, MVP sign-off                               | 14   | P0  | M      | 086, 087, 077, 080      | BACKLOG |

Notes: **EPIC 15 (TKT-089 to TKT-099, added 2026-11-16)** adds motion, Lottie, Three.js and the adaptive learning engine; its tickets are placed where they are needed (after TKT-034, TKT-041, TKT-043, TKT-059, TKT-068 and TKT-079) and are PROPOSED until the owner confirms; TKT-094 has an approval gate (new child learning data). Parallelisable work (e.g. 037–041 with renderers, 069–072 with feature work, 082 decision gathering) is described in DEVELOPMENT_ROADMAP.md.
