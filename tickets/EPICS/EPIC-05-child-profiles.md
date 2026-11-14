# EPIC 05 — Child Profiles (Milestone 3)

Standard DoD: see [../README.md](../README.md).

---

**TICKET ID:** TKT-032
**TICKET TITLE:** Child profile API with ownership enforcement
**EPIC:** 05 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-024, TKT-011

**DESCRIPTION / OBJECTIVE:** CRUD for child profiles with strict parent isolation.
**SCOPE:** `children` module: `GET/POST /children`, `GET/PATCH/DELETE /children/:childId`; DTO validation (nickname 1–20 trimmed, ageGroup enum, avatarKey from shared list); max 6 per parent; unique nickname per parent (409); deletion requires password; reusable `ChildOwnershipGuard`/`assertOwned` returning 404 for other parents' children; start the isolation test suite (helper used by later tickets).
**IMPLEMENTATION NOTES:** No fields beyond nickname/age/avatar. Ownership check helper is the only way other modules load a child.
**ACCEPTANCE CRITERIA:** Parent A cannot read/update/delete parent B's child (404); limit enforced; delete cascades; wrong password blocks delete.
**TESTING REQUIREMENTS:** Unit; integration including cross-parent matrix for every route; cascade verification.
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md updated.

---

**TICKET ID:** TKT-033
**TICKET TITLE:** Child profile management UI
**EPIC:** 05 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-032, TKT-016, TKT-029

**DESCRIPTION / OBJECTIVE:** Parents manage profiles in the web app.
**SCOPE:** `/children` list with cards (avatar, nickname, age group, "Start playing" button), create/edit dialog with avatar picker (fixed illustrated avatars, keyboard accessible), delete confirmation with password, empty state and onboarding after registration, limit message at 6.
**IMPLEMENTATION NOTES:** Avatar artwork: original SVG set (≈ 10).
**ACCEPTANCE CRITERIA:** Create/edit/delete work end-to-end; validation errors inline; list updates without reload; onboarding appears for parents with zero children.
**TESTING REQUIREMENTS:** RTL tests (create/edit/delete, validation, limit); axe.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-034
**TICKET TITLE:** Child mode entry, active-child context and parent gate
**EPIC:** 05 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-033, TKT-017, TKT-018

**DESCRIPTION / OBJECTIVE:** Safe hand-off from parent to child and back (ADR-003).
**SCOPE:** `/play/[childId]` route group entry; `ActiveChildProvider` verifying the child via API (404 → redirect); child layout shows no account info; "grown-ups" icon → `ParentGate` (arithmetic challenge + press-and-hold `GateButton`, accessible alternative described) → parent area; calm-mode toggle reachable behind the gate; documented limitation in SECURITY.md.
**IMPLEMENTATION NOTES:** The calm-mode toggle behind the gate calls `useMotionPreference().setCalmMode` (TKT-018). Gate difficulty suits adults, not 2–5 year-olds; no data stored client-side except calm-mode preference.
**ACCEPTANCE CRITERIA:** Selecting a profile opens child home placeholder; direct navigation to another parent's childId shows not-found; gate blocks exit until solved; gate keyboard/screen-reader operable.
**TESTING REQUIREMENTS:** RTL tests (gate pass/fail, redirects); unit tests for challenge generation.
**DEFINITION OF DONE:** Standard DoD.
