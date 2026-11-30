# Blocked

TKT-080 — the review is written and its other findings fixed, but one **high** finding is open (F-01: all visitors share one rate limit behind the web proxy), and the ticket requires none — 2026-11-30 — either build TKT-100 after the hosting decision (TKT-082), or the owner accepts F-01 as a tracked launch blocker and TKT-080 is closed — owner

TKT-082 — on hold: the owner is not hosting for now — 2026-11-30 — the proposal is in docs/DEPLOYMENT.md; pick it up when the owner wants to host. Also holds TKT-084 to TKT-088, TKT-100 and TKT-105 — owner

## Known upcoming decision dependencies (not yet blockers)

| Needed by         | Decision                                                                 | Raised in |
| ----------------- | ------------------------------------------------------------------------ | --------- |
| TKT-019 / TKT-040 | Source and licence for animal sound clips and illustrations (PRD Q1, Q2) | PRD §9    |
| TKT-026 / TKT-086 | Transactional email provider (possible cost) (PRD Q3)                    | PRD §9    |
| TKT-082           | Hosting providers, region, budget (PRD Q4)                               | PRD §9    |
| TKT-069 / TKT-088 | Legal review of privacy notice, terms, NDPA obligations (PRD Q5)         | PRD §9    |
| TKT-005           | GitHub remote repository (user must create or authorise)                 | TKT-005   |

Format when used: `TKT-ID — blocker — date — proposed resolution — owner`.

## Notes

- **TKT-005 (CI):** DONE statically. First green GitHub run is pending a GitHub remote (user action). Until then: action versions (`checkout@v7`, `setup-node@v7`, `pnpm/action-setup@v6`, `gitleaks-action@v3`) were taken from each repo's latest release but not exercised; gitleaks-action v3 inputs are unverified. Consider pinning actions to commit SHAs once the first run is green.
