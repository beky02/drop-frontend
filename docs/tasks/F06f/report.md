# F06f — Live-room polish — report

## Review brief
- **L2 (live, money's answer):** `RoomGate` in `apps/miniapp/src/features/live/live-room-screen.tsx` holds the
  stopped screens (4409 → `RoomReplaced`, NOT_FOUND → `RoomNotFound`) for the bid's `hold`, as `leaveFor` already
  did, only while the room has a snapshot to show. Risk: a room kept up ≤ 15 s + 8 s on a socket that is gone.
- **C1 (money, rule 7):** `RoomBar` keeps what C1's button named when it opened (`c1Free`) and closes C1 when the
  room's button stops matching; its label stays the agreed one until then. A bar tap that opens a sheet hushes the
  sheet's answers for `TAP_LATCH_MS`; `onConfirm` ignores taps while hushed.
- **SEC1 (security):** tests only (`bid.test.tsx`), plus `handOver()` and `sent` in `apps/miniapp/src/test/live-room.tsx`.
- **Amharic layout (UI):** the app bar is a grid (badge beside the title, subtitle full width); `FeedRow`
  (`packages/ui`) wraps the age before cutting the handle; the ended header "Ended · 1,284 joined" (`live.endedSub`,
  en + am), driven by the bar's `over` (`onOver` → `Room` → `RoomHeader`).
- **User's decisions (plan gate):** G1 SEC1 proven by breaking guards; G2 the ended copy; G3 the 0.10.2 sync later.
- **Not done:** the backlog's other live-room rows; the contract sync; the window after a same-person hand-over
  before `/me` answers (Gaps).

## Tests proven
Each new test was seen red, then green. L2, C1 and the header are bugs on main: their tests fail on main's code
(`bd0a238`) for the reason they guard. SEC1 guards F06b's behaviour (plan G1): each guard was removed once in
`use-bid.ts`, the tests run, and the file restored.

| test | what was broken | result |
| --- | --- | --- |
| bid › "L2: close 4409 while a bid is in flight: its answer first, then the generic error" | main's gate (no hold before `stopped`) | red: "Something went wrong" replaced the room at once |
| bid › "L2: the socket's NOT_FOUND while a bid is in flight: its answer first, then not found" | main's gate | red: "This drop isn't available" at once |
| bid › "SEC1: a hand-over to someone else mid-bid: their room isn't locked, and the answer isn't theirs" | owner filter matching any owner (`variables.owner !== null`) | red |
| bid › "SEC1: a hand-over to someone else mid-bid…" | `haptic("placed")` without `as.current()` | red (`vibrate` called) |
| bid › "SEC1: the resend never goes out for the next identity" | `...as.middleware` removed from the bid's request | red: 2 bid requests, the second with the next identity's token |
| bid › "SEC1: the resend never goes out…" | owner filter matching any owner | red |
| bid › "SEC1: a hand-over back to the same person keeps the lock and the answer" | owner filter dropped (identity only) | red: the bar not `sending` |
| bid › "C1 closes when the free bid it named stops being free under it (F06d M2/L3)" | main's `sheetFits` | red: "Got it, bid ETB 2" on the open C1 |
| bid › "a double tap on the bar's first bid doesn't confirm the C1 it opened (F06d)" | main's `onBid`/`onConfirm` (no hush) | red: 1 bid sent by the second tap |
| live-room › "C8: the ended room's header says Ended, without the phase badge (F06b D4)" | main's header | red: "Live · 1,284 joined" |
| live-room › "Amharic: the ended header is translated" | main's header | red: "ቀጥታ · 1,284 ተቀላቅለዋል" |
| bid › "TOO_LATE before the phone's clock reaches 0:00: the header says Ended too (F06b D4)" | the header's first version (its own tick, plan D6) | red: "Live · 1,284 joined" |

Changed tests (plan D3): bid › "the max from the API before the first bid…", "once per user and drop…" and "a first
bid: the ask, then C1…" tapped "Got it" 10 ms after the bar opened C1, which is now the double tap; each waits out
`TAP_LATCH_MS` first. Same in `e2e/live-room.spec.ts` and `e2e/live-demo.spec.ts` (600 ms, as the first already did
before its second tap).

## Self-review
- Server is right: L2 shows the server's answer before the stopped screen; C1 closes rather than sending what the
  user didn't agree to; nothing is patched or shown before the server says.
- Money: no amount added or moved; `formatEtb` untouched; no `/ 100`, `toFixed`, `parseFloat` in the diff.
- Clock: no new timer or `Date.now()`; the header's "over" is the bar's (one `EndWatch` on the shared ticker).
- Idempotency: unchanged; SEC1 asserts the next identity's tap is a new key with its own token.
- New values: `c1Free` read by `sheetFits` and C1's `free` only; `barOver` by `RoomHeader` only.
- Async tests: L2/SEC1 assert after the held bid is released and the timers run; the toast checks follow the
  answer's arrival (`bids(room)` first).
- Static export: no route, config or server feature touched.
- Boundaries and privacy: no new import across packages; no phone number shown.
- Copy: `live.endedSub` in en and am; no banned words.
- Screens: the live room's states (all but loading and offline, which have no app bar or feed), the demo panel and
  the FeedRow stories re-taken (68 PNGs, `pnpm screens --grep …`); the changed ones looked at (Screens).
- Docs: the plan's Files and AC → tests match the code (D6 updated while implementing).

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit (api 444, config 57, telebirr 15, core-ts 140 incl. golden 12, i18n 19, live 217, ui 449, miniapp 765, root 118), i18n keys, contract types, format, static export (source) | PASS | `pnpm check` (in `pnpm verify`) |
| static export build (live and mock) | PASS | `pnpm build`, `pnpm build:mock` |
| size-limit | PASS | `pnpm size` |
| Playwright: live build 14, static (mock, e2e + axe) 242, dev 2, stories 234 | PASS, first run, no retries | `pnpm verify` |

`pnpm verify` on `808b7c1`: exit 0. Size: `/drop/live` 266.89 kB gz (F05g: 266.57), `/drop` 265.84, `/` 257.88,
others ≤ 244.91; budget 300 kB.
