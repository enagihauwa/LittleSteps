# EPIC 11 — Parent Dashboard (Milestone 7)

Standard DoD: see [../README.md](../README.md). Wording must stay descriptive, never diagnostic.

---

**TICKET ID:** TKT-064
**TICKET TITLE:** Dashboard summary API
**EPIC:** 11 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-058, TKT-062

**DESCRIPTION / OBJECTIVE:** Aggregated metrics for one child.
**SCOPE:** `dashboard` module; `GET /children/:childId/dashboard/summary`: total stars, lessons completed/total, categories explored (≥ 1 attempt) with per-category completion, rewards earned, last played date, completed lesson list; efficient aggregate queries.
**IMPLEMENTATION NOTES:** Uses indexes from schema; avoids N+1.
**ACCEPTANCE CRITERIA:** Values equal ground truth from seeded scenarios; empty child returns zeros not errors; cross-parent 404.
**TESTING REQUIREMENTS:** Integration with scenario fixtures; isolation.
**DEFINITION OF DONE:** Standard DoD + API docs.

---

**TICKET ID:** TKT-065
**TICKET TITLE:** Activity history and practice suggestions API
**EPIC:** 11 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-064

**DESCRIPTION / OBJECTIVE:** History and transparent practice suggestions.
**NOTE (delight and adaptive learning, added 2026-11-16):** Practice suggestions can use the adaptive learning skill data (TKT-094) once it exists, in friendly words (new, practising, going well); never raw numbers or comparisons.
**SCOPE:** `GET …/dashboard/history` (paginated, newest first: date, category, lesson, activity, stars); `GET …/dashboard/practice`: rule-based suggestions — category/lesson with ≥ 3 attempts and high average retries/hints, or lessons started but not completed, or categories not yet tried; each suggestion includes `reason` text in neutral wording and `basedOn` data; returns empty list when data is insufficient (< 3 attempts overall); fixed disclaimer string included.
**IMPLEMENTATION NOTES:** Thresholds as named constants with docs. No developmental claims.
**ACCEPTANCE CRITERIA:** Pagination correct; suggestions reproducible from fixtures; insufficient data → none; wording passes banned-claims test (no "delay", "behind", "weak").
**TESTING REQUIREMENTS:** Unit (rule engine); integration (pagination, rules, isolation).
**DEFINITION OF DONE:** Standard DoD + API docs.

---

**TICKET ID:** TKT-066
**TICKET TITLE:** Parent dashboard overview page
**EPIC:** 11 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-064, TKT-016, TKT-033

**DESCRIPTION / OBJECTIVE:** The parent's landing page.
**NOTE (from TKT-017):** TKT-017 added a placeholder `/dashboard` page (app/(parent)/dashboard/page.tsx); replace it.
**SCOPE:** `/dashboard`: child selector (remembered per browser via localStorage, try/catch), summary cards (stars, lessons, categories, badges), per-category progress bars, last-played line, empty state for no activity, links to report/history; charts (if any) follow the dataviz skill guidance for accessibility with text alternatives.
**IMPLEMENTATION NOTES:** Parent theme, not child theme; table/list alternatives for any chart.
**ACCEPTANCE CRITERIA:** Shows real API data per child; switching children updates data; empty and loading states exist; accessible.
**TESTING REQUIREMENTS:** RTL tests (loading, data, empty, switch); axe.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-067
**TICKET TITLE:** Progress report page
**EPIC:** 11 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-066

**DESCRIPTION / OBJECTIVE:** Detailed completed-lessons and rewards view.
**SCOPE:** `/dashboard/[childId]/report`: lessons by category with status and stars, categories explored, rewards earned with dates, print-friendly stylesheet.
**IMPLEMENTATION NOTES:** Uses summary + progress endpoints; no new API.
**ACCEPTANCE CRITERIA:** Report matches API data; prints cleanly; keyboard accessible.
**TESTING REQUIREMENTS:** RTL tests; axe.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-068
**TICKET TITLE:** Activity history and practice panel UI
**EPIC:** 11 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-065, TKT-066

**DESCRIPTION / OBJECTIVE:** History list and "could use more practice" panel.
**SCOPE:** `/dashboard/[childId]/history` paginated table (cards on mobile); practice panel on overview with reasons and non-diagnostic disclaimer; empty states.
**IMPLEMENTATION NOTES:** Panel title neutral ("Ideas for more practice").
**ACCEPTANCE CRITERIA:** Pagination works; suggestions display reasons and disclaimer; panel hidden when no suggestions.
**TESTING REQUIREMENTS:** RTL tests; axe.
**DEFINITION OF DONE:** Standard DoD.
