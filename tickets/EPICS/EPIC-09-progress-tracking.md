# EPIC 09 — Progress Tracking (Milestone 6)

Standard DoD: see [../README.md](../README.md).

---

**TICKET ID:** TKT-057
**TICKET TITLE:** Activity attempt API with server-side scoring
**EPIC:** 09 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-036, TKT-032

**DESCRIPTION / OBJECTIVE:** Record and score attempts on the server (ADR-007).
**SCOPE:** `progress` module: `POST /children/:childId/attempts` (start; activity must be published and age-appropriate), `POST …/attempts/:attemptId/complete` (body: per-question outcomes, hints, retries); server validates answers against stored data, rejects answers for unknown questions, computes stars (3 = no hints/few retries, 2 = hints used, 1 = completed otherwise), idempotent completion (second call returns same result), abandoned attempts expire; stars never accepted from client.
**IMPLEMENTATION NOTES:** Stars rule in one pure function with tests; document formula in API_DOCUMENTATION.md. Transaction wraps attempt completion + progress upsert (TKT-058) + reward evaluation (TKT-061 hook, no-op until then).
**ACCEPTANCE CRITERIA:** Attempts persisted with correct stars; tampered payloads (fake stars, foreign activity, other child) rejected; double-complete idempotent; cross-parent access 404.
**TESTING REQUIREMENTS:** Unit (star calculator, validation); integration (flows, tampering, idempotency, isolation).
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md updated.

---

**TICKET ID:** TKT-058
**TICKET TITLE:** Lesson progress aggregation and progress read API
**EPIC:** 09 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-057

**DESCRIPTION / OBJECTIVE:** Maintain `Progress` rows and expose them.
**SCOPE:** On attempt completion upsert `Progress` (IN_PROGRESS → COMPLETED when every published activity in the lesson has a completed attempt; `bestStars` = rounded average of best per-activity stars, never decreasing; `completedAt` set once); `GET /children/:childId/progress` (per category and lesson); wire into content API overlay (TKT-035); concurrency-safe via unique constraint + transaction.
**IMPLEMENTATION NOTES:** Aggregation logic is a pure, tested function; replays only improve.
**ACCEPTANCE CRITERIA:** Completing all activities completes the lesson; replays never reduce stars; concurrent completions don't duplicate rows; endpoint returns correct counts.
**TESTING REQUIREMENTS:** Unit (aggregation); integration (lesson completion, replay, concurrency).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-059
**TICKET TITLE:** Connect lesson player to attempts and progress
**EPIC:** 09 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-058, TKT-043, TKT-051

**DESCRIPTION / OBJECTIVE:** Real persistence from the UI.
**NOTE (delight and adaptive learning, added 2026-11-16):** When the adaptive session plan exists (TKT-095), the lesson player is wrapped by the adaptive play session (TKT-097); keep this player usable on its own as the fallback.
**SCOPE:** Player starts an attempt per activity and submits results on completion; completion screen shows server-confirmed stars; failures show a friendly retry (child) without losing local state; dashboard tiles refresh via query invalidation; stale/abandoned attempt handling.
**IMPLEMENTATION NOTES:** Never show raw errors to the child; offer "Try again" or "Keep playing" paths.
**ACCEPTANCE CRITERIA:** Completing an activity creates a DB attempt (verified in integration/e2e); stars shown match server; dashboard progress updates; network failure recoverable.
**TESTING REQUIREMENTS:** RTL tests with mocked API (success/failure); Playwright coverage in TKT-074.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-060
**TICKET TITLE:** Break reminder (parent-set, calm nudge)
**EPIC:** 09 · **PRIORITY:** P2 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-043, TKT-025, TKT-031

**DESCRIPTION / OBJECTIVE:** Discourage excessive screen time without pressure (FR-R5).
**SCOPE:** Client-side play-time tracker (in memory, resets on leaving child mode) comparing against `breakReminderMinutes` from the parent profile; after the threshold, at the next activity boundary show a calm "Time for a rest" overlay with Pip; only the parent gate continues play (or exits); nothing is stored server-side.
**IMPLEMENTATION NOTES:** Never interrupt mid-activity. Disabled when setting is null.
**ACCEPTANCE CRITERIA:** Reminder appears at the next boundary after N minutes; parent gate resumes; setting off disables it; no punitive visuals.
**TESTING REQUIREMENTS:** Unit tests with fake timers; RTL overlay tests.
**DEFINITION OF DONE:** Standard DoD.
