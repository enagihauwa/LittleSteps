# EPIC 08 — Games and Quizzes (Milestone 5)

Standard DoD: see [../README.md](../README.md). Every game: touch + mouse + keyboard, no failure states, no timers, instruction text + audio, reduced-motion aware, result passed via the TKT-043 renderer contract `{ correctCount, totalQuestions, hintsUsed, retries, answers }`.

---

**TICKET ID:** TKT-050
**TICKET TITLE:** Gentle feedback system (success, retry, hint, encouragement)
**EPIC:** 08 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-043, TKT-018

**DESCRIPTION / OBJECTIVE:** One shared feedback behaviour for all activities.
**NOTE (delight and adaptive learning, added 2026-11-16):** Build the gentle feedback states on the delight kit (TKT-092: celebration levels and mascot reactions) instead of making new animations.
**SCOPE:** `useActivityFeedback` hook + `FeedbackOverlay`: success (sparkle + cheer phrase + sound), wrong (soft wiggle + "Try again!"), hint after 2 misses (highlight correct option), reveal after 3 misses then continue; random positive phrases bank in content constants; audio + visual equivalents via `aria-live`.
**IMPLEMENTATION NOTES:** Never shows red crosses, scores lost, or negative language (lint-style test scanning phrase bank for banned words).
**ACCEPTANCE CRITERIA:** Behaviour as above; counts retries/hints; reduced-motion variant; phrases pass banned-word test.
**TESTING REQUIREMENTS:** Unit (state machine); RTL (hint after 2 misses); phrase bank test.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-051
**TICKET TITLE:** Multiple-choice and picture-recognition activity
**EPIC:** 08 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-050

**DESCRIPTION / OBJECTIVE:** "Which one is the …?" with 2–4 large options.
**SCOPE:** `MULTIPLE_CHOICE` and `PICTURE_RECOGNITION` renderers (shared core), randomised option order stable per attempt, prompt audio replay, option layouts for portrait/landscape.
**ACCEPTANCE CRITERIA:** Correct option completes question; wrong triggers feedback flow; all questions answered completes activity; options keyboard reachable with roving focus.
**IMPLEMENTATION NOTES:** Option order shuffle seeded per attempt to keep tests deterministic.
**TESTING REQUIREMENTS:** RTL tests (correct, wrong, hint, completion); axe.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-052
**TICKET TITLE:** Drag-and-drop matching activity (with accessible alternatives)
**EPIC:** 08 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-050

**DESCRIPTION / OBJECTIVE:** Match items to targets (letter↔picture, number↔objects, animal↔sound card).
**SCOPE:** `MATCHING` renderer using `@dnd-kit` (pointer, touch, keyboard sensors; large drop zones; snap-back on wrong), **tap-to-select then tap-target** alternative always available, screen-reader announcements for pick/drop, collision tuning for small screens, no scrolling during drag on touch.
**IMPLEMENTATION NOTES:** Justified dependency (ADR-008). Verify touch behaviour with emulation; real-device verification noted as a manual check.
**ACCEPTANCE CRITERIA:** Pairs can be matched by drag, by tap-tap and by keyboard; completion after all pairs; wrong placement uses feedback flow; announcements present.
**TESTING REQUIREMENTS:** RTL tests (tap-select mode, keyboard mode); Playwright drag test in TKT-075.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-053
**TICKET TITLE:** Memory (card flip) game
**EPIC:** 08 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-050

**DESCRIPTION / OBJECTIVE:** Pair-matching memory game.
**SCOPE:** `MEMORY` renderer: 4/6/8/12 cards by `config.pairs` (age-appropriate default 2–3 pairs for age 2–3), flip animation (fade in reduced mode), mismatch flips back after a gentle delay, no move counter shown to the child, hint highlights a pair after repeated misses.
**ACCEPTANCE CRITERIA:** Pairs match and stay face up; completion when all matched; keyboard operable; announcements for flipped card content.
**IMPLEMENTATION NOTES:** Card back is decorative; every card face has alt text.
**TESTING REQUIREMENTS:** RTL tests with deterministic shuffle.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-054
**TICKET TITLE:** Simple puzzle activity
**EPIC:** 08 · **PRIORITY:** P2 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-052

**DESCRIPTION / OBJECTIVE:** 2–6 piece picture puzzles.
**SCOPE:** `PUZZLE` renderer: image split into large pieces (SVG clip), drag/tap-place into silhouette slots, snap tolerance generous, completion animation; same tap-select and keyboard alternatives as matching (shared hook).
**ACCEPTANCE CRITERIA:** Puzzle with 2, 4 and 6 pieces completable by drag, tap and keyboard; image shown fully on completion; no failure state.
**IMPLEMENTATION NOTES:** Reuse DnD abstraction from TKT-052.
**TESTING REQUIREMENTS:** RTL tests per mode; unit tests for piece geometry.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-055
**TICKET TITLE:** Object sorting activity
**EPIC:** 08 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-052

**DESCRIPTION / OBJECTIVE:** Sort items into 2–3 bins (colour, shape, fruit/vegetable, transport type).
**SCOPE:** `SORTING` renderer using the shared DnD/tap abstraction; bins labelled with icon+text+audio; item correctness from `matchGroup`; wrong drop returns item gently.
**ACCEPTANCE CRITERIA:** All items sorted → completion; accessible alternatives work; bin labels not colour-only.
**IMPLEMENTATION NOTES:** Config `{ bins: [...] }` validated by zod.
**TESTING REQUIREMENTS:** RTL tests for modes and completion.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-056
**TICKET TITLE:** Seed activity wiring and renderer integration pass
**EPIC:** 08 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-045…TKT-055

**DESCRIPTION / OBJECTIVE:** Ensure every seeded activity maps to a working renderer and remove any "unsupported" fallbacks.
**SCOPE:** Add/adjust seed activities for matching exercises (letter↔picture, number↔objects, animal↔sound, colour↔object), memory in animals, puzzles/sorting in objects; test iterating **all seeded activities** through the registry; remove temporary unsupported-type skip UI from TKT-043.
**ACCEPTANCE CRITERIA:** Test proves every activity type in the DB has a renderer; every lesson contains ≥ 1 flashcard-type and ≥ 1 game activity; no placeholder screens remain.
**IMPLEMENTATION NOTES:** Update CONTENT_GUIDE.md.
**TESTING REQUIREMENTS:** Registry coverage test; seed counts test.
**DEFINITION OF DONE:** Standard DoD.
