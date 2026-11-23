# F06d — "Use free bids first?" once per drop — report

## Review brief
- **What changed.** Storage + decision: `apps/miniapp/src/features/live/bid-prompts.ts` (the answer per `Me.userId`
  and drop in `sessionStorage`, `"1"`/`"0"`; pure `bidStep` → ask / C1 / send). Sheet: `bid-sheet.tsx` (`BidSheet`:
  one `Sheet`, steps `ask` and `c1`). Room: `live-room-screen.tsx` `RoomBar` (`freeTokensFirst` from the answer, the
  tap → `bidStep`, the answer handler, the closing rule). Copy: four `live.freeAsk*` keys, am drafted. e2e: two screen
  states, the demo spec answers the ask.
- **Where the risk is.** Money: a paid bid must leave only from a button showing its fee, and `useFreeToken` must
  match the label (both come from one `roomState` button). The answer handler's send on Yes (a later bid) and the
  reuse of the sheet's buttons across steps (the tap latch then swallows a double tap's second tap — tested).
- **The user's decisions (plan gate, 23 Nov 2026):** D1 as written — on a later bid Yes sends at once, No only closes
  and the priced button takes the next tap; no new copy about money.
- **Not done on purpose:** changing the answer later in the drop; `FLAG_OFF` naming its flag (F06b's pending
  contract request); reading which tokens are usable.
- Contract 0.10.0 was synced and merged into local main before this branch (`ca411b6`); it isn't in this diff.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit, golden, i18n keys, contract types, format, static export | PASS | `pnpm check` (in `pnpm verify`) |
| static export build (live and mock) | PASS | `pnpm build`, `pnpm build:mock` |
| size-limit | PASS | `pnpm size` |
| Playwright: live build 14, static (mock, e2e + axe) 234, dev 2, stories 234 | PASS, no retries | `pnpm verify` |

`pnpm verify` on `db72709`: exit 0, first run, no flaky test. Unit: mini-app 745, ui 449, api 444, live 203, core-ts
140 (golden rows included), config 57, i18n 19, telebirr 15, scripts 118.

**Size-limit (gzipped, budget 300 kB):** `/drop/live` 266.08 kB (F06e final 265.53: +0.55, of which the 0.10.0
sync's `packages/live` change is part — it was merged into main before this branch), `/drop` 265.47, `/` 257.5,
`/welcome` 248.4, every other route 244.4–244.57.

## Self-review
- **Server is right:** nothing new is shown before the server answers; the bid's lock, 201/409 handling and
  invalidations are F06b's, untouched. The ask shows `user.freeTokens` as the room already counts it.
- **Money:** no amount added; no `/ 100`, `toFixed`, `parseFloat`. `useFreeToken = button.free === true` and the
  label come from the same `roomState` button; No never sends (D1); a token bid's balance is asserted unchanged.
- **Clock:** no timers or `Date.now()` added; every send still goes through `send()`, which re-reads the clock at
  the tap (F06b B9).
- **Idempotency:** unchanged — one key per send, made in `bidding.bid`; the ask makes no key. Bodies asserted in MSW.
- **New values:** `freeTokensFirst` is read only by `roomState` (grep); the ask's count is `user.freeTokens`, the
  same value the hint `hintFree` shows.
- **Async tests:** each assertion on bids follows `run()` past the request; the double-tap test waits past the
  latch before the real tap.
- **Static export:** no route, config or server feature added (`check-static-export` OK).
- **Boundaries and privacy:** no package boundary touched; storage holds `"1"`/`"0"` under the user id and drop id.
- **Copy:** all four strings in en and am via `packages/i18n`; none of design-spec §7's banned words.
- **Screens:** `live-free-ask` and `live-c1-free`, am and en (below).
- **Docs:** plan's Files and AC → tests match the code (AC table rewritten with the real test names).

## Tests proven
Each new test, green, then the behaviour broken once (see it fail), then restored.

| Test | What was broken | Failed |
| --- | --- | --- |
| "a later bid: asked once; No sends nothing…" | No sends at once (`if (step === "send")` without `&& yes`) | yes |
| "a later bid: asked once…", "a first bid: the ask, then C1…" | the button ignores the answer (`freeTokensFirst: true`) | both |
| "asks while free bids are held…", "a first bid: the ask, then C1…", "a first bid: Yes → C1's…" | C1 checked before the ask in `bidStep` | all three |
| "a first bid: the ask, then C1…" | dismissing the ask keeps yes | yes |
| "the state changes under the ask…" | no closing rule (`open={sheet !== null}`) | yes |
| "a later bid: Yes sends the free bid at once…" | Yes doesn't send on a later bid | yes |
| "a later bid: asked once…", "a first bid: the ask, then C1…" | `useFreeToken: true` always | both |
| "no user id yet: no ask…" | ask without a user id | yes |
| "a first bid: the ask, then C1…", "a first bid: Yes → C1's… double tap…" | C1 a separate dialog (`key="c1"` on its `Sheet`) | both |
| (sync, `packages/live`) the four "coalesced" rows, its feed tests | gap on `seq` instead of `fromSeq`; rows from `bid` only; no overlap filter | 5, 2, 1 |

## Screens
| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| — (C1 flow, no frame) | the ask on a later bid | `live-free-ask-am.png` | `live-free-ask-en.png` | yes: §3 sheet (title, body, primary, text button), 48 px buttons, Amharic body readable, nothing truncated at 360 px |
| — (C1 flow, no frame) | C1 after Yes ("Got it, use a free bid") | `live-c1-free-am.png` | `live-c1-free-en.png` | yes: F06b's C1 rows and amounts from the API, the free bid's button |

C1 after No is F06b's `live-c1-sheet` (re-shot, unchanged).
