---
id: F42
title: "Release polish: a strict style CSP, the last busy resends, the States board's leftovers, test fixes"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM, 30 Nov 2026 (mini-app first)
depends_on: [F39, F41]
frames: ["States", "F3HowItWorks", "E1Confirm", "G7Unreachable"]
touches_money: true # the My drops refund lines' singular, the preferences resend
touches_live: false
touches_ui: true
touches_api: true # the preferences resend, the mock's key check
touches_security: true # the CSP
owns:
  - deploy/nginx/** # style-src-attr 'none' once the style props go
  - e2e/live-build.spec.ts
  - scripts/nginx-conf.test.mjs
  - apps/miniapp/src/features/how/how-screen.tsx
  - apps/miniapp/src/features/auth/components/otp-input.tsx
  - apps/miniapp/src/features/story/story-screen.tsx
  - apps/miniapp/src/features/claim/** # G7 centred in H6's body
  - apps/miniapp/src/components/generic-error.tsx
  - packages/ui/src/** # a shared state frame, the text-button tone
  - apps/miniapp/src/features/{home/get-started,locale/use-change-locale,join/use-sms-reminders,me/use-save-preference}.ts*
  - apps/miniapp/src/features/my-drops/** # the singular lines, the tabs comment
  - apps/miniapp/src/lib/public-links.ts
  - packages/api/src/mocks/respond.ts
  - packages/i18n/src/format.ts # the no-break space
  - packages/i18n/src/messages/{states,myDrops}/{en,am}.json
  - docs/v2/money-copy.md # the singular rows, once the owner approves them
  - e2e/{check-screen,share,bid-log,codes}.ts
  - e2e/{check-screen,wallet,my-drops,live-room}*.spec.ts
  - docs/tasks/F42/**
---
# F42 — Release polish

**Read first:** BACKLOG §4 "F39's follow-ups", "F41's follow-ups", "F30e's follow-ups", "F12d's follow-ups" and
"F36's follow-ups"; F39's report (Headers, SEC3, D5, D6, Q4, Q11); `docs/v2/money-copy.md`; memory
`copy-amharic-literally`.

## Goal
Close the small follow-ups the last release tasks left in mini-app code, so the release candidate has a strict CSP,
one busy-resend rule for every keyed write, the States board's last two gaps and no clock-dependent test.

## Scope
1. **A strict style CSP (F39 SEC3):** the four grid `style` props become classes (`how-screen.tsx`, `otp-input.tsx`,
   `story-screen.tsx`); then `style-src-attr 'none'` and a plain `style-src 'self'` in `render.mjs`, with
   `nginx-conf.test.mjs` and the live CSP test proving no violation (and a red case: a `style` prop put back).
2. **The last busy resends (F41 Q9):** Home's "Don't show", the language change and SMS reminders
   (`PATCH /me/preferences`) resend a busy 503 with the same key through `resendKeyedWrite`, like Me's preferences.
3. **The States board's leftovers:** G7 centred in H6's body (D5); an indigo text-button tone in the kit for G4's and
   G7's secondary actions (D6); GenericError on a shared state frame from `@drop/ui` (Q11); `states.closedBody` set to
   the board's approved line (copied by script from `money-copy.md`, not retyped).
4. **Tests that don't depend on the clock or copies:** `wallet.spec` "transactions-open" with its fixture's bids pinned
   to one Addis day (the midnight flake); `e2e/share.ts` and `e2e/bid-log.ts` on `e2e/codes.ts` (F41 Q5);
   `escapes()` for absolute and transformed descendants and nested clips (F39 Q4); a screenshot state for the room's
   Try again (F12d).
5. **Small code fixes:** the mock's reused-key check after the body and consent, as the server does (F30e C1); the
   shared date formatter's no-break space (F12d); `my-drops-tabs.tsx`'s stale comment; `lib/public-links.ts` used or
   removed (F36).
6. **My drops' singular (copy about money):** "you made 1 bids", "Entry and 1 bids came back" get their singular forms
   in en (am checked for the same). The exact lines, drafted from the approved rows, go to the owner through the PM in
   one question before the commit that ships them; the approved rows go into `money-copy.md`.

Out (do not build here):
- The V1 Detail and `useV1DropId` (F04g, phase 2); Detail's clock before the first pong (a clock change: its own
  task if the owner wants it); the bundle rows of BACKLOG §4 F12.
- F12e's files (the smoke, `scripts/api-mode.mjs`, Lighthouse, the nginx syntax script); `apps/admin`;
  `packages/core-ts`; contract syncs.

## Acceptance criteria
1. No `style` attribute in the built pages; the rendered CSP has `style-src-attr 'none'`; every route loads under it
   with no violation, and the red case reports one.
2. Each of the three preference writes resends a busy 503 once its `Retry-After` has passed, with the same key (a test
   per caller, seen failing first).
3. G7, G4's and G7's secondary actions and GenericError match the States board in `checkScreen()` en and am at
   360 × 800; `states.closedBody` is the approved line.
4. `wallet.spec` passes with the clock set to 00:30 Addis; the other test fixes each seen failing first.
5. The singular lines were approved by the owner before they shipped; `pnpm verify` green; no BLOCKER or MAJOR open.
