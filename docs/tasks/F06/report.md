# F06a — report

(F06's first sub-task; F06b and F06c follow with their own reports.)

## Review brief
- **What:** `/drop/live?id=` built from the server's state only — no bid is sent yet (F06b). Derivation is pure and
  unit-tested: `features/live/user-state.ts` (one server answer per field: live `you`, else the newer of the last
  `you` and `GET /drops/{id}/me` + `/wallet` + `/me`), `room-state.ts` (every C-state's button, status, hint, spend).
  Screen: `live-room-screen.tsx` (gate → header, notices, feed, pinned bar; error boundaries `room-boundary.tsx`;
  hook `use-room-user.ts`). Route `app/drop/live/page.tsx`, `routes.ts` heading.
- **Kit (`packages/ui`):** `BidButton` `syncing` / `paused` / `monthly`, `StatusLine` `paused` / `monthly`, new
  `ProductRow`; stories and coverage. **i18n:** `live.phaseBanner` with placeholders, five new keys, Amharic drafted
  for them and for `live.spectator` / `live.finalTopupPaused` (native review pending, §7).
- **Test infra:** fake live server control `reply` (`e2e/fake-live-server.ts`, `e2e/live.ts`), `e2e/live-room.ts`
  (18 states), `screens.spec.ts`, `a11y.spec.ts`, `live-room.spec.ts`; harness `apps/miniapp/src/test/live-room.tsx`.
- **Risk:** leading shown only when the user state **and** the snapshot's leader agree (D2); the button's fee and the
  bid number F06b will send come from one object (D1/AC 6); C9a/C9c derivations (free token pays → no limit, no
  top-up); the clock via the kit with the server offset; navigation on end (D5).
- **User's decisions (plan gate):** split F06a/b/c; stay on contract 0.5.0; Q1 monthly limit = C9c look + monthly copy;
  Q2 paused and "Checking your bids…" copy as drafted. Stopped the stale `pnpm dev` fake live server (PID 32480) at
  the user's choice.
- **Not done (deliberately):** the bid send, C1 sheet, free-token ask (F06b); C9a's tap, F7 (F06c); "Full bid log" link
  (no screen exists); the pause reason. The ready/back and C9a buttons are tappable but do nothing until F06b/F06c.
- **Review:** the panel ran while `pnpm verify` was running (to save time); one pass, no re-review of fixes
  ([[no-re-review-for-bug-fixes]]).

## Self-review
- Server is right: nothing shows leading, spent, bids left or a balance but the server's answers; no write in F06a.
- Money: santim end to end, `formatEtb` (+ `noBreak`) at render only; max spend `snapshot.maxSpendSantim`, fees from
  `you`/`dropMe` and the ladder (`feeFor`); no `/ 100`, `toFixed`, `parseFloat` or fee literal outside tests.
- Clock: `ClockCapsule` (core-ts + server offset), the C6 banner and `EndWatch` on the shared `useNow(250)`; no
  `Date.now()` or `setInterval` in `features/live`.
- Idempotency: no chargeable action in F06a (F06b).
- New values: the button's fee and bid number from one `UserState`; the hint's "then" from the ladder; today/limit from
  the same `UserState`; C9a amount `presetFor(fee − balance)`.
- Async tests: each assertion follows `run()` after the message it checks; AC 3 samples nine instants.
- Static export: `useSearchParams` inside `<Suspense>`; no dynamic segment; `check-static-export` OK.
- Boundaries and privacy: feed masks only via the kit's `shownMask(phoneMask)`; the leader row has no phone line.
- Copy: every string via `packages/i18n`, am + en; no banned word.
- Screens: 18 states × am/en shot and looked at; fixes made (Amharic header dot, test data).
- Docs: plan Files and AC → tests match the code.

## Tests proven
| Test | What was broken to see it fail |
|---|---|
| `BidButton.test` › syncing … aria-busy, locked | `busy` only for `sending` |
| `StatusLine.test` › monthly: "You've reached your monthly limit (ETB 2,000)" | monthly read the daily copy |
| `BidButton.test` › paused / monthly locked rows | written before the states existed: "no look for {state}" |
| `room-state.test` › isLeader alone …: outbid; no handle known yet: not leading | leading without the handle check |
| `user-state.test` › `you` wins; fee and bid number come from one object (AC 6) | `nextFeeSantim` taken from the fallback while `you` is there |
| `room-state.test` › C9b hint only at the max | `hintAll` always |
| `room-state.test` › a usable free token pays: no limit | limits checked on the full fee with a token |
| `user-state.test` › the newer of the last `you` and the REST answer wins | the last `you` always wins |
| `room-state.test` › final phase: paused | the final-phase check removed |
| `live-room.test` › a newer bid by someone else shows outbid at once, with one outbid haptic (AC 2) | the outbid haptic removed |
| `live-room.test` › the clock reads deadlineAt − serverNow within 250 ms (AC 3) | the clock given offset 0 (the phone's clock) |
| `live-room.test` › a spectator gets no bid bar (AC 4) | spectators given the player bar |
| `live-room.test` › closed → the result; cancelled → the result (AC 5) | closed / cancelled sent to the detail page |
| `live-room.test` › a malformed row keeps the clock and the button (AC 7) | the boundary around the feed removed |
| `live-room.test` › 'Reconnecting…' is read in the always-mounted live region (AC 8) | the region mounted together with the banner |
| `live-room.test` › two phase.soon within 3 s each show 3 s (AC 8) | the banner's `key` removed |
| `live-room.test` › before the user's own state answers: 'Checking your bids…' | syncing shown as `sending` |
