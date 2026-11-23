# F06b — The bid — report

## Review brief
- **The bid** — `apps/miniapp/src/features/live/use-bid.ts`: `POST /drops/{id}/bids` as a TanStack mutation keyed
  `["bid", dropId]` in the app's QueryClient, so Back, a hand-over or the result's navigation remount the room and
  find the same bid (lock, answer, toast). Key made at the tap; one resend with it (NETWORK, 429 ≤ 10 s, busy 503);
  no send 15 s after the tap (B3); the tap's `Acting` on every send; lock and answer filtered to this identity or
  the same `Me.userId`. `bid-answer.ts`: every answer → what shows (B4, B12). `haptic("placed")` on the 201.
- **The room** — `live-room-screen.tsx`: the tap (0:00 check on a fresh `Date.now()` → C1 → send), toasts in the
  bar's always-mounted region, G6 in place of the room after `ON_BREAK`/`EXCLUDED`, the gate holds the navigation
  while a bid is in flight or its toast shows; `room-state.ts`: `sending` wins (C2), the 201 settles ≤ 3 s, the
  free-bid button and hint. `bid-sheet.tsx` + `bid-prompts.ts`: C1 once per user and drop (sessionStorage flag).
- **Kit / copy** — `BidButton` `free` (story, test); 12 new `live.*` keys (en + drafted am), am for `feeChanged`.
- **Risk:** money (key/resend/unknown-outcome rules, the free-bid fallback charge), the lock across remounts, the
  hold before the result. A new key after an unknown outcome relies on `expectedBidNumber` (tested).
- **User's decisions (plan gate):** contract 0.5.0 now, sync 0.10.0 after; the drafted copy; "Use free bids
  first?" split to F06d (F06b always uses free bids first, the PRD default).
- **Not done:** F06d's ask; G6 before a tap from `you.breakUntil`; a live-client `resync` (design-spec §6's
  "refresh you" is left to the socket's next `you`); C9a's top-up (F06c).

## Self-review
- Server is right: no "You're leading" status/button before the server's `you`; the 201 toast says it only while no
  newer bid is known; `sending` until the 201/409 (and ≤ 3 s after a 201 until the state counts it); state refetched
  (invalidated) after every answer, never patched. ✓
- Money: santim end to end; `formatEtb` at render; C1's amounts from `snapshot.entryFeeSantim`, core-ts
  `cumulativeSpend(ladderSantim)`, `snapshot.maxSpendSantim`; no literal fees; `lateByMs / 100` is milliseconds. ✓
- Clock: the tap's 0:00 check goes through `live.remainingMs` (core-ts, server offset); no `Date.now()` in core-ts; no
  `setInterval` (the toast's end is a one-shot timer). ✓
- Idempotency: one key per tap (`bid.test` › "two taps, two keys"), the same key on the resend (NETWORK, 429, 503,
  LOST), asserted in the mock's log. No re-join case for bids. ✓
- New values: `free` → `useFreeToken` (button.free), the hint's fallback fee is `user.nextFeeSantim`, the toast's fee
  is the 201's `feeSantim`. ✓
- Async tests: each waits for its data (`run(10)` after a tap: TanStack's `setTimeout(0)` chains under fake timers). ✓
- Static export: no new route or server feature; `pnpm check`'s static-export check passes. ✓
- Boundaries/privacy: sessionStorage holds `drop.bid.c1.<userId>.<dropId> = "1"` only; no phone number added. ✓
- Copy: every string via `packages/i18n` (en + am); no banned words; 2 `TODO(am)` left, neither F06b's. ✓
- Screens: every row of the plan's table in am and en. ✓
- Docs: plan Files list + `live-room.test.tsx` (F06a's tests: their user now pays, `freeTokens: 0`). ✓

## Automated gate
| Check | Result | Command |
|---|---|---|
| typecheck, lint (boundaries), unit tests, golden, i18n keys, contract types, format, static export (source) | PASS | `pnpm check` (inside `pnpm verify`) |
| live build (static export) | PASS | `pnpm run build` |
| size-limit | PASS | `pnpm run size` |
| Playwright live build | PASS (14) | `playwright test --project=live` |
| Playwright mock build: screens' states, axe on every live state, specs | PASS (225) | `playwright test --project=static` |
| Playwright dev | PASS (2) | `E2E_DEV=1 playwright test --project=dev` |
| Storybook stories | PASS (234) | `E2E_STORIES=1 playwright test --project=stories` |

`pnpm verify`, attempt 2: exit 0. Attempt 1 failed in `pnpm check`'s root tests: `scripts/check-i18n.test.mjs` named
`live.feeChanged` as a real `TODO(am)` key, which F06b translated (fixed: `45d0a01`, `3a064e9`). No test passed on retry.
Unit tests: api 425, config 47, core-ts 140 (golden), telebirr 15, i18n 19, ui 448, live 170, miniapp 680, scripts 114.

**Size-limit (gzipped, budget 300 kB):** `/drop/live` 265.23 kB (F06a: 260.75 kB, +4.5 kB), `/drop` 265.24 kB, `/`
257.28 kB, `/welcome` 248.23 kB, other routes ≈ 244.2–244.4 kB.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | pass | `bid.test.tsx` › "a delayed 201: sending until it lands, then the toast; leading only from the server's you (AC 1)", "a newer bid already known when the 201 lands…"; `e2e/live-room.spec.ts` › "the first bid: C1's max, Got it → Placing bid… …"; screens `live-c2-sending`, `live-c3-accepted` |
| 2 | pass | `bid.test.tsx` › "TOO_LATE: 'Too late.' with the seconds from lateByMs, ended, and the result waits for the toast (AC 2)" (1210 ms → "1.3 s", grey 0:00); `bid-answer.test.ts` › "lateSeconds"; screen `live-c8-too-late` (0.4 s) |
| 3 | pass | `bid.test.tsx` › "one key per tap (AC 3)": two taps two keys; NETWORK / 429 / busy 503 resend with the same key; `bid:LOST` replayed once, charged once; no answer twice → a new tap can't charge twice; remount mid-bid stays sending, sends nothing; no resend 15 s after the tap; tap at 0:00 sends nothing |
| 4 | pass | `bid-answer.test.ts` › "every 409 code of the contract has its answer (AC 4)" (iterates the contract's list); `bid.test.tsx` › "every answer to its state (AC 4)" (12 codes), "C1: the first bid in a drop"; screens `live-c1-sheet`, `live-c2-sending`, `live-c3-accepted`, `live-c8-too-late` + `live-free-bid`, `live-on-break`, `live-fee-changed`, `live-bid-unknown`, am and en |

## Tests proven
Each broken once, its test seen failing, then restored (`pnpm vitest run … -t …`).
- `bid-answer.test.ts` › "after a send that got no answer, only a stored decision says what happened" — FLAG_OFF
  shown as switched off even after an unanswered send.
- `bid-answer.test.ts` › "lateSeconds" — `Math.round` for `Math.ceil` (first stayed green; added 1210 → 1.3, then red).
- `BidButton.test.tsx` › "a free bid says so…" — before `free` existed (received "Bid · ETB 2").
- `room-state.test.ts` › the free-bid and C2 tests — before the change (3 red).
- `bid.test.tsx` › "a delayed 201…" — the C2 override returning `leading`; and with `haptic("placed")` removed.
- `bid.test.tsx` › "a newer bid already known…" — the toast always "you're leading".
- `bid.test.tsx` › "TOO_LATE…" — seconds from raw `lateByMs / 1000`; and the gate without the hold; and the clock
  not greyed (red before the C8 fix, found on the screenshot).
- `bid.test.tsx` › "two taps, two keys" — one key for every tap.
- `bid.test.tsx` › "no answer (NETWORK)…" — a new key per send.
- `bid.test.tsx` › "a remount mid-bid…" — the lock from nothing but the mounted observer.
- `bid.test.tsx` › "a resend TanStack held…" — the 15 s guard removed; and the unknown answer read as failed.
- `bid.test.tsx` › "a tap at 0:00…" — first stayed green (the send repeats the check); breaking the check itself → red.
- `bid.test.tsx` › "FEE_CHANGED…" — no refetch after the answer.
- `bid.test.tsx` › "the max from the API before the first bid…" — C1 never shown.
- `bid.test.tsx` › "once per user and drop…" — the flag not kept.
- `bid.test.tsx` › "the button names it…" — `useFreeToken: false` always.

## Screens
No frames are exported (`docs/design/frames/` missing): compared with design-spec §5 and the C-states table.

| Frame | State | am | en | Matches |
|---|---|---|---|---|
| C1 | first-bid sheet | `live-c1-sheet-am.png` | `live-c1-sheet-en.png` | yes: rows, max strong, "Got it, bid ETB 2" / "Not now" |
| C2 | sending | `live-c2-sending-am.png` | `live-c2-sending-en.png` | yes: busy mint, spinner, the locked hint, status unchanged |
| C3 | accepted | `live-c3-accepted-am.png` | `live-c3-accepted-en.png` | yes: "Bid #5 placed. ETB 10 · you're leading", green status, leading button |
| C8 | too late | `live-c8-too-late-am.png` | `live-c8-too-late-en.png` | yes (after the fix): toast with 0.4 s, grey 0:00, "Drop ended · result coming" |
| — | free bid | `live-free-bid-am.png` | `live-free-bid-en.png` | Deviation 1 |
| G6 | on a break | `live-on-break-am.png` | `live-on-break-en.png` | yes: G6 with the countdown and "See my limits" |
| — | price updated | `live-fee-changed-am.png` | `live-fee-changed-en.png` | yes (§6 copy) |
| — | couldn't confirm | `live-bid-unknown-am.png` | `live-bid-unknown-en.png` | Q2 copy |

## Review findings
(pending)

## Gaps
- No exported frames: screens compared with design-spec §5 only.
- `TOO_LATE` without `lateByMs` is unit-tested only: the mock's scenario always adds the design's 0.4 s.
- A hand-over mid-bid isn't tested in the room (the `Acting` guard has its own tests; the owner filter that keeps
  a same-person hand-over's lock is untested).
- `kept-order.test.tsx` › "M5 joining closes…" (top-up, untouched) timed out once (20 s) in a full parallel
  `pnpm check` while implementing; it passed alone, its file passed alone (≈ 170 s, the suite's longest), and both
  `pnpm verify` runs passed it. Watch it: the suite is near its time limits under load.
- A stale `you` that disagrees with the server (e.g. `INSUFFICIENT_FUNDS` while `you` says the balance is enough)
  stays until the server's next `you`; each tap meanwhile is refused, never charged (no `resync`, plan).
