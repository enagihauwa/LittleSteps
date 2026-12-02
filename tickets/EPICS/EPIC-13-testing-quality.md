# EPIC 13 — Testing and Quality (Milestone 8)

Standard DoD: see [../README.md](../README.md). Unit/integration tests are written _within_ feature tickets; this epic adds cross-cutting E2E, audits and reviews.

---

**TICKET ID:** TKT-073
**TICKET TITLE:** Playwright setup and E2E environment
**EPIC:** 13 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-029, TKT-012

**DESCRIPTION / OBJECTIVE:** Reproducible browser tests against a real API and DB.
**SCOPE:** `e2e` workspace with Playwright (Chromium, WebKit, mobile viewport projects), global setup (migrate + seed e2e DB, start API/web), fixtures for registered parent and child, mailer access (Mailpit API) for reset tests, trace/screenshot on failure, CI job.
**IMPLEMENTATION NOTES:** E2E DB distinct from dev/test DBs.
**ACCEPTANCE CRITERIA:** A smoke test (load landing, register) passes locally and in CI configuration; failures produce traces.
**TESTING REQUIREMENTS:** The smoke test itself.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-074
**TICKET TITLE:** E2E — complete parent and child journey
**EPIC:** 13 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-073, TKT-059, TKT-063, TKT-067

**DESCRIPTION / OBJECTIVE:** Prove the eight critical journeys.
**SCOPE:** One spec covering: register → login → create child → open child dashboard → complete an alphabet lesson → progress recorded (verified via UI and API) → reward earned (first-lesson badge) → parent views progress report.
**IMPLEMENTATION NOTES:** Uses real seeded alphabet lesson 1 via tap and drag.
**ACCEPTANCE CRITERIA:** Spec passes on Chromium and WebKit mobile/desktop projects, no flakiness over 5 consecutive runs.
**TESTING REQUIREMENTS:** The spec; stability runs recorded.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-075
**TICKET TITLE:** E2E — edge cases, error states and games
**EPIC:** 13 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-074, TKT-056, TKT-071

**DESCRIPTION / OBJECTIVE:** Cover failure paths and each game type.
**SCOPE:** Duplicate email, invalid inputs, wrong password and lockout/429, expired session and refresh, password reset via Mailpit, child limit (6), cross-parent URL access, API outage state in child UI, parent gate, break reminder, each game type completable by drag/tap/keyboard, CSP console violations = 0, reduced-motion emulation.
**IMPLEMENTATION NOTES:** Organise specs by feature.
**ACCEPTANCE CRITERIA:** All listed scenarios automated and passing.
**TESTING REQUIREMENTS:** The specs.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-076
**TICKET TITLE:** Authorisation and tenant-isolation test suite
**EPIC:** 13 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-065, TKT-070

**DESCRIPTION / OBJECTIVE:** Systematic proof that no endpoint leaks cross-parent data.
**SCOPE:** Matrix test enumerating every route (from OpenAPI) and asserting: unauthenticated → 401 unless `@Public`; parent B accessing parent A's child resources → 404; mutation endpoints reject missing `X-LS-Client`; no public route returns child data; fails when a new route lacks an isolation case.
**IMPLEMENTATION NOTES:** Builds on TKT-024 route coverage and TKT-032 helper.
**ACCEPTANCE CRITERIA:** Suite passes; deliberately broken ownership check in a scratch branch makes it fail (verified once).
**TESTING REQUIREMENTS:** The suite.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-077
**TICKET TITLE:** Accessibility audit and fixes
**EPIC:** 13 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-075

**DESCRIPTION / OBJECTIVE:** Verify NFR-3.
**NOTE (delight and adaptive learning, added 2026-11-16):** Include the new motion, animation and 3D screens: calm mode, keyboard control of 3D scenes, text alternatives, and the photosensitivity checklist (TKT-099).
**SCOPE:** axe-playwright scan of every route/state; manual keyboard pass and screen-reader spot checks (NVDA on Windows if available); reduced-motion verification; contrast verification; fix findings; `docs/ACCESSIBILITY.md` with results and known gaps.
**IMPLEMENTATION NOTES:** Record limits of automated checks honestly.
**ACCEPTANCE CRITERIA:** Zero axe violations (serious/critical) across scanned routes; keyboard-only completion of core journeys; findings and remaining gaps documented.
**TESTING REQUIREMENTS:** Automated axe suite added to e2e.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-078
**TICKET TITLE:** Responsive layout checks
**EPIC:** 13 · **PRIORITY:** P2 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-075

**DESCRIPTION / OBJECTIVE:** Verify layouts across devices.
**SCOPE:** Playwright projects at 360×640, 390×844, 768×1024, 1024×768, 1440×900; assertions for no horizontal scroll, tap targets ≥ 48 px in child UI, no overlapping controls on key screens; screenshots reviewed.
**ACCEPTANCE CRITERIA:** Automated assertions pass; layout defects fixed or ticketed.
**IMPLEMENTATION NOTES:** Real-device checks listed as a manual checklist.
**TESTING REQUIREMENTS:** The specs.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-079
**TICKET TITLE:** Performance checks
**EPIC:** 13 · **PRIORITY:** P2 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-075

**DESCRIPTION / OBJECTIVE:** Validate NFR-4.
**NOTE (delight and adaptive learning, added 2026-11-16):** Performance checks must include the animation and 3D budgets; the detailed work is TKT-099.
**SCOPE:** Lighthouse CI (mobile profile) for landing, child home, lesson; bundle size report per route; API read-endpoint timing under light load (autocannon/k6 locally); DB query review (`EXPLAIN` on dashboard queries); lazy-load heavy game code; report in `docs/PERFORMANCE.md`.
**ACCEPTANCE CRITERIA:** Targets in NFR-4 met or deviations documented with follow-up tickets.
**IMPLEMENTATION NOTES:** Measure, don't guess.
**TESTING REQUIREMENTS:** The measurement scripts.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-080
**TICKET TITLE:** Security review
**EPIC:** 13 · **PRIORITY:** P0 · **STATUS:** BLOCKED · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-076, TKT-071

**DESCRIPTION / OBJECTIVE:** Pre-launch security assessment.
**SCOPE:** OWASP ASVS L1 checklist walk-through; auth/session/cookie review; dependency audit (`pnpm audit`) and fixes; secret scan across history; rate-limit verification; header scan; error leakage review; injection and XSS review; run the `/security-review` skill; findings table in `docs/SECURITY_REVIEW.md`.
**ACCEPTANCE CRITERIA:** No open critical/high findings; medium findings fixed or accepted with rationale.
**IMPLEMENTATION NOTES:** Fixes become small tickets if large.
**TESTING REQUIREMENTS:** Regression tests for each fix.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-081
**TICKET TITLE:** Privacy review
**EPIC:** 13 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-070, TKT-072

**DESCRIPTION / OBJECTIVE:** Verify privacy claims match behaviour.
**SCOPE:** Inspect network traffic (no third parties), cookies and storage inventory, logs for PII, DB fields vs notice, export/deletion behaviour, child UI for external links/tracking; update DPIA; list items requiring counsel.
**ACCEPTANCE CRITERIA:** Notice, DPIA and implementation agree; inventory documented; gaps ticketed.
**IMPLEMENTATION NOTES:** Evidence captured in `docs/PRIVACY_REVIEW.md`.
**TESTING REQUIREMENTS:** Playwright assertion that all requests are same-origin in child flows.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-101
**TICKET TITLE:** Badge celebration fits small phones without scrolling
**EPIC:** 13 · **PRIORITY:** P2 · **STATUS:** DONE · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-078

**DESCRIPTION / OBJECTIVE:** At 360×640 the badge celebration is about 770 px tall: it scrolls to the focused button, so the title is above the window and "See my badges" below it (found in TKT-078; everything can be reached).
**SCOPE:** Smaller art and spacing, or a side-by-side button row, on short screens.
**ACCEPTANCE CRITERIA:** Title, badge and all buttons visible at 360×640 without scrolling; a layout check asserts it.
**IMPLEMENTATION NOTES:** Check the break reminder screen at the same time.
**TESTING REQUIREMENTS:** The layout check.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-102
**TICKET TITLE:** Child screens show their content and answer taps sooner
**EPIC:** 13 · **PRIORITY:** P1 · **STATUS:** DONE (accepted by the owner, 2 December 2026, with the targets partly met) · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-079

**DESCRIPTION / OBJECTIVE:** NFR-4 is missed (found in TKT-079): LCP 4.3 to 6.8 s against 2.5 s, tap response up to 360 ms against 100 ms, on a simulated mid-range phone.
**SCOPE:** Shorten the chain of requests before the main content (render or prefetch the child and content with the page), make sure entrance effects do not delay it, and find what keeps the main thread busy on a tap.
**ACCEPTANCE CRITERIA:** Child home and lesson LCP at most 2.5 s and taps at most 100 ms in the measurements, or an agreed new target.
**IMPLEMENTATION NOTES:** Measure before and after with the scripts in `e2e/perf/`; see docs/PERFORMANCE.md.
**TESTING REQUIREMENTS:** The measurements, and the existing browser tests.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-103
**TICKET TITLE:** Smaller JavaScript on child screens
**EPIC:** 13 · **PRIORITY:** P2 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-079

**DESCRIPTION / OBJECTIVE:** Child routes need 258 to 264 KB gzip against a 200 KB target (TKT-079); the framework alone is about 150 to 160 KB.
**SCOPE:** Load only the animation features used (framer-motion), keep the validation library out of child pages where possible, review what every page shares.
**ACCEPTANCE CRITERIA:** Child routes within 200 KB, or the budget in NFR-4 revised with the owner.
**IMPLEMENTATION NOTES:** Measure before and after with the scripts in `e2e/perf/`; see docs/PERFORMANCE.md.
**TESTING REQUIREMENTS:** The measurements, and the existing browser tests.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-104
**TICKET TITLE:** Security review follow-ups
**EPIC:** 13 · **PRIORITY:** P2 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-080

**DESCRIPTION / OBJECTIVE:** Close the low findings of docs/SECURITY_REVIEW.md (F-07, F-08, F-11, F-12, F-14, F-15, F-16).
**SCOPE:** Upgrade or override the flagged packages (with the development servers stopped); email on password change and reset; consider a breached-password check (needs the owner's approval if it calls an outside service); generic message for a bad request body and no values in logged database errors; development API on this computer only; pin CI actions to commits and decide whether the audit should fail the build.
**ACCEPTANCE CRITERIA:** Each finding fixed or accepted with a reason in the review.
**IMPLEMENTATION NOTES:** Split if large.
**TESTING REQUIREMENTS:** A regression test for each code change.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-105
**TICKET TITLE:** Privacy gaps found in review
**EPIC:** 13 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-081, TKT-082

**DESCRIPTION / OBJECTIVE:** Close the gaps listed in docs/PRIVACY_REVIEW.md before real families use the app.
**SCOPE:** Re-consent on a new notice version; change of email address; deletion of long-inactive accounts; retention for logs and backups; real contact address, hosting location and controller; notice wording for host access logs and the export; server error details in logs.
**ACCEPTANCE CRITERIA:** Each gap built, or accepted by the owner with counsel's view recorded.
**IMPLEMENTATION NOTES:** Split when planned. Notice changes need a new `POLICY_VERSIONS` entry and the owner's approval.
**TESTING REQUIREMENTS:** Tests for each behaviour added.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-106
**TICKET TITLE:** A tap is sometimes lost in the sorting game on Safari's engine
**EPIC:** 13 · **PRIORITY:** P2 · **STATUS:** DONE · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-056

**DESCRIPTION / OBJECTIVE:** In WebKit, the browser test "SORTING can be completed by tap" now and then loses a tap on an item, so the next tap selects an empty box (found in TKT-102; it happens without that change too: 1 failure in 20 runs). Related, unconfirmed: matching and puzzle tiles reported "not stable" on WebKit (TKT-078, TKT-102).
**SCOPE:** Find why the tap is not registered (layout moving as items leave, drag detection) and fix it; check on a real iPhone or iPad.
**ACCEPTANCE CRITERIA:** 50 repeats in a row pass on WebKit; a child's tap is never ignored.
**IMPLEMENTATION NOTES:** A person can recover by tapping the item again.
**TESTING REQUIREMENTS:** The repeated browser test.
**DEFINITION OF DONE:** Standard DoD.
