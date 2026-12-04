---
id: F70
title: "Small follow-ups in one task: sign up's Terms/Privacy links, the fallback config's legal URLs, log out ends other tabs, Try again waits for Retry-After, signIn under the lock, two small refactors"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # now, while lane B waits for F66b (the PM, 4 Dec 2026; the owner prefers fixes batched in one task)
depends_on: []
frames: ["V2Auth"]
touches_money: false
touches_live: false
touches_ui: true # sign up's legal line
touches_api: false
touches_security: true # the session: log out across tabs, signIn under the lock
owns:
  - apps/miniapp/src/features/auth/** # sign up's LegalLine under the checkbox; Try again's Retry-After
  - apps/miniapp/src/config/** # FALLBACK_CONFIG's legal URLs
  - apps/miniapp/src/lib/session.ts # log out ends other tabs; signIn under the Web Lock
  - apps/miniapp/src/lib/session.test.ts
  - apps/miniapp/src/lib/use-online* # one shared useOnline (F66a Q3)
  - packages/core-ts/src/** # maskedOwn moved here (F66a Q6), pure
  - packages/api/src/mocks/** # one constant for the mock preset key (F63 Q7)
  - e2e/auth*.spec.ts
  - docs/tasks/F70/**
---
# F70 — Small follow-ups in one task

**Read first:** BACKLOG §4 "From F61", "From F63" and "From F66a" (each item's source); F63's and F66a's reports.

## Goal
The small items the last tasks left. They're batched in one task as the owner prefers ("All fixes in one task", 3 Dec
2026), while lane B waits for F66b before F12h.

## Scope
1. **Sign up (A4) shows the Terms · Privacy links** (from F61): the existing linked `LegalLine` (log in's) **under** the
   "I'm 18 or older, and I accept DROP's Terms and Privacy" checkbox, not inside its label. A tap on a link can't tick
   the box. No new copy.
2. **`FALLBACK_CONFIG`'s legal URLs** (from F61) point at `/legal/terms` and `/legal/privacy` on this host, not the old
   `drop.et` examples.
3. **Log out ends the other open tabs at once** (F63 D7): on log out, the other tabs leave the signed-in state now (the
   `storage` event or the `BroadcastChannel` F63 uses), not on their next request.
4. **Try again waits for `Retry-After`** after a launch refresh answered 429 or 503 (F63 C2): the button is busy until
   the server's wait has passed, then tries.
5. **`signIn` under the Web Lock** (F63 SEC3), like the refresh, so a sign-in and a launch refresh never overlap.
6. **Small refactors, no behaviour change:**
   - one shared `useOnline` (F66a Q3);
   - `maskedOwn` moved into `packages/core-ts` (F66a Q6; pure, with its tests);
   - one constant for the mock preset key (F63 Q7).

Out:
- Anything in F66b (lane A) or F12h.

## Acceptance criteria
1. Tests, each seen failing first:
   - sign up shows both links and tapping one doesn't tick the box;
   - the fallback URLs are the `/legal` pages;
   - a log out in one tab signs the other out within a second;
   - Try again stays busy until `Retry-After`;
   - a sign-in during a launch refresh waits for it.
2. The refactors keep every existing test green.
3. `checkScreen()` on sign up in en and am. The smoke runs, since it's relevant: the session. `pnpm verify` green; no
   BLOCKER or MAJOR open. Reviewers: security (lead), quality, spec, design-match.

## Notes
- Size M (~2 h).
