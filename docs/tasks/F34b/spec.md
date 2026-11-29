---
id: F34b
title: "How it works, Fairness and limits (split from F34; Help → F34c)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F34a, F31a] # F31a rewrites features/fairness/** and mocks/areas/public/**
lane: B # split from F34 at its plan gate (29 Nov 2026, the lead: F34 ~7–9 h); lane B takes it, the F34 context being there (the PM, 29 Nov 2026)
backend: [B24]
owns:
  - apps/miniapp/app/me/limits/page.tsx
  - apps/miniapp/app/{how-it-works,fairness}/page.tsx
  - apps/miniapp/app/settings/** # deleted (how, limits, fairness, help)
  - apps/miniapp/src/features/{how,fairness,limits}/** # V1 screens deleted; fairness-view.ts and use-limits.ts kept
  - packages/i18n/src/messages/{howItWorks,fairness,limits}/*
  - packages/api/src/queries/public.ts # the daily root only
  - packages/api/src/mocks/areas/public/** # the daily root only
  - e2e/info.spec.ts
  - e2e/{settings,fairness}.{ts,spec.ts} # deleted or rewritten
  - apps/miniapp/src/routes.ts # the rows of the routes above only
  - apps/miniapp/src/lib/page-messages.ts # their entries only
  - apps/miniapp/src/features/drop/detail-screen.tsx # the /settings/limits link only
  - apps/miniapp/src/features/live/{room-screen.tsx,components/bid-bar.tsx} # the /settings/limits links only (F35's area)
  - apps/miniapp/src/features/{wallet,transactions}/** # the owner's F34a answers 3–5 (the PM, 29 Nov 2026)
  - packages/i18n/src/messages/{wallet,transactions}/* # the same
frames: ["F3HowItWorks", "F4Fairness", "F5Limits"]
touches_money: true # the cost box from config
touches_live: false
touches_ui: true
touches_api: true # GET /public/hash/daily/{date}, GET /config defaultDrop
touches_security: false # the support links and the report's bids moved to F34c
---
# F34b — How it works, Fairness and limits

**Design frames:** F3HowItWorks (I1), F4Fairness (I2), F5Limits (I3, hidden)  
**Depends on:** F34a; F31a (its fairness and public files)  
**Read first:** F34's spec (the parent: I1, I2, I5, I3 and the deletes).

## Scope
F34's scope for **I1, I2, I3** and the delete of `/settings/*` as written there, with:
- the lead's backlog rows: `fairness.pledge` as a string, `fairness.test.tsx`'s latch sleeps, `how.bidding.2`'s literal
  "10" (`{maxBids}`).

**I5 Help moved to F34c** (split at the plan gate, 29 Nov 2026: its copy has no source yet), with the report's 403, the
receipts (B23b) and the `https:` links.
- the owner's answers to F34a's questions 3–5 (29 Nov 2026; money-copy.md): every `TEST_CREDIT` row reads `money.demo`
  "Demo money"; phase 1's empty history reads `transactions.emptyBodyDemo`; H1 shows `money.demoLow` on Me's
  `meSmartButton.demoLow` condition (no new rule). Each with a test.

## Acceptance criteria
1. F34's ACs 4 and 6.
2. F34's AC 7, I1 and I2 (`info.spec.ts`).
3. Every `/settings/*` path returns the not-found page.
4. The owner's F34a answers: a `TEST_CREDIT` row reads "Demo money" and phase 1's empty history `emptyBodyDemo`
   (`transactions.test.tsx`); H1 shows `money.demoLow` exactly when Me's smart button would (`wallet.test.tsx`).
5. Gate output (plan §4). (F10d closes with F34c, which takes I5.)
6. Contract 0.13.22 synced (the PM, 29 Nov 2026); a busy key on `PUT /me/limits` and `POST /me/break` (503 `INTERNAL` +
   `Retry-After`) goes again after the wait with the same key (`limits.test.tsx`).
