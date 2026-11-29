---
id: F34b
title: "How it works, Fairness, Help and limits (split from F34)"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F34a, F31a] # F31a rewrites features/fairness/** and mocks/areas/public/**
lane: B # split from F34 at its plan gate (29 Nov 2026, the lead: F34 ~7–9 h); lane B takes it, the F34 context being there (the PM, 29 Nov 2026)
backend: [B24]
owns:
  - apps/miniapp/app/me/limits/page.tsx
  - apps/miniapp/app/{how-it-works,fairness,help}/page.tsx
  - apps/miniapp/app/settings/** # deleted (how, limits, fairness, help)
  - apps/miniapp/src/features/help/**
  - apps/miniapp/src/features/{how,fairness,limits}/** # V1 screens deleted; fairness-view.ts and use-limits.ts kept
  - packages/i18n/src/messages/{howItWorks,fairness,help,limits}/*
  - packages/api/src/queries/{support,public}.ts # public: the daily root only
  - packages/api/src/mocks/areas/support/**
  - packages/api/src/mocks/areas/public/** # the daily root only
  - e2e/info.spec.ts
  - e2e/{settings,fairness}.{ts,spec.ts} # deleted or rewritten
  - e2e/smoke.spec.ts # its /settings visits
  - apps/miniapp/src/routes.ts # the rows of the routes above only
  - apps/miniapp/src/lib/page-messages.ts # their entries only
  - apps/miniapp/src/features/drop/detail-screen.tsx # the /settings/limits link only
  - apps/miniapp/src/features/live/{room-screen.tsx,components/bid-bar.tsx} # the /settings/limits links only (F35's area)
frames: ["F3HowItWorks", "F4Fairness", "F6Help", "F5Limits"]
touches_money: true # the cost box from config
touches_live: false
touches_ui: true
touches_api: true # POST /support/cases, GET /public/hash/daily/{date}
touches_security: true # support links (https:, tel:), the report's bids
---
# F34b — How it works, Fairness, Help and limits

**Design frames:** F3HowItWorks (I1), F4Fairness (I2), F6Help (I5), F5Limits (I3, hidden)  
**Depends on:** F34a; F31a (its fairness and public files)  
**Read first:** F34's spec (the parent: I1, I2, I5, I3 and the deletes).

## Scope
F34's scope for **I1, I2, I5, I3** and the delete of `/settings/*` as written there, with:
- the report's 403 is CONSENT_REQUIRED (its own line);
- `bidIds` from `GET /drops/{id}/me` receipts only when served (B23b);
- the lead's backlog rows: `fairness.pledge` as a string, `fairness.test.tsx`'s latch sleeps, `how.bidding.2`'s literal
  "10" (`{maxBids}`), `https:` links only.

## Acceptance criteria
1. F34's ACs 4, 5, 6.
2. F34's AC 7, I1, I2 and I5 (`info.spec.ts`).
3. Every `/settings/*` path returns the not-found page.
4. Gate output (plan §4). F10d closes with this task.
