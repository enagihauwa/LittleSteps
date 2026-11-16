# EPIC 10 — Rewards (Milestone 6)

Standard DoD: see [../README.md](../README.md). Constraints: no streaks, no loss, no pressure (ADR-010).

---

**TICKET ID:** TKT-061
**TICKET TITLE:** Reward catalogue seed and award engine
**EPIC:** 10 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-058

**DESCRIPTION / OBJECTIVE:** Server-side badge rules, evaluated when progress changes.
**SCOPE:** `rewards` module; seed ~10 rewards (first lesson, 5/10/25 lessons, each category complete ×5, all-categories explorer, perfect activity); rule evaluator per `RewardRule` with `ruleParams`; `evaluate(childId, tx)` called inside the attempt-completion transaction; idempotent insert via `(childId, rewardId)` unique constraint (handle P2002); returns newly awarded rewards.
**IMPLEMENTATION NOTES:** Add rule types by extending an evaluator map (open/closed). No time-based rules.
**ACCEPTANCE CRITERIA:** Each rule triggers exactly once at the right moment; concurrent completions award once; inactive rewards ignored.
**TESTING REQUIREMENTS:** Unit per rule; integration (multi-step scenarios, concurrency).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-062
**TICKET TITLE:** Rewards API and attempt response integration
**EPIC:** 10 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-061

**DESCRIPTION / OBJECTIVE:** Expose rewards to the client.
**SCOPE:** `GET /children/:childId/rewards` (catalogue with `earnedAt` or null); attempt completion response includes `newRewards[]`; ownership enforced.
**IMPLEMENTATION NOTES:** Locked badges show a silhouette and neutral hint text in UI, not "you failed".
**ACCEPTANCE CRITERIA:** Endpoint returns catalogue with earned state; `newRewards` present exactly once; cross-parent 404.
**TESTING REQUIREMENTS:** Integration tests incl. isolation.
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md updated.

---

**TICKET ID:** TKT-063
**TICKET TITLE:** Celebration animations and rewards shelf UI
**EPIC:** 10 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-062, TKT-059, TKT-015, TKT-092

**DESCRIPTION / OBJECTIVE:** Make rewards joyful and calm.
**NOTE (delight and adaptive learning, added 2026-11-16):** Celebrations and the rewards shelf reuse the delight kit (TKT-092): celebration level 3, Lottie sparkles and an optional 3D collectible badge (TKT-091). Rewards shelf depends on TKT-092.
**SCOPE:** `CelebrationOverlay` (stars burst on completion, badge reveal modal with badge art and spoken congratulation); rewards shelf page `/play/[childId]/rewards` and home preview; original badge SVG art (~10 badges); reduced-motion version (static glow); star counter animation.
**IMPLEMENTATION NOTES:** Celebrations ≤ 2 s, dismissable by tap, no flashing > 3 Hz.
**ACCEPTANCE CRITERIA:** Finishing an activity shows stars; newly earned badge shows once with art; shelf lists earned and locked badges; reduced-motion respected.
**TESTING REQUIREMENTS:** RTL tests (overlay triggered by response; reduced motion); axe; manual check of animation timing.
**DEFINITION OF DONE:** Standard DoD.
