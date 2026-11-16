# EPIC 12 — Privacy and Child Safety (Milestones 3–8)

Standard DoD: see [../README.md](../README.md). Planning documents here are engineering work, not legal advice.

---

**TICKET ID:** TKT-069
**TICKET TITLE:** Privacy notice and terms pages
**EPIC:** 12 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-017, TKT-027

**DESCRIPTION / OBJECTIVE:** Plain-language notices reachable before registration.
**SCOPE:** `/privacy` and `/terms` pages (draft content describing data collected, purposes, parental consent, retention, rights, contact, no ads/tracking, hosting location); version constants matching TKT-027; footer links; "draft — pending legal review" marker in docs (not in UI) and tracked as a launch blocker.
**IMPLEMENTATION NOTES:** Contact email placeholder must be set via config before launch (blocker item in TKT-088).
**ACCEPTANCE CRITERIA:** Pages accessible without login; consistent with actual data model; version string matches `GET /consent/current`.
**TESTING REQUIREMENTS:** RTL tests; a unit test that policy versions match between web and API.
**DEFINITION OF DONE:** Standard DoD + SECURITY.md consistent.

---

**TICKET ID:** TKT-070
**TICKET TITLE:** Data export and deletion verification
**EPIC:** 12 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-058, TKT-062, TKT-031

**DESCRIPTION / OBJECTIVE:** Parent access and erasure rights.
**NOTE (delight and adaptive learning, added 2026-11-16):** Export and deletion must also cover the adaptive learning data (SkillMastery, TKT-094).
**SCOPE:** `GET /me/export` and `GET /children/:childId/export` (password re-auth required; JSON of profile, progress, attempts, rewards, consents), UI buttons in settings/children pages; automated test that deleting a child/parent leaves zero rows in all related tables.
**IMPLEMENTATION NOTES:** Rate limit; `Cache-Control: no-store`; no tokens/hashes in export.
**ACCEPTANCE CRITERIA:** Export contains all and only that parent's data; deletion verified table-by-table.
**TESTING REQUIREMENTS:** Integration (export content, isolation, deletion completeness).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-071
**TICKET TITLE:** CSP, security headers and external-link guard
**EPIC:** 12 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-017, TKT-013

**DESCRIPTION / OBJECTIVE:** Technically prevent child exposure to external content.
**NOTE (delight and adaptive learning, added 2026-11-16):** Animation and 3D must not weaken the CSP: no `unsafe-eval`; allow `wasm-unsafe-eval` only if the chosen Lottie player needs it and the owner has agreed (see TKT-090). Check WebGL and canvas work under the final policy.
**SCOPE:** Next.js security headers: CSP (`default-src 'self'`, no third-party origins, nonce-based scripts as feasible, `frame-ancestors 'none'`), `Referrer-Policy`, `X-Content-Type-Options`, `Permissions-Policy` (camera/mic/geolocation denied); ESLint rule/test failing on external `href`/`window.open`/`<iframe>` within child routes; Playwright check for CSP violations deferred to TKT-075.
**IMPLEMENTATION NOTES:** Next dev needs relaxed CSP; production strict. Document the difference.
**ACCEPTANCE CRITERIA:** Production build serves strict headers; lint fails on an external link added to child code (verified); no console CSP violations on core pages.
**TESTING REQUIREMENTS:** Unit test for header config; lint-rule test.
**DEFINITION OF DONE:** Standard DoD + SECURITY.md updated.

---

**TICKET ID:** TKT-072
**TICKET TITLE:** DPIA and NDPA compliance checklist
**EPIC:** 12 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-069

**DESCRIPTION / OBJECTIVE:** Documented data-protection impact assessment for legal review.
**NOTE (delight and adaptive learning, added 2026-11-16):** Include the adaptive learning engine in the DPIA: new child learning data (SkillMastery), purpose, minimisation, retention, parent controls (TKT-098), no profiling beyond learning, no third parties.
**SCOPE:** `docs/DPIA.md` (data inventory, flows, purposes, lawful basis, risks, mitigations, retention, processors/hosting, cross-border transfer, rights handling, breach procedure) and `docs/NDPA_CHECKLIST.md` mapped to implemented controls with gaps flagged for counsel.
**IMPLEMENTATION NOTES:** Must reflect the shipped system, not the plan; update after TKT-081.
**ACCEPTANCE CRITERIA:** Documents complete, consistent with schema and SECURITY.md, open legal questions listed explicitly.
**TESTING REQUIREMENTS:** Peer review checklist (no automated tests).
**DEFINITION OF DONE:** Standard DoD.
