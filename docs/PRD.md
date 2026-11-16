# LittleSteps — Product Requirements Document (PRD)

Status: **DRAFT v0.1 — awaiting approval** · Last updated: 2026-11-11

## 1. Summary

LittleSteps is a play-based web learning application for toddlers aged 2–5. Parents create an account and child profiles; children explore short, audio-supported, touch-friendly lessons and games (alphabet, numbers, colours and shapes, animals, everyday objects); the system records progress and awards gentle rewards; parents review progress in a separate dashboard.

## 2. Problem and objective

Many toddlers lack access to engaging, age-appropriate digital learning. Parents lack a trustworthy, ad-free option and a simple view of what their child has practised.

**Objective:** deliver an MVP that is fun for a 2–5 year old, safe by design, and useful for a parent, backed by a real NestJS API and PostgreSQL database.

## 3. Users

| User                     | Needs                                                       | Notes                                                                                |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Child (2–5)              | Big targets, minimal text, audio, instant friendly feedback | Never authenticates. Uses the app on a parent-authenticated device.                  |
| Parent / guardian        | Safe setup, control, visibility of progress                 | Owns the account and consent.                                                        |
| Early-childhood educator | Same as parent, several children                            | Supported through multiple child profiles per account. No classroom features in MVP. |

## 4. Goals and non-goals

**Goals (MVP)**

- G1 Five learning categories with seeded, realistic content.
- G2 Six activity types: flashcard, multiple choice/picture recognition, matching, memory, puzzle, sorting (plus counting).
- G3 Persisted progress, stars and badges, recorded server-side.
- G4 Parent dashboard with summaries, history and gentle practice suggestions.
- G5 Privacy- and safety-first: no ads, no tracking, no child accounts, no social features.
- G6 Accessible: keyboard operable, reduced-motion, readable contrast, non-audio alternatives.
- G7 Colourful and lively for children: rich colour, animation (Lottie, Framer Motion) and a few interactive 3D moments, always with a calm mode and never required to learn (EPIC 15).
- G8 Varied, adaptive practice: a rule-based learning engine mixes new and returning items so children do not meet the same questions in the same order every time (EPIC 15).

**Non-goals (MVP)**

- Native mobile apps (responsive web only; PWA is a possible later step).
- Child-to-child or child-to-anyone communication, public profiles, leaderboards.
- Payments, subscriptions, ads, behavioural analytics.
- Teacher/classroom management, content-authoring CMS (content is seeded via the repo).
- Multiple languages (architecture leaves room; English only in MVP).
- Offline mode, AI-generated content, speech recognition.
- Machine-learning or third-party "AI" personalisation. The adaptive learning engine (G8) is rule-based, runs in our own code and uses only the practice data we already keep.
- Diagnostic or developmental assessment claims.

## 5. Scope by functional area

Maps to the project brief sections A–K.

| Area               | MVP scope                                                                                                                                                            |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Parent auth      | Register, login, logout, refresh sessions, password reset, profile edit, change password, delete account                                                             |
| B Child profiles   | CRUD, nickname only, age group (2/3/4/5), fixed avatar set, max 6 per parent                                                                                         |
| C Child dashboard  | Welcome, category tiles, lessons, progress stars, reward shelf preview                                                                                               |
| D Alphabet         | A–Z, upper/lower, pronunciation audio, "A is for Apple", matching                                                                                                    |
| E Numbers          | 1–20, counting objects, number↔object matching, audio                                                                                                                |
| F Colours & shapes | Primary colours (red, blue, yellow) plus green/orange/purple as extension, shapes (circle, square, triangle, rectangle, star, heart), colour matching, shape sorting |
| G Animals & sounds | ~12 animals, names, sounds, animal↔sound matching                                                                                                                    |
| H Everyday objects | Fruits and vegetables, household objects, body parts, transport                                                                                                      |
| I Games/quizzes    | Drag-and-drop matching, picture recognition, memory, simple puzzles, multiple choice, sorting                                                                        |
| J Rewards          | Stars per activity, badges, milestone celebrations, no loss/penalty mechanics                                                                                        |
| K Parent dashboard | Per-child summary, completed lessons, categories explored, rewards, activity history, practice suggestions                                                           |

## 6. Functional requirements

IDs are referenced by tickets and user stories.

### Authentication and accounts

- FR-A1 A parent can register with email, password and display name, and must accept the privacy notice and give parental consent.
- FR-A2 A parent can log in and out; sessions use httpOnly cookies with short-lived access tokens and rotating refresh tokens.
- FR-A3 A parent can request a password reset by email; tokens are single-use and expire.
- FR-A4 A parent can edit display name, change password (requires current password) and delete the account (requires password; deletes all child data).
- FR-A5 Sensitive actions (change password, delete child, delete account, export data) require recent re-authentication.

### Child profiles

- FR-C1 A parent can create, view, edit and delete child profiles (nickname, age group, avatar).
- FR-C2 Only the owning parent can access a child profile or its data.
- FR-C3 A parent can start "child mode" for a profile; leaving child mode requires a parent gate.

### Learning

- FR-L1 Content is organised Category → Lesson → Activity → Question → AnswerOption.
- FR-L2 The child dashboard lists published categories and lessons suited to the child's age group and shows progress.
- FR-L3 A lesson is an ordered sequence of activities; the player supports progress display, exit, and a completion screen.
- FR-L4 Every instruction and label can be played as audio and also has a visible equivalent (caption/icon); audio is never the only channel.
- FR-L5 Each category has a dedicated learning experience as defined in section 5.
- FR-L6 Activities never present failure states: wrong answers produce a gentle retry; a correct answer is shown after repeated misses.
- FR-L7 (EPIC 15) Practice is adaptive: a session mixes items due for review, a few new items and easy wins; the same item or activity type is not repeated back to back; questions come from pools of variants and option order is shuffled. Parents can switch adaptation off and start a child's learning history afresh.
- FR-L8 (EPIC 15) Adaptation never shows scores, rankings, streaks or timers to the child, never claims to assess development, and stores only counts and times of practice per skill.
- FR-M1 (EPIC 15) Motion and animation: celebrations, mascot reactions, animated backgrounds and a few interactive 3D scenes; each has a calm-mode form (still or fade), none flashes more than 3 times a second, and none is required to complete an activity.

### Games

- FR-G1 Drag-and-drop matching with a tap-to-select alternative and keyboard operation.
- FR-G2 Picture recognition and multiple choice (2–4 large options).
- FR-G3 Memory game (4–12 cards depending on age group).
- FR-G4 Simple puzzles (2–6 pieces).
- FR-G5 Object sorting into 2–3 bins.

### Progress and rewards

- FR-P1 Each activity attempt is recorded server-side (child, activity, outcome, stars, timestamps).
- FR-P2 The server computes stars and validates results; the client is not trusted for scoring.
- FR-P3 Lesson progress (status, best stars, completion time) is aggregated per child per lesson.
- FR-R1 Stars (1–3) are awarded for completing an activity; always at least 1 star for finishing.
- FR-R2 Badges are awarded by server-side rules (first lesson, category complete, lesson count milestones, explorer of all categories); idempotent per child.
- FR-R3 Newly earned rewards are returned to the client for celebration; shown on a reward shelf.
- FR-R4 There are no streaks, daily-return incentives, timers on answers, or reward loss.
- FR-R5 A parent-configurable "break reminder" shows a calm "time for a rest" screen after N minutes of continuous play (default 20, can be off).

### Parent dashboard

- FR-D1 Per-child summary: stars, lessons completed, categories explored, rewards.
- FR-D2 Activity history, paginated, newest first.
- FR-D3 "Could use more practice" suggestions based on transparent rules (e.g. categories with repeated retries or no attempts) with neutral wording and a non-diagnostic disclaimer.
- FR-D4 Parent can export a child's data (JSON) and delete a child profile (cascade).

### Privacy and safety

- FR-S1 No external links, ads, third-party trackers or social features in the child interface.
- FR-S2 Privacy notice and terms are accessible before registration and from the parent area.
- FR-S3 Consent version and time are recorded.
- FR-S4 No uploads of user media in MVP; all media comes from the repo's allow-listed content.

## 7. Non-functional requirements

| ID     | Category                       | Requirement                                                                                                                                                                                                                                                                                                                                                                        |
| ------ | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-1  | Security                       | Argon2id password hashing; strict per-parent authorisation; rate limiting on auth and sensitive endpoints; secrets only via environment; OWASP ASVS L1 as the baseline                                                                                                                                                                                                             |
| NFR-2  | Privacy                        | Data minimisation; nickname only; no IP/device fingerprint stored with child data; NDPA 2023 alignment; account deletion erases all data                                                                                                                                                                                                                                           |
| NFR-3  | Accessibility                  | WCAG 2.2 AA for parent area; child area meets AA contrast, 48 px+ (target 64 px+) touch targets, keyboard operable, `prefers-reduced-motion` respected, audio alternatives                                                                                                                                                                                                         |
| NFR-4  | Performance                    | Child screens: LCP ≤ 2.5 s on mid-range mobile over 4G; interaction response ≤ 100 ms; API p95 ≤ 300 ms for reads under expected load; JS budget per child route ≤ 200 KB gzip (target)                                                                                                                                                                                            |
| NFR-5  | Reliability                    | API health endpoint; graceful error states; DB migrations are forward-only and tested; nightly backups in production                                                                                                                                                                                                                                                               |
| NFR-6  | Compatibility                  | Latest two versions of Chrome, Safari (iOS/iPadOS), Edge, Firefox; viewport 360 px to 1440 px; touch and mouse and keyboard                                                                                                                                                                                                                                                        |
| NFR-7  | Maintainability                | TypeScript strict; ESLint/Prettier; modular NestJS; ≥ 80 % backend service coverage target, critical flows covered by tests                                                                                                                                                                                                                                                        |
| NFR-8  | Observability                  | Structured logs without PII; request IDs; error tracking in production                                                                                                                                                                                                                                                                                                             |
| NFR-9  | Scalability                    | Stateless API; content and progress schema supports new categories, activity types and locales without redesign                                                                                                                                                                                                                                                                    |
| NFR-10 | Internationalisation readiness | UI strings and content labels keyed so a second locale can be added later                                                                                                                                                                                                                                                                                                          |
| NFR-11 | Motion, animation and 3D       | Heavy libraries (3D, animation players) load only on screens that use them; budgets for initial and lazy JavaScript, frame time and memory are written down and checked after the build (TKT-099); every animated or 3D element has a still or 2D fallback; WCAG 2.3.1 (no flashing more than 3 times a second); calm mode and `prefers-reduced-motion` remove movement everywhere |

## 8. Success measures (MVP exit)

- All eight critical journeys in section 12 of the brief pass in Playwright.
- Zero open P0/P1 defects; no known authorisation bypass.
- Axe automated checks pass on all screens; manual keyboard pass complete.
- A parent can finish register → first lesson → report in under 5 minutes in a usability walkthrough.

Product analytics are intentionally excluded in the child experience. Measures above are verified by tests and manual review, not by tracking users.

## 9. Assumptions, risks and open questions

| #   | Item                                                                                                            | Proposed handling                                                                                                                                        |
| --- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | **Audio source.** Letter/number pronunciation can use the browser Web Speech API; animal sounds need recordings | MVP: speech synthesis for words, CC0/licensed clips for animal sounds in `apps/web/public/audio`; user to confirm acceptable licensing sources           |
| Q2  | **Illustrations.** Need friendly characters and object art                                                      | MVP: original SVG illustrations created in-repo plus emoji fallbacks; user may supply art later                                                          |
| Q3  | **Email delivery for password reset**                                                                           | Dev: Mailpit. Prod: a transactional email provider with a free tier — **needs approval** before adoption                                                 |
| Q4  | **Hosting**                                                                                                     | Proposed: Vercel (web), Render or Fly.io (API), Neon or managed Postgres (DB). Confirm region and budget in EPIC 14                                      |
| Q5  | **Legal review** of NDPA obligations (controller registration, DPIA, consent wording)                           | Planning docs are engineering guidance, not legal advice; request legal review before public launch                                                      |
| Q6  | **Parent gate mechanism**                                                                                       | Proposed: arithmetic challenge plus press-and-hold; password re-entry for sensitive actions. Confirm                                                     |
| Q7  | **Product name**                                                                                                | "LittleSteps" is a working name; trademark check outstanding                                                                                             |
| Q8  | **Animation and 3D assets.** Lottie files and any 3D models need a source and a licence that allows bundling    | Prefer original in-house work and CC0 or permissive sources; record each file in docs/ASSET_LICENSES.md; owner to supply or approve any commissioned art |
| Q9  | **Target devices for 3D and animation.** Toddlers often use older, low-end tablets                              | Budgets and fallbacks in EPIC 15; owner to name the oldest device that should still run the child screens well, and to try the build on it               |
| Q10 | **Adaptive learning data.** The engine stores per-skill practice counts and times for each child                | Same sensitivity as progress data (consent, export, deletion); parent switch and reset (TKT-098); owner approval required before TKT-094                 |
| R1  | Toddler usability can't be fully validated without real children                                                | Keep design simple; plan informal parent/child testing before launch                                                                                     |
| R2  | Content volume (A–Z, 1–20, etc.) is substantial                                                                 | Content is data-driven and seeded incrementally per ticket                                                                                               |
| R3  | Drag-and-drop accessibility                                                                                     | Provide tap-to-select and keyboard alternatives (TKT-052)                                                                                                |

## 9a. Content inventory (MVP seed)

| Category         | Lessons (planned)                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| Alphabet         | A–Z in 9 lessons (3 letters each, last lesson Y–Z); each: flashcards, picture recognition, matching |
| Numbers          | 1–5, 6–10, 11–15, 16–20; flashcards, counting, number↔object matching                               |
| Colours & Shapes | Primary colours; more colours; basic shapes; shape sorting                                          |
| Animals & Sounds | Farm, pets, wild; flashcards, animal↔sound matching, memory                                         |
| Everyday Objects | Fruits and vegetables; household; body parts; transport; flashcards, sorting, puzzles               |

## 10. Release plan

See [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md). Planning approval gates all implementation. Seek approval again for items listed in section 16 of the brief (architecture changes, paid services, scope changes, destructive changes, child-privacy-affecting features).
