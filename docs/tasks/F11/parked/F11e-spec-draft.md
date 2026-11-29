---
id: F11e
title: "Reports: one drop's report, the monthly drops CSV, the compliance CSV"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F11a]
lane: B
owns:
  - apps/admin/**
  - packages/api/src/{queries,mocks}/** # the reports' admin mocks
  - packages/i18n/src/messages/admin/*
frames: []
touches_money: true # report totals, a negative net, the funding ratio
touches_live: false
touches_ui: true
touches_api: true
touches_security: true # CSV downloads carry the bearer header, never a token in a URL
---
# F11e — Reports

**Design frames:** —  
**Depends on:** F11a  
**Read first:** CLAUDE.md (rule 3); docs/tasks/F11/spec.md; contracts `GET /admin/reports/drops/{dropId}`
(`AdminDropReport`), `GET /admin/reports/drops?month=` and `GET /admin/reports/compliance?month=` (CSV).

## Goal
ADMIN, OPS, FINANCE and COMPLIANCE read one drop's money report, and download the monthly drops CSV and (ADMIN,
FINANCE, COMPLIANCE) the compliance CSV for an Africa/Addis_Ababa month.

## Scope
- One drop's report from the drops list: every amount in santim from the API, formatted at render; a negative net
  shown as such; no free-token fields rendered (`tokenBids`, `tokenFaceValueSantim`: request 018).
- The month picker (Addis months) and the two CSV downloads, fetched with the bearer header and saved from a blob (no
  token in a URL, no new tab with the token); the compliance CSV downloaded as the server sends it (the owner
  decides at this part's plan; the PM asks).
- 403 for a role the route doesn't allow; the nav hides what the role can't open.

Out (do not build here):
- Charts, a finance ledger view (no route).

## Acceptance criteria
1. One drop's report shows the API's santim amounts with `formatEtb()` and no token rows.
2. Each CSV is downloaded with the `Authorization` header (an MSW test asserts it) and never through a URL with a
   token.
3. The compliance download isn't offered to OPS (403 if reached).

## Notes
- Split from F11 (the PM, 29 Nov 2026). The PM asks the owner about the compliance CSV before the plan.
