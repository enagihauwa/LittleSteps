# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/). Versioning: SemVer once released.

## [Unreleased]

### Added

- Planning deliverables: PRD, user stories, architecture, database design, planned API contract, design system, security plan, roadmap, decision log (`docs/`).
- Ticket system and 88-ticket backlog across 14 epics (`tickets/`).
- README, AGENTS.md, CLAUDE.md, TASKS.md.

- Git repository initialised with ignore and line-ending rules (TKT-001).
- pnpm workspace, TypeScript base config and placeholder packages (TKT-002).
- ESLint, Prettier, EditorConfig and husky pre-commit hooks (TKT-003).
- Docker Compose dev stack (Postgres 17, Mailpit), env examples and infra scripts (TKT-004).
- `@littlesteps/shared` package: enums, constants, error types, zod schemas (TKT-006).
- GitHub Actions CI workflow and Dependabot config (TKT-005); not yet run on GitHub.
- NestJS 12 API scaffold with validated environment configuration (TKT-007).
- API common infrastructure: validation, uniform errors, request IDs, redacted structured logging, security headers, CORS allow-list, rate limiting, health probes (TKT-008).
- OpenAPI/Swagger documentation (non-production), spec export script and spec validation test (TKT-009). API default port changed to 4800.
- Prisma 7 setup, identity schema migration (Parent, Child, sessions, reset tokens, consent) with CHECK constraints, database readiness check and real-PostgreSQL tests (TKT-010).
- Content, progress and reward schema migration (9 tables) with CHECK constraints, a composite foreign key for attempts, and real-PostgreSQL relationship tests (TKT-011).
- Backend test harness: unit/integration Jest projects, per-worker test databases with automatic reset, data factories, minimal content fixture, in-memory mailer, `createTestApp`, coverage script (TKT-012).
- Next.js 16 web app scaffold (App Router, Tailwind CSS 4, Vitest + React Testing Library), same-origin API proxy, route groups and ESLint rules scoped to the web app (TKT-013). Web dev port is 4900.
- Design tokens: palette, type scales, radius, shadows, touch targets and separate parent/child themes; self-hosted fonts; automated WCAG AA contrast, theme and no-hard-coded-colour checks; font licences recorded (TKT-014).
- Motion and accessibility utilities: reduced-motion preference (device setting or in-app calm mode), shared animations with calm forms, skip link, visually-hidden text, screen-reader announcer and default focus ring (TKT-018).
- Child UI components: BigButton, TileCard, StarMeter, ProgressDots and the Pip mascot, plus accent and positive colour roles and the first version of the development-only component gallery (TKT-015).
- Parent UI components (Button, text/password/select/checkbox fields, Alert, Card, Badge, DataTable, Tabs, Dialog, EmptyState, Skeleton), a react-hook-form + zod helper, human-readable validation messages in the shared schemas, and a parent section in the component gallery (TKT-016).
- Layout shells for the marketing, auth, parent and child areas (parent navigation with phone menu and account menu, child Home/Back/Grown-ups bar), a real landing page, friendly not-found and error pages in both themes, page titles, an app icon, a `ButtonLink` component, and placeholder pages for log in, register, dashboard and play (TKT-017).
- Audio: `AudioService` (clips by key with speech fallback, one sound at a time, persistent mute, no autoplay), `AudioProvider`, `useAudio`, `AudioButton` with visible caption, `SoundToggle`, three generated sample sounds with licence records, and an audio section in the component gallery (TKT-019). Not tested on Safari/iOS.
- Typed API client (cookies, client header, typed `ApiError`, timeouts, cancelling, single-flight 401 refresh with one retry), TanStack Query setup with read-only automatic retry and query key conventions, standard `LoadingState`, `ErrorState` and `QueryBoundary`, friendly error wording, and an API demo in the component gallery (TKT-020).
- Automated accessibility checks (axe-core) over the whole component gallery, every shell and page; gallery coverage test (every component must be shown); `ButtonLink` added to the gallery; the development-only gallery is no longer part of the production build, enforced by a post-build check run in CI; documented checklist for adding components (TKT-021).
- Parent registration: `POST /auth/register` with Argon2id password hashing, shared password-strength rules (common passwords, look-alike substitutions, patterns, email and name), consent validation, generic duplicate-email response, and users and auth modules (TKT-022).
- Sessions: `POST /auth/login`, `/auth/refresh` and `/auth/logout` with httpOnly cookies, short-lived access tokens, rotating refresh tokens with reuse detection, generic timing-equalised login errors, hash upgrade on login, hourly cleanup of expired sessions, a global login guard (routes are protected unless `@Public`), the required `X-LS-Client` header on every write, registration now signs in, and `loginAs(parent)` plus a known test password in the test harness (TKT-023).
- Rate limiting: stricter per-route limits on register, login, refresh and logout with `429` and `Retry-After`, a per-email failed-login backoff, `RATE_LIMIT_SCALE` and `TRUST_PROXY` settings, and a route-coverage test that enforces default-deny (TKT-024).
- Parent profile: `GET/PATCH /me`, `POST /me/change-password` (ends other sessions) and `DELETE /me` (erases all data), with password confirmation that shares the login attempt limit; reusable validators and cookie helpers (TKT-025).
- Consent records: `GET /consent/current`, registration stores the privacy notice, terms and parental-consent records atomically with the parent and refuses out-of-date policy versions; no IP or device data (TKT-027).
- Password reset: `POST /auth/password-reset/request` and `/confirm` (single-use hashed links, 30 minutes, ends all sessions), a `MailService` abstraction with SMTP (Mailpit in development) and an in-memory test mailer, optional SMTP login settings (TKT-026).
- Registration page: the parent sign-up form with consent, inline validation, server error mapping and redirect (TKT-028).
- Login page, log out in the account menu, route protection (`proxy.ts` with a safe `returnTo`), silent renewal of an expired session, and `useParent` (TKT-029).
- Forgot-password and reset-password pages, with the token taken from the link and removed from the address, and no referrer sent (TKT-030).
- Parent settings page: name, break reminder, change password, calm mode, sign out, delete account with password, and a farewell page (TKT-031).
- Child profile API: list, add, read, change and delete with strict parent ownership, a limit of 6 and unique nicknames (TKT-032).
- Children page: profile cards, add/edit dialog with a keyboard-friendly avatar picker (10 original avatars), delete with password, first-child prompt, limit message; registration now leads here (TKT-033).
- Child mode entry: /play/[childId] verified with the API (another parent's child shows not-found), active-child context, and the grown-ups gate (adult question plus press-and-hold) leading to settings (TKT-034).
- Content read API: categories and lessons for a child (age-filtered, with progress) and a lesson with its activities (TKT-035).
- Child colour and motion direction: rainbow, bright-category and sticker colours, soft gradients, motion timing and easing tokens, `MotionLevel` (full, calm, off) and gallery samples (TKT-089).
- Activity content API (questions, options, config) and content authoring conventions: per-type config schemas, content validator, asset manifest and docs/CONTENT_GUIDE.md (TKT-036).
- Alphabet content (A to Z in nine lessons: flashcards, picture recognition, matching) and an idempotent seeder, `pnpm db:seed` (TKT-037).
- Numbers content, 1 to 20 in four lessons: flashcards, counting, number-to-amount matching and multiple choice (TKT-038).
- Colours and shapes content: six colours, six shapes, matching and sorting, with the colour always written as a word too (TKT-039).
- Animals and sounds content: 12 farm, pet and wild animals with written sounds, flashcards, matching, memory pairs and picture recognition (TKT-040).
- Everyday objects content: fruits and vegetables, around the house, my body and getting around, with fruit/vegetable and land/air/water sorting and body-part pointing (TKT-041).
- Lottie animation support: lazy `LottieAnimation` component (still frame in calm mode, pauses off-screen and in a hidden tab, fallback picture), animation manifest and four original sample animations (TKT-090).
- 3D scene foundation: lazy `Scene3D` component (Three.js) with WebGL detection, pixel-ratio and frame-rate caps, low-power mode, pause off-screen and in a hidden tab, disposal, 2D fallback, still scene in calm mode, drag and arrow-key control, and three procedural sample scenes (TKT-091).
- Delight kit: celebration levels 1 to 3 with sound from the tap, mascot reactions, a floating tappable mascot, animated category backgrounds on a solid panel, and page and tile transitions, each with calm and still forms (TKT-092).
- Child home and category screens: the child's welcome with a spoken hello and sound switch, big category tiles with progress stars from the API, and lesson tiles with stars and ticks, using the delight kit (TKT-042).
- Lesson player shell: plays a lesson's activities in order through a renderer registry (documented contract), progress dots, instruction in words and spoken, completion screen with a celebration, resume in memory, kind error and not-found states (TKT-043).
- Learning engine core (`packages/learning-engine`): a rule-based, deterministic session planner with spaced review, a new-item pace that follows recent success, easy wins at the start and end, variety rules and gentle in-session adaptation, tuned by simulated learners (TKT-093).
- Flashcard activity renderer: the first real game. A big picture and its words, Hear it, big Previous and Next buttons (arrow keys and an optional swipe also work), completion after the last card, and a slot for category-specific cards (TKT-044).
- Alphabet cards: capital and small letter together in the early-reader font, the object and "A is for apple"; tapping the letters says their name and lights them; Hear it says the name then the words, with spelled-out letter names for reliable speech (TKT-045).
- Numbers: number cards (big numeral, words and a group of that many objects, 1 to 20) and a counting game where the child taps each object to count it out loud, then picks the number (TKT-046).
- Colour cards (big swatch with its own pattern, example object, words) and shape cards (SVG shape and name); tapping says the name (TKT-047).
- Animal cards: the animal, its name and written sound; Make the sound says it once with one gentle wiggle, and works muted (TKT-048).
- Everyday-object cards for fruit and vegetables, home, body and transport: theme icon and name, picture, words; tapping says them (TKT-049).
- Gentle feedback shared by all activities: kind words after a miss, a glowing hint after two, the answer shown after three, a small celebration for a right answer; one phrase bank with a banned-word test (TKT-050).
- Multiple-choice and picture-recognition quizzes: 2 to 4 big picture options, hear the question again, options shuffled once per play, gentle feedback, keyboard arrows (TKT-051).
- Matching game: join each item to its partner by tapping two items, by dragging, or with the keyboard; wrong matches snap back kindly, matched pairs are numbered (TKT-052).
- Memory game: turn two cards to find pairs; pairs stay up, others gently turn back, no counter or timer, a hint glow after repeated tries (TKT-053).
- Picture puzzles of 2, 4, 6 or 9 pieces: drag, tap or keyboard a piece into its place, wrong places snap back kindly, the whole picture is shown at the end; three puzzles added to the everyday-objects lessons (TKT-054).
- Sorting game: put each thing in the right box (colour, shape, fruit or vegetable, land, air or water) by dragging, tapping or the keyboard; every box has a picture, its name and a hear button (TKT-055).
- Integration pass: every seeded activity is tested through the real renderers, every lesson has a flashcard and a game (the sorting lesson gained a flashcard), the "coming soon" screens are gone (the player skips an unknown type silently; the old /play placeholder now sends a parent to choose a child), and the renderer registry must have every activity type (TKT-056).
- Attempts API: start an attempt at an activity and finish it; the server checks what the child did against the stored activity and works out the stars (1 to 3), refusing stars from the client; finishing twice gives the same result; other families' children and attempts are 404 (TKT-057).
- Lesson progress: finishing activities keeps each child's progress per lesson (in progress, then completed when every activity is finished; best stars average and never go down), and a progress API lists it per category and lesson (TKT-058).
- The lesson player now saves what a child did: it starts an attempt for each game, sends hints and wrong tries when it is finished, and shows the stars the server confirmed; a failed save never stops the child and can be retried; the home and lesson screens refresh (TKT-059).
- Break reminder: when the parent has set play minutes, the next stopping point (an activity finished, or the home or a category opened) shows a calm "Time for a rest" screen with Pip; only the parent gate lets play carry on; nothing is stored (TKT-060).
- Rewards: 11 gentle badges and milestones (first lesson, 5, 10 and 25 lessons, a star for each category, explorer, super game) are awarded by the server when a finished attempt earns them, exactly once; the attempt response lists what was just earned. No streaks, no time rules, nothing lost (TKT-061).
- Reward shelf API: a child's rewards with when each was earned (or not yet), kept even if a reward is later switched off (TKT-062).
- Badges for children: a joyful reveal when a badge is earned (shown once, one after another, tap to carry on), a "My badges" page with found badges in colour and the rest as gentle silhouettes, a row of badges on the child's home, and eleven original badge pictures (TKT-063).
- Parent dashboard summary API: one child's total stars, lessons completed of the total, categories explored with their completion, badges earned, when they last played and their completed lessons; zeros for a child who has not played (TKT-064).
- Parent dashboard history (a child's finished activities, newest first, paginated) and gentle practice ideas from transparent rules (play a lesson again, finish a lesson, try a category), in neutral words with a fixed "not an assessment" note; nothing is suggested until the child has finished 3 activities (TKT-065).
- Parent dashboard page: choose a child (remembered in this browser), see their stars, lessons, categories explored and badges, a progress bar for each category with the numbers written out, when they last played, and a friendly page for a child who has not played yet (TKT-066).
- Progress report page for each child: stars and lessons at a glance, categories explored, every lesson by category with its status, stars and completion date, and badges earned with dates; a Print button gives a clean printed copy without the menus (TKT-067).
- Activity history page (finished activities newest first, 10 to a page, a table on large screens and cards on phones) and an "Ideas for more practice" panel on the dashboard with a plain reason for each idea and a note that it is not an assessment (TKT-068).
- Privacy notice and terms of use pages, open to everyone before sign-up, in plain words about what is kept, why, for how long and what parents can do; both show their version, the same one recorded when a parent accepts them; footer links on public pages (TKT-069).
- Stronger browser protection: a strict Content Security Policy so a page can only load and run what the app itself ships (no other sites, no injected scripts), headers that stop the app being framed, guess file types or use the camera, microphone or location, and a build check that stops any link to another site or new window from being added to children's pages (TKT-071).
- Parents can download a copy of their data: everything about themselves and their children from Settings, or one child's data from the Children page, as a file saved on their own device after re-entering their password; deleting a child or an account is now verified to leave no rows behind in any table (TKT-070).
- A data protection impact assessment and a compliance checklist, written from what the app really stores and does, with the gaps and the questions for a lawyer listed openly (documents only, TKT-072).
- Automated browser tests that start their own copy of the app and a fresh test database, with helpers for signed-in parents, child profiles and reading the emails the app sends; failed tests keep a trace and a screenshot; a first smoke test covers the landing page and registering an account (TKT-073).
- An automated test of the whole journey in a real browser: a parent registers, logs out and in, adds a child, the child plays the first alphabet lesson (dragging and tapping), earns three stars and the first-lesson badge, and the parent sees it in the dashboard and progress report (TKT-074).
- Browser tests for the things that go wrong (taken email, wrong password and the pause after too many tries, expired sessions, password reset by email, the six-child limit, another family's child, the server being unreachable, the grown-ups gate, the break reminder, reduced motion) and for finishing every game by tap, keyboard and drag, on Chromium and WebKit, desktop and phone (TKT-075).
- Fixed: removed an out-of-date entry from a security header that made current Chrome and Edge print a warning on every page (found by the new console check, TKT-075).
- A test of every address the API has, proving one family cannot see or change another's data; adding an address without saying who may use it now fails the tests (TKT-076).
- Accessibility audit: automated scans of every page and its dialogs and games, a keyboard-only journey and a check that child screens stay still when movement is switched off; results and gaps in docs/ACCESSIBILITY.md (TKT-077).
- Fixed: badge cards and the "Download data" button now have spoken names that include their visible words; the keyboard no longer loses its place after answering in a game or at the grown-ups question (TKT-077).
- Layout checks of every screen at five sizes from a small phone to a desktop, with a checklist for real devices (TKT-078).
- Fixed: long nicknames no longer push the child home sideways; child card buttons no longer spill over the next card on tablets; the delete-profile password box is wide enough on phones; the badge and break-reminder screens can be scrolled to their top on small phones (TKT-078).
- Performance measured, with scripts to repeat it and a report in docs/PERFORMANCE.md: the API meets its target, child screens miss theirs (TKT-102, TKT-103); each game's code is now loaded only when a lesson needs it (TKT-079).
- Security review written up in docs/SECURITY_REVIEW.md, with one high finding still open (the shared rate limit, TKT-100) (TKT-080).
- Fixed: changing the password now cancels earlier reset links; reset emails require an encrypted connection in production; API answers are marked not to be stored; adding a child after the account was deleted asks to log in instead of failing (TKT-080).
- A parent is now emailed when their password is changed or reset; badly formed requests and server errors no longer put anything the sender wrote into replies or logs; the development API listens on this computer only; build-pipeline actions are pinned to exact versions (TKT-104).
  $1- New logo and browser-tab icon: two little baby footprints, in place of the star.
- Child screens show their content much sooner: the web server sends the first data with the page, and flashcards are drawn at once (TKT-102).
- Fixed: the badge celebration fits on phones without scrolling (TKT-101).
- Privacy review in docs/PRIVACY_REVIEW.md, with a test that playing sends nothing to other sites and that only the described cookies and storage exist (TKT-081).
- Fixed: sign-in details are now removed on logout as the privacy notice says; request logs no longer hold child ids, device, language, referrer or IP address (TKT-081).
- Plan update (docs only): EPIC 15, Delight, Motion and Adaptive Learning (TKT-089 to TKT-099): richer child colour and motion direction, Lottie, Three.js, a delight kit, a rule-based adaptive learning engine with parent controls, and animation QA. Proposed; the new child learning data (TKT-094) needs the owner's approval.

No application code yet.
