# EPIC 15 — Delight, Motion and Adaptive Learning (scheduled across Milestones 4 to 8)

Goal: make the child experience colourful, lively and varied: richer colour and motion (Lottie animations, Framer Motion, Three.js scenes), and an adaptive learning engine so a child does not meet the same questions in the same order every time. Added 2026-11-16 at the owner's request. Standard DoD: see [../README.md](../README.md). References: [DESIGN_SYSTEM.md](../../docs/DESIGN_SYSTEM.md) section 17, [ARCHITECTURE.md](../../docs/ARCHITECTURE.md) (motion and 3D; adaptive learning engine), ADRs in [DECISIONS.md](../../docs/DECISIONS.md).

**Status of this epic: PROPOSED, awaiting the owner's confirmation** of (a) the new dependencies (exact packages and versions are chosen and pinned when each ticket starts, ADR-012), and (b) the new child learning data (TKT-094 is gated on that approval, because it affects child privacy).

**Guardrails that apply to every ticket here**

- Calm mode and `prefers-reduced-motion` always win: movement becomes fades or a still frame, 3D stops rotating, nothing flashes. Motion and sound are never the only way to learn or to finish a task.
- No flashing more than 3 times a second anywhere (WCAG 2.3.1); no looping motion that cannot be paused beyond 5 seconds (DESIGN_SYSTEM section 7).
- Children's screens stay pressure-free: no timers, streaks, scores to lose or "wrong" buzzers (ADR-010).
- Heavy libraries (3D, Lottie players) load only on screens that use them, never in the parent area, and every 3D or animated element has a 2D or static fallback.
- No new data leaves the device or the server for these features; no third-party services, analytics or machine learning (ADR-009, PRD non-goals).
- Every animation or model file has its source and licence recorded in docs/ASSET_LICENSES.md before it is added.

---

**TICKET ID:** TKT-089
**TICKET TITLE:** Child motion and colour direction
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-014, TKT-015, TKT-018

**DESCRIPTION / OBJECTIVE:** Decide, document and put into the tokens how the child area looks and moves when it is made brighter and livelier, so every later animation ticket follows one direction instead of improvising.
**SCOPE:** Extend DESIGN_SYSTEM section 17 into a full spec: an extended child palette (more saturated category colours, rainbow accent set, sticker colours, soft decorative gradients for backgrounds), a motion language (idle life, squash and stretch, bounce, wiggle, parallax drift, celebration levels 1 to 3), timing and easing tokens, and the rules for when to use Lottie, Framer Motion or Three.js. Add the new colour roles to `styles/tokens.css` and every foreground/background pair to `styles/contrast-pairs.ts`; add motion tokens and a `MotionLevel` concept (full, calm, off) used by all later tickets; show the palette and motion samples in the dev gallery.
**IMPLEMENTATION NOTES:** Colour is for decoration and meaning, never the only cue; text always sits on a solid, contrast-checked surface (gradients only behind decoration). Child theme keeps its soft-orange replacement for red danger roles. Keep the parent theme unchanged. No new dependencies.
**ACCEPTANCE CRITERIA:** The spec lists each new colour role and motion token with its purpose; every text pair passes AA in the tests; the gallery shows the palette and each motion level; calm mode shows the equivalent without movement; existing screens still pass the contrast and no-raw-colour tests.
**TESTING REQUIREMENTS:** Contrast-pair tests for every new pair; token tests (no raw colours outside tokens.css); unit tests for the MotionLevel mapping from device setting plus calm mode; axe on the gallery.
**DEFINITION OF DONE:** Standard DoD + a short real-browser check of the new palette on a phone-sized and a tablet-sized screen.

---

**TICKET ID:** TKT-090
**TICKET TITLE:** Lottie animation support
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-018, TKT-015, TKT-089

**DESCRIPTION / OBJECTIVE:** Play designed vector animations (Lottie) safely and cheaply: characters that wave, confetti, sparkles, ambient scenery.
**SCOPE:** A `LottieAnimation` component (lazy-loaded, client only) with: autoplay or play-on-tap, loop or once, speed, pause when off-screen or the tab is hidden, a still poster frame for calm mode and reduced motion, an accessible name or `aria-hidden` for decoration, and a failure fallback (static image). An animation manifest (`public/animations/`, keys like audio keys) with a size limit per file. Three to four original sample animations (for example a waving mascot, a star burst, drifting clouds) authored in-house or taken from sources whose licence allows bundling; each recorded in docs/ASSET_LICENSES.md. Gallery section showing each with its calm-mode form.
**IMPLEMENTATION NOTES:** Choose the player at ticket start and pin it (ADR-012). Candidates: `lottie-react` using lottie-web's light build (no expression engine, so no `unsafe-eval` in the CSP), or the dotLottie player (smaller files, but WebAssembly needs `wasm-unsafe-eval`). The CSP (TKT-071) must not be weakened for animation: pick the option that keeps it strict, or record the exception as an ADR for the owner. Check the bundle cost and load it only where used.
**ACCEPTANCE CRITERIA:** An animation plays, pauses off-screen and in a hidden tab, shows a still frame in calm mode, never autoplays sound, has a text alternative or is hidden from assistive technology, falls back when the file is missing or the player fails to load, and adds nothing to the initial JavaScript of screens that do not use it.
**TESTING REQUIREMENTS:** Unit and RTL tests with a mocked player (states, calm mode, fallback, name or hidden); manifest tests (every file exists, is under the size limit, has a licence row); bundle check that the player is in its own lazy chunk; axe; a real-browser check of play, pause and calm mode.
**DEFINITION OF DONE:** Standard DoD + licences recorded; CSP impact stated in the ticket report.

---

**TICKET ID:** TKT-091
**TICKET TITLE:** Three.js scene foundation (lazy, with fallbacks)
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-018, TKT-089

**DESCRIPTION / OBJECTIVE:** Add a small, safe way to show interactive 3D (a collectible star to spin, a shape to turn around) without hurting load time, old devices or accessibility.
**SCOPE:** A `Scene3D` wrapper (client only, lazy imported) around Three.js with React integration: WebGL feature detection, a device-pixel-ratio cap, a frame-rate cap, pause when off-screen or the tab is hidden, disposal of geometry, materials and renderer on unmount, an error boundary that shows a 2D fallback, a static still in calm mode (no auto-rotation), and a low-power mode (few CPU cores or little memory) with simpler materials. Pointer and touch drag to rotate with a keyboard alternative (arrow keys) and a visible focus ring. Three procedural sample scenes (no heavy model files): a spinning collectible star, a shape explorer (sphere, cube, cone you can turn), a soft burst of stars. Gallery section.
**IMPLEMENTATION NOTES:** Candidates: `three` with `@react-three/fiber` (React 19 compatible version chosen and pinned at ticket start; add `@react-three/drei` only if a helper is really needed). Prefer procedural geometry and simple materials; any model file must be small, compressed and licensed (ASSET_LICENSES). 3D is an accent, never required to complete a lesson. The canvas is decorative or labelled; nothing is read from or fingerprinted through the canvas.
**ACCEPTANCE CRITERIA:** Scenes render and can be turned by touch, mouse and keyboard; calm mode shows a still scene; with WebGL unavailable or an error the fallback appears and the page still works; leaving the screen frees the GPU resources; the 3D code is a separate lazy chunk that is not loaded on any screen without a scene; frame rate stays smooth on a mid-range phone in a real-browser check, with the measured numbers reported.
**TESTING REQUIREMENTS:** Unit tests for feature detection, low-power detection, disposal and the fallback path with a mocked renderer; RTL tests for keyboard control and calm mode; bundle check (lazy chunk only); axe; real-browser run with measured frame times and memory, and a clear statement of what could not be tested on real low-end devices.
**DEFINITION OF DONE:** Standard DoD + the performance numbers and the budget they were compared with are in the ticket report.

---

**TICKET ID:** TKT-092
**TICKET TITLE:** Delight kit: animated feedback, backgrounds and mascot reactions
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-090, TKT-091, TKT-019, TKT-015

**DESCRIPTION / OBJECTIVE:** One reusable set of fun, consistent moments built from the motion language: so lessons, games and rewards feel alive without every screen inventing its own animation.
**SCOPE:** Components built on Framer Motion, Lottie and (where it earns its place) Three.js: celebration levels 1 to 3 (a small sparkle for a correct answer, a bigger burst for finishing an activity, a full celebration for a badge) paired with the audio service; mascot reactions (cheer, think, encourage, sleepy) wired to the gentle-feedback states; animated category backgrounds with soft parallax drift and ambient scenery; animated page and tile transitions; a floating, tappable idle mascot that reacts when touched. Each respects MotionLevel; each has a static equivalent. Gallery section with all levels and the calm-mode forms.
**IMPLEMENTATION NOTES:** Wrong answers get encouragement, never a buzzer or sad animation (ADR-010, FR-L6). Keep each moment short (feedback 150 to 400 ms, celebrations at most 2 s). Reuse these components in TKT-050 (gentle feedback) and TKT-063 (celebrations and rewards shelf) instead of duplicating.
**ACCEPTANCE CRITERIA:** Every celebration level and reaction is available as a component with a calm-mode equivalent; none flashes more than 3 times a second; none blocks interaction; the backgrounds never reduce text contrast below AA; with the audio muted nothing is lost.
**TESTING REQUIREMENTS:** RTL tests for each component in full, calm and off levels; a flash-rate check on the generated frames or a documented manual review per animation; axe; real-browser check with screenshots of each level.
**DEFINITION OF DONE:** Standard DoD + a photosensitivity review note per animation (no rapid flashing, no large high-contrast flicker).

---

**TICKET ID:** TKT-093
**TICKET TITLE:** Learning engine core (rule-based, adaptive, deterministic)
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-006, TKT-011

**DESCRIPTION / OBJECTIVE:** A small, testable engine that chooses what a child practises next so sessions are varied, spaced and gently paced, instead of repeating the same fixed lesson.
**SCOPE:** A pure TypeScript package (`packages/learning-engine`, no database, no network, no clock or randomness except what is passed in) with: `planSession(state, catalogue, options, rng)` and `updateMastery(skillState, attempt, now)`. Rules: each skill (one letter, number, colour, animal or object) has a confidence level (0 to 4, never shown to the child) and a next-due time on a spaced schedule; a session mixes due items, one or two new items at a pace that follows recent success, and easy wins at the start and end; variety constraints (no item twice in a row, no more than two of the same activity type in a row, options and distractors shuffled, distractors from the same category and similar difficulty, avoid repeating a recent exact question); difficulty adapts gently (2, 3 or 4 options; more hints after misses; an easy item after two misses and an early gentle finish rather than pushing on). Age-group filtering. A seeded random generator so every plan is reproducible. A catalogue type and an attempt type defined in `packages/shared`.
**IMPLEMENTATION NOTES:** This is rules, not machine learning and not a diagnostic: it makes no claim about development (PRD non-goals) and uses only counts and times of practice. No streak counters, no ranking, no comparison between children. Document the algorithm and its constants in ARCHITECTURE. Content keys (a stable `skillKey` such as `alphabet.b`) are defined with the content tickets; this ticket defines the type and a test catalogue.
**ACCEPTANCE CRITERIA:** Given the same state, catalogue and seed the plan is identical; plans never place the same item twice in a row or break the variety limits; new items are introduced at the documented pace; items answered well return later and less often, items missed return sooner; a session has a bounded length and always ends on an easy success; the engine never throws on empty or partial data.
**TESTING REQUIREMENTS:** Unit tests for every rule; property-style tests over many seeds (variety limits, bounds, determinism); simulation tests with simulated learners (quick, slow, forgetful, random guesser) over many sessions showing coverage of all items, no immediate repeats, convergence (confident items fade, missed items return), and bounded session length; mutation-style negative checks.
**DEFINITION OF DONE:** Standard DoD + the simulation results (tables) in the ticket report and in ARCHITECTURE.

---

**TICKET ID:** TKT-094
**TICKET TITLE:** Mastery storage and attempt integration
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-093, TKT-057, TKT-058

**DESCRIPTION / OBJECTIVE:** Remember, per child and per skill, how practice is going, so the engine can plan the next session; update it when attempts are recorded.
**APPROVAL GATE:** this ticket adds a new kind of stored child learning data. Do not start until the owner has approved the data model below (privacy, brief section 16).
**SCOPE:** A `SkillMastery` table (child, `skillKey`, confidence level, exposure count, last practised, next due, recently used question variants; no free text, no identifiers beyond the child id, no device data) with a forward-only migration; a service that applies `updateMastery` whenever an attempt is completed (inside the same transaction as the attempt where possible); ownership checks as everywhere else (404 across parents); deletion with the child and inclusion in data export (coordinate with TKT-070); a per-child switch `adaptiveLearning` (default on) and a reset action used by TKT-098.
**IMPLEMENTATION NOTES:** Data minimisation: store counts and times, not answers; keep only the last few variant ids; never store anything a parent could not read in plain words. Same sensitivity as progress data: covered by consent, export and deletion. No analytics or sharing. Add to the privacy notice and DPIA (TKT-069, TKT-072).
**ACCEPTANCE CRITERIA:** Completing an attempt updates the right skill for the right child only; another parent's child is never readable or writable; deleting a child deletes its mastery rows; export includes them; resetting clears them; with `adaptiveLearning` off nothing is updated or used.
**TESTING REQUIREMENTS:** Integration tests on real PostgreSQL (update rules end to end, cross-parent isolation, cascade delete, reset, switch off, concurrency of two attempts); migration test; unit tests for the mapping from attempts to skill updates.
**DEFINITION OF DONE:** Standard DoD + data model and privacy notes recorded in DATABASE_DESIGN.md and SECURITY.md; owner approval noted in the ticket.

---

**TICKET ID:** TKT-095
**TICKET TITLE:** Adaptive session plan API
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-094, TKT-036, TKT-032

**DESCRIPTION / OBJECTIVE:** Let the web app ask the server for the next varied practice session for a child.
**SCOPE:** `GET /children/:childId/session-plan?category=` returns an ordered list of activity instances (activity id, question variants and option order already shuffled using a stored seed, hints allowed, option count) built by the engine from the child's mastery and the published content for the child's age group; falls back to the plain lesson order when adaptation is off or there is too little data; stable plan for a given session id so a refresh does not reshuffle; OpenAPI docs; rate limiting like other reads.
**IMPLEMENTATION NOTES:** Scoring stays server-side (ADR-007): the plan never contains the correct answers beyond what the client needs to show the instant feedback already allowed by the attempt API. Only published content is used.
**ACCEPTANCE CRITERIA:** A child gets a varied plan that differs between sessions while staying within their age group and category; the plan is identical when requested again with the same session id; another parent's child is a 404; with adaptation off it is the normal lesson order.
**TESTING REQUIREMENTS:** Integration tests (plan shape, variety across several sessions, determinism per session id, age filtering, isolation, fallback); contract test against the OpenAPI document.
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md updated.

---

**TICKET ID:** TKT-096
**TICKET TITLE:** Question variation: templates and item pools
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-093, TKT-037, TKT-051

**DESCRIPTION / OBJECTIVE:** Make the same skill feel different each time by generating varied questions from pools, instead of one fixed question per skill.
**SCOPE:** Question templates per activity type (for example 'which one is the letter B?', 'find the one that starts with B', 'tap the picture of a ball', counting 3 apples then 3 balloons) and pools of items, pictures and audio per skill, with validation at seed time that every variant has a correct answer, enough distractors and a caption; variant ids used by the engine to avoid recent repeats; at least three variants per skill for the seeded categories where content allows (extend seeds, note gaps).
**IMPLEMENTATION NOTES:** Every variant keeps a visible text equivalent and audio; no variant relies on colour alone; content stays original or licensed (ASSET_LICENSES).
**ACCEPTANCE CRITERIA:** Each seeded skill has several valid variants; the seed validator rejects a variant with no correct answer, too few distractors or no caption; playing the same skill many times shows different questions and option orders.
**TESTING REQUIREMENTS:** Seed validation tests (valid and invalid fixtures); unit tests for template expansion; integration test that repeated sessions produce different variants; accessibility checks for the rendered variants.
**DEFINITION OF DONE:** Standard DoD + a table of variants per skill and the known gaps.

---

**TICKET ID:** TKT-097
**TICKET TITLE:** Adaptive play session UI
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-095, TKT-059, TKT-042, TKT-092

**DESCRIPTION / OBJECTIVE:** The child's play loop: tap a category, get a varied, lively session that adapts, with celebrations along the way.
**SCOPE:** A session player that requests the plan, shows each activity with the right renderer, sends attempts as they finish, shows the delight-kit feedback after every answer and a celebration at the end, and ends gently (an early finish after repeated misses with an encouraging message, never 'failed'). Varied transitions between activities; mascot guidance; works with the keyboard and with calm mode; resumes after a page refresh; falls back to the plain lesson player if the plan cannot be loaded.
**IMPLEMENTATION NOTES:** No timers, no score display that can go down, no streak messaging (ADR-010). Parent gate and exit buttons stay always visible. The player is the integration point for the activity renderers (TKT-051 to TKT-055).
**ACCEPTANCE CRITERIA:** A child can complete several different sessions in a row without meeting the same order twice; feedback and celebrations appear and respect calm mode; a plan failure shows the normal lesson; refreshing mid-session resumes it; exiting mid-session loses nothing already recorded.
**TESTING REQUIREMENTS:** RTL tests for the player states with a mocked API (loading, plan, answer, finish, error, resume, calm mode); an E2E scenario added later in TKT-074; axe; real-browser check with screenshots.
**DEFINITION OF DONE:** Standard DoD + a short screen recording or screenshot set of a full session.

---

**TICKET ID:** TKT-098
**TICKET TITLE:** Parent controls and explanation for adaptive learning
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-094, TKT-066

**DESCRIPTION / OBJECTIVE:** Parents can see, in plain words, how the app adapts, and can switch it off or start a child's learning history afresh.
**SCOPE:** In the parent area, per child: a switch for adaptive learning (default on), a 'start fresh' action with a confirmation dialog (clears that child's mastery data), and a plain-language explanation of what is remembered and why ('LittleSteps remembers which letters, numbers, colours and animals your child has practised, so it can bring back the ones that need more practice and mix in new ones. It is not a test or an assessment.'); the dashboard's practice suggestions use the same skill data in friendly words (new, practising, going well). Included in the privacy notice text.
**IMPLEMENTATION NOTES:** Never show raw confidence numbers or rankings; no comparison with other children; wording must not claim any developmental assessment (PRD non-goals).
**ACCEPTANCE CRITERIA:** Switching it off stops adaptation and storing new mastery; 'start fresh' clears the child's data after confirmation and is reflected in the next plan; the explanation is readable and accurate; keyboard and screen reader operable.
**TESTING REQUIREMENTS:** RTL tests for the controls and dialog; integration tests through the API (switch, reset, effect on the plan); axe.
**DEFINITION OF DONE:** Standard DoD + privacy notice text updated.

---

**TICKET ID:** TKT-099
**TICKET TITLE:** Motion, 3D and animation QA (performance, low-end devices, photosensitivity)
**EPIC:** 15 · **PRIORITY:** P1 · **STATUS:** DONE (partly: see COMPLETED.md) · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-092, TKT-097, TKT-079

**DESCRIPTION / OBJECTIVE:** Prove the lively child experience is also fast, smooth on modest devices, calm when asked, and safe for photosensitive children.
**SCOPE:** Performance budgets for the child routes (initial JavaScript, the lazy animation and 3D chunks, frame times, memory) measured and enforced in a post-build script like `check:build`; a low-end profile run (CPU and network throttling) in a real browser; a calm-mode and reduced-motion sweep over every animated screen; a photosensitivity review of every animation and scene (no flashing more than 3 times a second, no large high-contrast flicker) with a written checklist; a check that heavy chunks never load in the parent area or on screens without them; results and any fixes.
**IMPLEMENTATION NOTES:** Real low-end phones and tablets cannot be tested here: state exactly what was and was not measured and ask the owner to try the child screens on the oldest device they have.
**ACCEPTANCE CRITERIA:** Budgets are written down, measured and met (or each miss is explained with a fix or an agreed exception); calm mode removes movement everywhere; the photosensitivity checklist is complete for every animation; the post-build check fails if a budget is exceeded.
**TESTING REQUIREMENTS:** The budget script itself (with a negative check); Playwright or CDP-driven performance and calm-mode runs; axe.
**DEFINITION OF DONE:** Standard DoD + the measured numbers and the checklist in the ticket report.

---
