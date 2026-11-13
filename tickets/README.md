# Ticket System

Hierarchy: PROJECT → EPIC (`tickets/EPICS/EPIC-NN-*.md`) → TICKET (`TKT-NNN`). The full text of each ticket lives in its epic file. `BACKLOG.md` is the ordered index; `IN_PROGRESS.md`, `COMPLETED.md`, `BLOCKED.md` track movement; `TASKS.md` (repo root) shows overall progress.

**Priorities:** P0 Critical · P1 High · P2 Medium · P3 Low
**Statuses:** BACKLOG → READY → IN PROGRESS → IN REVIEW → DONE (or BLOCKED at any point)
**Effort:** S ≤ 2 h · M ~half day · L ~1 day

## Standard Definition of Done (applies to every ticket)

- Code implemented within ticket scope only.
- Code reviewed (self-review checklist in AGENTS.md; `/code-review` where available).
- Relevant tests written and passing; lint and typecheck pass.
- No unresolved critical errors; no placeholder or non-functional UI left in the feature.
- Documentation updated (affected docs/, API_DOCUMENTATION.md, CHANGELOG.md).
- Changes committed to Git on a `feature/TKT-xxx-slug` branch; ticket file and TASKS.md updated; commit reference recorded in COMPLETED.md.

Ticket entries below write "Standard DoD" and list only the *extra* items.

## Workflow

1. Pick the next READY ticket whose dependencies are DONE. 2. Move it to IN_PROGRESS.md. 3. Inspect existing code. 4. Implement only the scope. 5. Run tests. 6. Fix. 7. Review for security/maintainability. 8. Update docs. 9. Update status. 10. Record commit + summary in COMPLETED.md. 11. Next ticket.

Blockers go to BLOCKED.md immediately with the problem and a proposed resolution.

## Ticket template

```
TICKET ID: TKT-000
TICKET TITLE:
EPIC:
PRIORITY:
STATUS:
ESTIMATED EFFORT:
DEPENDENCIES:
DESCRIPTION / OBJECTIVE:
SCOPE:
IMPLEMENTATION NOTES:
ACCEPTANCE CRITERIA:
TESTING REQUIREMENTS:
DEFINITION OF DONE:
```
