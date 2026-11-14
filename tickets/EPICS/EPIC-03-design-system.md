# EPIC 03 — Design System and UI Foundation (Milestone 2)

Goal: a scaffolded web app with two distinct visual treatments, reusable components, audio and API plumbing. Standard DoD: see [../README.md](../README.md). Reference: [DESIGN_SYSTEM.md](../../docs/DESIGN_SYSTEM.md).

---

**TICKET ID:** TKT-013
**TICKET TITLE:** Scaffold Next.js app with Tailwind CSS and Vitest
**EPIC:** 03 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-002, TKT-003, TKT-006

**DESCRIPTION / OBJECTIVE:** Create `apps/web` (App Router, TypeScript strict) ready for development and testing.
**SCOPE:** Next.js (current stable, pinned), Tailwind CSS, Framer Motion, ESLint (next config merged with root), Vitest + React Testing Library + jest-dom, path aliases, folder structure from ARCHITECTURE.md, `/api/*` rewrite to API (ADR-002), env handling (`NEXT_PUBLIC_*` only for non-secrets).
**IMPLEMENTATION NOTES:** Route groups `(marketing)`, `(auth)`, `(parent)`, `(child)` created with placeholder layouts only (replaced in TKT-017). No analytics or third-party scripts.
**ACCEPTANCE CRITERIA:** `pnpm --filter web dev` serves a page; `build`, `lint`, `typecheck`, `test` pass; rewrite proxies `/api/v1/health` to the API when running.
**TESTING REQUIREMENTS:** Smoke component test; manual check of the rewrite.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-014
**TICKET TITLE:** Design tokens, themes and typography
**EPIC:** 03 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-013

**DESCRIPTION / OBJECTIVE:** Implement colour, type, spacing, radius, shadow tokens for child and parent themes.
**SCOPE:** Tailwind theme extension and CSS variables; child/parent theme scopes applied by route group; self-hosted fonts via `next/font` (finalise choices); contrast validation script/test for all documented text/background pairs; update DESIGN_SYSTEM.md with final values.
**IMPLEMENTATION NOTES:** Tokens in `styles/tokens.css` and `tailwind.config`. Category colours as tokens.
**ACCEPTANCE CRITERIA:** All declared pairs pass AA (automated check); child and parent layouts visibly differ; no hard-coded hex values outside token files (lint rule or grep check).
**TESTING REQUIREMENTS:** Unit test computing contrast ratios for token pairs.
**DEFINITION OF DONE:** Standard DoD + DESIGN_SYSTEM.md finalised.

---

**TICKET ID:** TKT-015
**TICKET TITLE:** Child UI primitives (BigButton, TileCard, StarMeter, ProgressDots, Mascot)
**EPIC:** 03 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-014, TKT-018

**DESCRIPTION / OBJECTIVE:** Reusable, accessible child-facing components.
**SCOPE:** Components in `components/ui-child` with variants, sizes (≥ 64 px default), pressed/focus/disabled states, Framer Motion press feedback; `Mascot` SVG (Pip) with expressions; `StarMeter` (0–3 stars) and `ProgressDots`; `GateButton` (press-and-hold) moved to TKT-034.
**IMPLEMENTATION NOTES:** Props typed; label required for icon-only buttons (enforced by types); illustrations are original SVGs in-repo. Style with the TKT-014 **role utilities** only (`bg-brand`, `text-on-brand`, `rounded-control`, `shadow-card`, `min-h-touch`, `font-heading`, category roles such as `bg-cat-alphabet`); no raw colours (a test fails on them). Wrap child screens in `data-theme="child"`.
**ACCEPTANCE CRITERIA:** Each component renders per spec, is keyboard operable with visible focus, has accessible names, hit area ≥ 48 px (default 64 px), and respects reduced motion.
**TESTING REQUIREMENTS:** RTL tests for rendering, interaction, a11y attributes, reduced-motion behaviour.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-016
**TICKET TITLE:** Parent UI primitives (Button, fields, Alert, Card, Dialog, Table, Tabs)
**EPIC:** 03 · **PRIORITY:** P0 · **STATUS:** DONE · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-014

**DESCRIPTION / OBJECTIVE:** Calm, accessible components for forms and dashboards.
**SCOPE:** `components/ui-parent`: Button, TextField, PasswordField (show/hide), Select, Checkbox, Alert, Card, Badge, Dialog (focus trap, Esc), Table, Tabs, EmptyState, Skeleton; `react-hook-form` + zod integration helper.
**IMPLEMENTATION NOTES:** Labels, descriptions and error messages programmatically associated (`aria-describedby`, `aria-invalid`).
**ACCEPTANCE CRITERIA:** Components meet WCAG 2.2 AA behaviour (keyboard, focus, labelling); form errors announced; Dialog traps focus and restores it.
**TESTING REQUIREMENTS:** RTL tests per component including error/disabled states and keyboard use.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-017
**TICKET TITLE:** Layout shells and navigation (marketing, auth, parent, child)
**EPIC:** 03 · **PRIORITY:** P1 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-015, TKT-016

**DESCRIPTION / OBJECTIVE:** Distinct layouts per route group with simple navigation.
**SCOPE:** Marketing/landing page (real content, links to register/login/privacy), auth layout, parent layout (top bar, child selector slot, account menu, responsive nav), child layout (Home/Back, grown-ups icon, no external links), skip links, `not-found` and `error` pages in both themes, page titles.
**IMPLEMENTATION NOTES:** Child layout includes no `<a href>` to external origins; lint rule added in TKT-071. The shell must keep `<main id="main-content">` on every page (skip-link target, enforced by `app/skip-link-target.test.ts`). Also add a favicon/app icon: browsers request `/favicon.ico` on every page load and currently get a 404 (found during the TKT-018 browser check).
**ACCEPTANCE CRITERIA:** All four layouts render at 360 px–1440 px without horizontal scroll; navigation reachable by keyboard; skip link works; 404/error pages are friendly.
**TESTING REQUIREMENTS:** RTL navigation tests; viewport checks (Playwright viewport spot-checks later in TKT-078).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-018
**TICKET TITLE:** Motion and accessibility utilities
**EPIC:** 03 · **PRIORITY:** P1 · **STATUS:** DONE · **ESTIMATED EFFORT:** S · **DEPENDENCIES:** TKT-013

**DESCRIPTION / OBJECTIVE:** One place for motion preferences and a11y helpers.
**SCOPE:** `useMotionPreference` (system `prefers-reduced-motion` + in-app calm mode stored in `localStorage` wrapped in try/catch), shared Framer Motion variants (bounce, wiggle, celebrate) with reduced alternatives, `VisuallyHidden`, `SkipLink`, `useAnnounce` (aria-live), focus-ring utility classes.
**IMPLEMENTATION NOTES:** Calm mode UI toggle placed in child "grown-ups" area and parent settings (wired in TKT-034/031).
**ACCEPTANCE CRITERIA:** Reduced-motion removes translation/scale animations in all shared variants; announcements are readable by screen readers.
**TESTING REQUIREMENTS:** Unit tests with mocked `matchMedia`; RTL tests for announcer.
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-019
**TICKET TITLE:** Audio service and AudioButton (including iOS Safari spike)
**EPIC:** 03 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** L · **DEPENDENCIES:** TKT-015

**DESCRIPTION / OBJECTIVE:** Reliable audio playback with visible alternatives.
**SCOPE:** `AudioService` (play clip by `audioKey` via asset manifest, fall back to `speechSynthesis` for provided text; stop/queue; user-gesture unlock for iOS; mute preference; failure-tolerant); `AudioButton` showing a speaker icon plus visible caption text; asset manifest and `public/audio` conventions; 2–3 licensed sample clips with source/licence recorded in `docs/ASSET_LICENSES.md`; document findings from testing Safari/Chrome behaviour.
**IMPLEMENTATION NOTES:** No third-party audio services. Never autoplay before a user gesture. Record any unresolved device limitations as notes (cannot verify on a physical iOS device without user help).
**ACCEPTANCE CRITERIA:** Tapping `AudioButton` plays the clip or speaks the text; when audio is unavailable or muted the caption still conveys the content and no error appears; overlapping playback is prevented; mute persists.
**TESTING REQUIREMENTS:** Unit tests with mocked `Audio`/`speechSynthesis`; RTL tests for button states.
**DEFINITION OF DONE:** Standard DoD + licences documented.

---

**TICKET ID:** TKT-020
**TICKET TITLE:** Typed API client and TanStack Query setup
**EPIC:** 03 · **PRIORITY:** P0 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-013, TKT-006

**DESCRIPTION / OBJECTIVE:** Decouple UI from raw HTTP.
**SCOPE:** `services/apiClient.ts` (fetch with `credentials: 'include'`, `X-LS-Client` header, JSON parsing, typed `ApiError`, automatic one-time refresh-and-retry on 401 once TKT-023 exists), `QueryClientProvider`, standard error/empty/loading components, query key conventions.
**IMPLEMENTATION NOTES:** Refresh logic gated so concurrent 401s trigger a single refresh. Types come from `packages/shared`.
**ACCEPTANCE CRITERIA:** Client sends cookies and headers; maps error bodies to `ApiError`; retries only idempotent GETs automatically; documented usage.
**TESTING REQUIREMENTS:** Vitest with mocked fetch: success, error mapping, 401 refresh single-flight (stubbed endpoint).
**DEFINITION OF DONE:** Standard DoD.

---

**TICKET ID:** TKT-021
**TICKET TITLE:** Dev component gallery and automated accessibility checks
**EPIC:** 03 · **PRIORITY:** P2 · **STATUS:** BACKLOG · **ESTIMATED EFFORT:** M · **DEPENDENCIES:** TKT-015, TKT-016, TKT-019

**DESCRIPTION / OBJECTIVE:** Visual review surface and a11y regression net for components.
**NOTE (after TKT-015/016):** the gallery already exists with child and parent sections; this ticket extends it and adds the automated accessibility checks.
**SCOPE:** `/dev/gallery` route enabled only in development (404 in production builds), showing all components/states (**started in TKT-015** with the child components and a guard test; this ticket adds the parent components and axe checks and verifies the production build); `vitest-axe` assertions in component tests; documentation of how to add components.
**IMPLEMENTATION NOTES:** Not a Storybook (avoids extra dependency). Guard route with `process.env.NODE_ENV`.
**ACCEPTANCE CRITERIA:** Gallery lists every component and variant; axe finds no violations in gallery tests; route absent in production build.
**TESTING REQUIREMENTS:** RTL + axe tests; build-output check for the route.
**DEFINITION OF DONE:** Standard DoD.
