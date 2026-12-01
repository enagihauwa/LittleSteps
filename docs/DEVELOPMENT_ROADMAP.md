# LittleSteps — Development Roadmap

Effort scale: **S** ≤ 2 h · **M** ~half day · **L** ~1 day (one focused engineering session each). Totals are planning estimates, not commitments.

| Milestone                                                              | Epics  | Tickets     | Goal / exit criteria                                                                                                                                                            |
| ---------------------------------------------------------------------- | ------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M1 Product Foundation**                                              | 01, 02 | TKT-001–012 | Monorepo, tooling, local env, API skeleton with Swagger, DB schema + migrations, test harness all working; `pnpm test` green                                                    |
| **M2 Design System & UI Foundation**                                   | 03     | TKT-013–021 | Web app scaffolded, tokens, child/parent components, layouts, audio service, API client, component gallery with a11y checks                                                     |
| **M3 Auth & Child Profiles**                                           | 04, 05 | TKT-022–034 | A parent can register, log in/out, reset password, manage child profiles, and enter child mode                                                                                  |
| **M4 Learning Platform**                                               | 06, 07 | TKT-035–049 | Content API + seeded content for all 5 categories, child dashboard, lesson player, flashcard-style learning for each category                                                   |
| **M5 Interactive Experiences**                                         | 08     | TKT-050–056 | Feedback system, multiple-choice, matching, memory, puzzles, sorting, content wiring; audio and animations integrated                                                           |
| **M6 Progress & Rewards**                                              | 09, 10 | TKT-057–063 | Attempts recorded server-side, lesson progress, stars, badges, celebrations, break reminder                                                                                     |
| **M7 Parent Dashboard**                                                | 11     | TKT-064–068 | Summary, report, history, practice suggestions                                                                                                                                  |
| **M8 Testing & Security**                                              | 12, 13 | TKT-069–081 | Privacy pages/export, CSP, E2E journeys, isolation suite, a11y, responsive, perf, security + privacy reviews                                                                    |
| **M9 Deployment**                                                      | 14     | TKT-082–088 | Production environment live and verified; MVP sign-off                                                                                                                          |
| **EPIC 15 Delight and Adaptive Learning** (added 2026-11-16, proposed) | 15     | TKT-089–099 | Richer colour and motion (Lottie, Framer Motion, Three.js) and the adaptive learning engine; scheduled inside M4 to M8 where each ticket is needed, not as a separate milestone |

Total: 106 tickets (11 S, 71 M, 24 L — about 100 focused sessions, roughly 450 engineering hours). Priorities: 52 P0, 44 P1, 10 P2 (P0 is high because most work is foundational or on the critical path to the MVP journeys).

## Implementation order (critical path)

```
001 → 002 → 003/004/006 → 007 → 008 → 009/010 → 011 → 012
002 → 013 → 014 → 015/016/017/018 → 019/020 → 021
010+012 → 022 → 023 → 024 → 025/026/027
020+017+024 → 028 → 029 → 030/031
024+011 → 032 → 033 → 034
011 → 035 → 036 → 037…041 → 042 → 043 → 044 → 045…049
043 → 050 → 051…056
036+024 → 057 → 058 → 059 → 060
058 → 061 → 062 → 063
058+062 → 064 → 065 → 066 → 067 → 068
034 → 089; 041 → 090/091 → 092 → 042 (child dashboard uses the delight kit)
043 → 093 (engine core, pure and testable early) ; 059 → 094 (needs owner approval) → 095 → 096 → 097 ; 068 → 098 ; 079 → 099
(from M3 onward) 069–072 can run in parallel with feature work
M8 test tickets 073–081 start once M7 is done, but 076 (isolation) grows with each endpoint ticket
082–088 after M8
```

## Parallelism notes

- API foundation (EPIC 02) and web foundation (EPIC 03) can proceed independently after TKT-002.
- Seed content tickets (037–041) can be done alongside renderers; each renderer ticket needs its seed.
- Isolation tests (TKT-076) are seeded early (TKT-032) and extended with every new child-scoped endpoint.

## Risk-driven ordering

1. Early: Prisma version, Argon2 native install, cookie/rewrite auth flow (prove in M1/M3).
2. Early: audio on iOS Safari (autoplay and Web Speech quirks) — spike in TKT-019.
3. Mid: drag-and-drop accessibility (TKT-052).
4. Late: deployment region/cost decisions (needs user input; raise during M6).

## Approval gates

- **Now:** approve plan, backlog and Proposed ADRs (and answer PRD open questions Q1–Q7).
- **During build:** request approval only for items in brief §16.
