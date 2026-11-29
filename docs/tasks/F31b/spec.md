---
id: F31b
title: "Share sheet (G6) and the join tick by entryFeeAcknowledged"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F31a]
lane: A # split from F31 at its plan gate (28 Nov 2026)
backend: [B19, B23]
owns:
  - apps/miniapp/src/features/share/**
  - apps/miniapp/src/features/{drop,join,result}/** # the `?sheet=share` mount, the Share buttons (C4's Invite a friend too), use-share.ts onto share-link.ts, the result's share-card.tsx (its link moves to share-link.ts), the join sheet's tick by `entryFeeAcknowledged` and its test
  - packages/i18n/src/messages/share/*
  - packages/api/src/mocks/areas/join/** # 0.13.18's order (422 before 404) and the join's replay without its body (the sync's review C4, C5)
  - packages/api/src/mocks/respond.ts # the join's replay fingerprint only (C4)
  - apps/miniapp/src/lib/page-messages.ts # the rows that mount the sheet
  - e2e/share.spec.ts
  - e2e/share.ts
  - docs/tasks/F31b/**
  # Added by the PM (29 Nov 2026): the sync to 0.13.21 and its fallout, request 023's refund line, main's live-socket
  # regression, the bid's busy 503 (plan "Done first" and Files)
  - contracts/** # the sync only (pnpm contract:sync)
  - packages/api/src/{schema.d.ts,implemented.gen.ts,client.test.ts,implemented.test.ts}
  - packages/live/src/ws-types.ts
  - scripts/sync-contracts.test.mjs
  - docs/contract-requests/023-cancelled-notice-refund.md
  - apps/miniapp/src/features/notifications/**
  - packages/i18n/src/messages/notifications/*
  - packages/api/src/mocks/areas/notifications/**
  - apps/miniapp/src/features/live/{bid-answer.ts,bid-answer.test.ts,room-bid.test.tsx}
  - e2e/{fake-live-code.ts,fake-live-server.ts,fake-live-server.test.ts}
  - playwright.config.ts
  - e2e/live-backend.smoke.ts
  - packages/i18n/src/format.ts # the shared message's absolute day (`shareDay`; the owner's Q2)
frames: ["V2Share"]
touches_money: true # "Prize worth ETB X", the entry line in the preview and the message
touches_live: false
touches_ui: true
touches_api: true # config.links.shareHost; no GET /drops/{id}/share
touches_security: true # the share url (bare host, https only); the sharer line kept out of the link and message
---
# F31b — Share sheet (G6) and the join tick by entryFeeAcknowledged

**Split from F31** (28 Nov 2026). F31's spec is the source for G6; after F31a.

**Design frames:** V2Share (G6)  
**Read first:** F31's spec (G6, ACs 4, 5, 9); contract 0.13.14 `Config.links.shareHost` (request 013); 0.13.18
`Me.entryFeeAcknowledged`, `ENTRY_FEE_ACK_REQUIRED`.

## Scope
- F31's **G6**, all of it, with the lead's fixes: one link builder, `features/share/share-link.ts` (F29a's `dropShareUrl`
  moves here; one bare-host check, https only); the result's card keeps its name, G6's preview is `SharePreview`;
  `use-share.ts` moves onto it (nothing calls `GET /drops/{id}/share`).
- The join tick (0.13.18, the PM): shown only while `Me.entryFeeAcknowledged` is false, now that the live server records
  it (`sendsAckIn` reads the contract's mark: live sends the body since the sync). A test in live mode: acknowledged →
  no tick; ENTRY_FEE_ACK_REQUIRED → the tick; the "asked only on your first join" line now always true.

- From the sync's contract review (db9bc20): the V2 detail's join sheets get the tick while `entryFeeAcknowledged` is
  false or on the 409 (C7); the always-true `sendsAckIn` gate, the `remembersTick` prop and the "absent counts as not"
  comments go (C6, 0.13.18's Retires).

## Acceptance criteria
F31's 4, 5 and 9, plus:
1. `join.test.tsx` (or `use-join.test.tsx`): live mode — the body sent; an acknowledged account sees no tick; a 409
   ENTRY_FEE_ACK_REQUIRED shows it.

## Notes
- **The owner's answers (29 Nov 2026, via the PM):** Share only on a SCHEDULED drop (Detail, You're in's "Invite a
  friend"); hidden while LIVE or PAUSED, once ended or cancelled, and on the result, which keeps its Copy link. So
  **F31 AC 5's `/drop/result?sheet=share` drops out**: the share e2e runs over Detail (signed in and out) and You're in.
  The shared message's `{when}` is an absolute day, en and am from the same date formatter (`shareDay`); the preview
  card keeps the app's date line. A free scheduled drop has no Share either (both approved lines name the entry).
