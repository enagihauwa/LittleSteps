# EPIC 06 — Learning Content and Child Dashboard (Milestone 4)

Standard DoD: see [../README.md](../README.md). Content tickets deliver _real_ seed content (not lorem ipsum); the dev demo parent is the only mock data.

---

**TICKET ID:** TKT-035
**TICKET TITLE:** Content read API (categories and lessons)
**EPIC:** 06 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-032, TKT-011

**DESCRIPTION / OBJECTIVE:** Serve published categories and lessons filtered for a child with progress overlay.
**SCOPE:** `categories` and `lessons` modules; `GET /children/:childId/categories`, `/categories/:slug/lessons`, `GET /lessons/:lessonId`; filter `isPublished` and `minAgeGroup ≤ child.ageGroup`; response includes lesson status/best stars and category completion counts (progress rows may be empty until TKT-057); caching headers for content shape (private).
**IMPLEMENTATION NOTES:** Ownership via TKT-032 helper. DTOs documented in Swagger.
**ACCEPTANCE CRITERIA:** Only published, age-appropriate content returned in sort order; other parents' children → 404; unpublished lessons never returned.
**TESTING REQUIREMENTS:** Unit (filtering); integration (age filter, unpublished, ownership).
**DEFINITION OF DONE:** Standard DoD + API_DOCUMENTATION.md updated.

---

**TICKET ID:** TKT-036
**TICKET TITLE:** Activity content API and content authoring conventions
**EPIC:** 06 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-035

**DESCRIPTION / OBJECTIVE:** Deliver full activity payloads and define how content is authored and validated.
**SCOPE:** `activities` module; `GET /activities/:activityId` (ordered questions/options, `config`); seed-data format (typed TS in `prisma/seed-data/`) with a zod schema per `ActivityType` config; asset manifest listing allowed media keys; seed validation fails on unknown keys or missing alt text/caption; `docs/CONTENT_GUIDE.md` for authors; ADR-007 behaviour (payload includes correctness for instant feedback).
**IMPLEMENTATION NOTES:** No arbitrary URLs in content; keys only. Media files must be same-origin.
**ACCEPTANCE CRITERIA:** Activity payload matches documented shape per type; seed validation rejects malformed content (tests); guide documents each type's config.
**TESTING REQUIREMENTS:** Unit (config schemas, manifest validation); integration (payload shape, unpublished 404).
**DEFINITION OF DONE:** Standard DoD + CONTENT_GUIDE.md created.

---

**TICKET ID:** TKT-037
**TICKET TITLE:** Seed content — Alphabet
**EPIC:** 06 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-036

**DESCRIPTION / OBJECTIVE:** Complete A–Z content and illustrations.
**SCOPE:** Category + ~9 lessons (3 letters each; Y–Z last): per letter a flashcard (upper/lower, word, e.g. "A is for Apple", audio key/spoken text), picture-recognition and matching activities; original SVG illustrations (or emoji fallbacks documented); idempotent seed (upsert by slug).
**IMPLEMENTATION NOTES:** Choose unambiguous, culturally familiar objects (consider Nigerian-familiar items where natural, e.g. mango, yam alongside apple, ball); avoid ambiguous initial sounds (e.g. "X is for X-ray" explicitly illustrated).
**ACCEPTANCE CRITERIA:** All 26 letters seeded with valid objects and captions; re-running seed does not duplicate; validation passes.
**TESTING REQUIREMENTS:** Seed integration test (counts, idempotency, validation); content lint test (every letter present).
**DEFINITION OF DONE:** Standard DoD + asset licences noted.

---

**TICKET ID:** TKT-038
**TICKET TITLE:** Seed content — Numbers and counting
**EPIC:** 06 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-036

**DESCRIPTION / OBJECTIVE:** Numbers 1–20 content.
**SCOPE:** 4 lessons (1–5, 6–10, 11–15, 16–20): number flashcards with words, COUNTING activities (objects to tap-count), number↔quantity matching, multiple choice; object art.
**IMPLEMENTATION NOTES:** Counting objects arranged to avoid overlap; keep quantity ≤ lesson range.
**ACCEPTANCE CRITERIA:** Every number 1–20 has a flashcard and at least one counting/matching question; seed validates; idempotent.
**TESTING REQUIREMENTS:** Seed integration and content lint tests.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-039
**TICKET TITLE:** Seed content — Colours and shapes
**EPIC:** 06 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-036

**DESCRIPTION / OBJECTIVE:** Colours (red, blue, yellow primary + green, orange, purple) and shapes (circle, square, triangle, rectangle, star, heart).
**SCOPE:** Lessons: primary colours, more colours, basic shapes, shape sorting; flashcards, colour↔object matching, sorting by colour/shape, multiple choice; colour-blind-safe cues (label + pattern/icon, not colour only).
**IMPLEMENTATION NOTES:** Colour values from design tokens.
**ACCEPTANCE CRITERIA:** All listed colours/shapes covered; every colour question includes a non-colour cue (label/audio); seed validates.
**TESTING REQUIREMENTS:** Seed and content lint tests.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-040
**TICKET TITLE:** Seed content — Animals and sounds
**EPIC:** 06 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-036, TKT-019

**DESCRIPTION / OBJECTIVE:** ~12 animals with names and sounds.
**SCOPE:** Lessons: farm, pets, wild; flashcards, animal↔sound matching, memory pairs, picture recognition; licensed sound clips (CC0/own) with licences in `docs/ASSET_LICENSES.md`; text onomatopoeia captions ("Moo") as visual alternative.
**IMPLEMENTATION NOTES:** Blocked on PRD Q1 (sound sources) for final clips; use placeholder-free approach: ship only clips with verified licences, otherwise onomatopoeia + speech synthesis, and record the gap.
**ACCEPTANCE CRITERIA:** Each animal has image, name, caption and sound (clip or documented fallback); licences recorded; seed validates.
**TESTING REQUIREMENTS:** Seed and content lint tests (every `audioKey` resolves in manifest).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-041
**TICKET TITLE:** Seed content — Everyday objects
**EPIC:** 06 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-036

**DESCRIPTION / OBJECTIVE:** Fruits and vegetables, household objects, body parts, transportation.
**SCOPE:** Four lessons (~8 items each) with flashcards, picture recognition, sorting (fruit vs vegetable, land vs air vs water transport), body-part pointing; real illustrations; reward and dashboard categories complete.
**IMPLEMENTATION NOTES:** Body-part imagery must be neutral and age-appropriate (head, hands, feet, eyes, ears, nose, mouth, tummy).
**ACCEPTANCE CRITERIA:** Four lessons complete; sorting groups correct; seed validates.
**TESTING REQUIREMENTS:** Seed and content lint tests.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-042
**TICKET TITLE:** Child dashboard (home) UI
**EPIC:** 06 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-035, TKT-034, TKT-015, TKT-019, TKT-092

**DESCRIPTION / OBJECTIVE:** The child's home screen.
**NOTE (from TKT-017):** TKT-017 added a placeholder `/play` page (app/(child)/play/page.tsx); replace it.
**NOTE (from TKT-019):** mount `SoundToggle` in the child UI and use `AudioButton` for spoken labels; ask the user to check the audio buttons on a real iPhone/iPad (not verified in TKT-019).
**NOTE (delight and adaptive learning, added 2026-11-16):** Use the delight kit (TKT-092): animated category backgrounds, a reactive idle mascot and lively tile transitions, all with calm-mode forms. Child dashboard depends on TKT-092.
**SCOPE:** `/play/[childId]` home: welcome with nickname/avatar and spoken greeting button, category tiles (icon, colour, progress stars), category screen listing lesson tiles with status/stars, rewards shelf preview (data from TKT-062 when available; hidden until then), loading/empty/error states in a child-friendly style, calm entrance animations.
**IMPLEMENTATION NOTES:** Minimal text; large tiles; works portrait/landscape.
**ACCEPTANCE CRITERIA:** Dashboard lists real API content; navigation tile → category → lesson works by touch, mouse and keyboard; progress indicators reflect API data; no external links.
**TESTING REQUIREMENTS:** RTL tests with mocked API; axe; keyboard navigation test.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-043
**TICKET TITLE:** Lesson player shell
**EPIC:** 06 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-036, TKT-042

**DESCRIPTION / OBJECTIVE:** The container that sequences activities.
**SCOPE:** `/play/[childId]/lessons/[lessonId]` player: loads activities, renders via a **renderer registry** keyed by `ActivityType` (unimplemented types show a friendly skip, removed before MVP — tracked), progress dots, Back/Home controls, audio instruction button with visible instruction text, completion screen with stars (data wired in TKT-059), resume position in memory, handling of network failure.
**IMPLEMENTATION NOTES:** Activity renderer contract: `props { activity, onComplete(result), onHint }`. Defines the contract used by EPICS 07/08.
**ACCEPTANCE CRITERIA:** Player steps through activities in order and shows completion screen; exit returns to the category; renderer registry documented; unknown type fails gracefully.
**TESTING REQUIREMENTS:** RTL tests with stub renderers (sequence, completion, error state).
**DEFINITION OF DONE:** Standard DoD.
