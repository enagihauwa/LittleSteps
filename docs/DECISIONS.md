# LittleSteps — Architecture and Implementation Decisions (ADR log)

Format: ID · Date · Status · Decision · Why · Consequences. Add new entries at the bottom; never delete (supersede instead).

| ID | Date | Status | Decision |
|---|---|---|---|
| ADR-001 | 2026-11-11 | Accepted | **pnpm workspaces, no Turborepo.** Three packages don't justify a task-runner; `pnpm -r` scripts suffice. Revisit if CI exceeds ~10 min. |
| ADR-002 | 2026-11-11 | Accepted | **Same-origin API via Next.js rewrites; cookie-based auth (httpOnly JWT access + rotating hashed refresh).** Avoids tokens in JS storage and CORS complexity. Consequence: API and web must be deployable behind one origin or rewrite target. |
| ADR-003 | 2026-11-11 | Accepted | **Children have no accounts; "child mode" on a parent session with a parent gate.** Satisfies parent-managed requirement. Limitation documented in SECURITY.md §5. |
| ADR-004 | 2026-11-11 | Accepted | **Content as seeded data, not a CMS.** Fastest route to real content; schema supports a CMS later. |
| ADR-005 | 2026-11-11 | Accepted | **Audio: pre-recorded clips where available (animal sounds), Web Speech API fallback for words/letters/numbers.** No third-party TTS service (no data leaves the device). Subject to PRD Q1 licensing answer. |
| ADR-006 | 2026-11-11 | Accepted | **Argon2id via `argon2` package.** OWASP-recommended; native build needs prebuilt binaries — verify on Windows/Linux CI in TKT-022. |
| ADR-007 | 2026-11-11 | Accepted | **Instant client feedback, server-validated scoring.** See ARCHITECTURE §4. |
| ADR-008 | 2026-11-11 | Accepted | **`@dnd-kit` for drag-and-drop with tap-to-select alternative.** Accessibility requirement. |
| ADR-009 | 2026-11-11 | Accepted | **No analytics/telemetry in the child experience; no third-party scripts.** Production error tracking limited to the API and parent area, scrubbed of PII (TKT-087). |
| ADR-010 | 2026-11-11 | Accepted | **No streaks, countdown timers or loss mechanics.** Gentle break reminder instead. Aligns with "avoid pressure" requirement. |
| ADR-011 | 2026-11-11 | Accepted | **Max 6 child profiles per parent; nickname unique per parent.** Bounded abuse surface, adequate for families/small educators. Adjust on feedback. |
| ADR-012 | 2026-11-11 | Accepted | **Prisma and Next/Nest versions pinned at scaffold time after checking current stable releases** (Prisma 7 changed configuration; confirm before TKT-010). |
| ADR-013 | 2026-11-13 | Accepted | **No open-source licence for now (all rights reserved).** Owner may add one later. Repository is local-only; no remote added or pushed to without approval. |
| ADR-014 | 2026-11-13 | Accepted | **TypeScript pinned to 6.0.3, not 7.x.** `typescript-eslint` supports only `<6.1.0`; revisit when tooling supports TS 7. Node `>=22` engines, `.nvmrc` 24. |

Status values: Proposed → Accepted (ADR-001–012 accepted on plan approval 2026-11-13) → Superseded.
