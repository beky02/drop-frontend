# F13 report: paid bids only

## Review brief
- **What changed:** the mini-app has one way to bid, paid from the balance (ADR-F09).
  - **Bid:** `use-bid.ts` sends `{ expectedBidNumber, useFreeToken: false }` on every bid; `BidVariables` and `bid()`
    lose `useFreeToken`. `bid-answer.ts` no longer reads `paidWith`.
  - **Room:** `room-state.ts` loses `freeTokensFirst`, the `free` button flag and `hintFree`; the limit check charges
    the fee and C9a shows whenever the balance is short. `user-state.ts` drops `freeTokens`. `live-room-screen.tsx`,
    `bid-sheet.tsx` and `bid-prompts.ts` lose F06d's "Use free bids first?" step and its stored answer; C1 is the only
    sheet, and it still closes when its fee changes under it.
  - **UI kit/Home/F3:** `BidButton` loses `free`; `FreeBidsChip` and `TicketIcon` are gone; Home shows the balance
    chip only; How it works loses the free-bid rule and the cancel line's token clause (user's call, plan D1).
  - **i18n:** 12 keys deleted per locale (+ `how.bidding.4`); no key added.
  - **Mocks/demo/e2e:** fixtures and the stories hold `freeTokens: 0`; the mock's bid handler always pays from the
    balance; the demo's `free-bid` room and the e2e free states are gone; the F06g fast drop bids "ETB 2" / "ETB 3".
- **Risk:** the bid body (AC 1 test asserts it with tokens on `you` and `/me`); the limit and top-up checks now always
  count the fee (`room-state.test.ts`); C1's open/close rule rekeyed to the fee.
- **User's decisions:** plan approved; D1 F3 copy "Delete as planned".
- **Not done:** contract fields (request 018), top-up flows, wallet, practice drop, `docs/design/copy/*.json`.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests, golden, i18n keys, contract types, Prettier, static export (source) | PASS | `pnpm check` (inside `pnpm verify`): api 1,245 · ui 493 · live 221 · core-ts 164 · i18n 19 · telebirr 15 · config 57 · miniapp 977 · scripts/e2e 118 tests; 9 lint warnings, the same 9 as on main |
| static export build (live) | PASS | `pnpm build` |
| size-limit (300 kB) | PASS | `pnpm size` (figures below) |
| Playwright live project | PASS | 14 passed |
| Playwright static project (mock build, includes axe a11y and the F06g fast drop) | PASS | 394 passed (2.5 min) |
| Playwright dev project | PASS | 256 passed |
| Storybook build + stories project | PASS | 2 passed |
| Flaky (passed only on retry) | none | no retries in the log |

Final `pnpm verify`: exit 0 (run on `f732f76`).

Size-limit, live build, gzipped first load. Main (`a110681`, measured in a separate worktree the same day) → F13:
`/drop/live` 274.81 → 273.67 (−1.14), `/drop` 273.76 → 273.2, `/drop/wait` 265.83 → 265.3, `/drop/result` 265.83 →
265.27, `/` 265.5 → 264.92, `/claim` 265.44 → 264.93, `/settings/fairness` 265.37 → 264.86, `/settings/limits` 264.41
→ 263.9, `/settings` 263.73 → 263.22, `/settings/how` 258.26 → 257.69, `/welcome` 256.26 → 255.75, `/settings/help`
252.27 → 251.83, `/practice` 252.25 → 251.81, `/wallet` 252.23 → 251.79. Every route shrank (the deleted strings ship
in both locales on every route, F10a P1). F10b's report figures predate its last fixes (its `/settings/fairness`
264.75 is below main's 265.37), so main was measured directly.

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | PASS | `bid.test.tsx` › "a later bid with tokens on you and /me: Bid back · ETB 10, no ask, the body says useFreeToken: false (AC 1)" and "a first bid with tokens held goes straight to C1…" (both red on the pre-F13 code: the button read "Bid · free bid"); `store.test.ts` › "every bid is paid from the balance, also with useFreeToken: true and tokens held (ADR-F09)" |
| 2 | PASS | `bid.test.tsx` › "a first bid with tokens held goes straight to C1: Got it, bid ETB 2 sends false (AC 1, AC 2)" (en), "Amharic: the button, C1 and the toast name the fee (AC 2)" (am); `room-state.test.ts` › "paid bids only (F13, ADR-F09)…"; screens `live-c1-not-yet`, `live-c1-sheet`, `live-c3-accepted`, `live-c5-outbid` (am, en) |
| 3 | PASS | `home.test.tsx` › "the server's balance goes to the wallet; no free-bids chip, even when the server reports some (F13 AC 3)"; screens `home-live-en.png`, `home-live-am.png` |
| 4 | PASS | search output below; `pnpm check`'s i18n key check: "am has every en key with the same placeholders" |
| 5 | PASS | `pnpm verify` exit 0; `e2e/live-demo.spec.ts` F06g fast drop passed with "Bid · ETB 2" → C1 "Got it, bid ETB 2" → "Bid back · ETB 3"; size-limit: every route smaller than main (above) |

AC 4 search: `rg -i "free ?bid|freeToken|useFreeToken: true|FREE_TOKEN" apps packages e2e` (except `schema.d.ts`,
`ws-types.ts`, build output). Every hit is one of these (plan D2):
- `useFreeToken: false`: the request body in `use-bid.ts` and the test bodies that assert it;
- `freeTokens: 0`: mock fixtures (`fixtures.ts`), the stories' `you` (`samples.ts`), the sim's `you` (`sim.ts`) and
  typed contract shapes in tests (`client.test.ts`, `queries.test.ts`, `ws-types.test.ts`, `user-state.test.ts`,
  `kept-order.test.tsx`, `fixtures.test.ts`, `e2e/live-demo.test.ts`); the mock assembling `/wallet` from `me`
  (`handlers.ts:128`);
- the F13 tests that set tokens above 0 to prove they're ignored (`bid.test.tsx`, `store.test.ts`, `home.test.tsx`)
  and the negative text checks (`home.test.tsx`, `how.test.tsx`, `demo.test.ts`);
- comments naming ADR-F09 (`user-state.ts:2`, `bid-answer.ts:45`, `handlers.ts:439`, `contract.test.ts:423`,
  `packages/api/README.md`).
No app code reads `freeTokens`, and nothing sends `useFreeToken: true` or reads `FREE_TOKEN`.

## Tests proven
| Test | What was broken to see it fail |
| --- | --- |
| `bid.test.tsx` › paid bids only (all 3) | red before the change (pre-F13 room: "Bid · free bid" / "ይጫረቱ · ነፃ ቢድ"); then `use-bid.ts` sending `useFreeToken: true`: all 3 failed |
| `room-state.test.ts` › "the fee counts toward the daily limit, and a balance short of it tops up" | `chargeSantim: 0` (the old token path): failed; separately `balanceSantim < 0` in place of `< feeSantim`: failed |
| `store.test.ts` › "every bid is paid from the balance, also with useFreeToken: true…" | red before the change (fixture held 2 tokens); then `paidWith` back to `FREE_TOKEN` when asked and held: failed |
| `home.test.tsx` › "…no free-bids chip, even when the server reports some (F13 AC 3)" | a "{n} free bids" span rendered next to the balance chip: failed |
| `how.test.tsx` › "shows every section, in order, under one h1" | the cancel line's token clause put back in `en.json`: failed |

## Self-review
- **Server is right:** unchanged; nothing shows leading, balance or bids before the server; the bid still locks until
  `201`/`409` (existing B1–B8 tests pass).
- **Money:** santim throughout; the limit check and C9a now use the fee itself (no 0 charge); no new literal amounts.
- **Clock:** untouched.
- **Idempotency:** one key per tap unchanged; the bid body is asserted in MSW (AC 1).
- **New values:** `useFreeToken: false` is set in one place (`use-bid.ts:214`); the sim and samples send
  `freeTokens: 0` (contract shape only).
- **Async tests:** the F13 tests assert after `open()` (socket, sub, reply) and after the tap's request is answered.
- **Static export:** no route, config or server feature changed; build check in the gate.
- **Boundaries and privacy:** no imports across boundaries added; `sessionStorage` writes go down (no `drop.bid.free.*`).
- **Copy:** deletions only; no banned words; am and en in step (i18n key check).
- **Screens:** every row of the plan's table has am and en shots (below).
- **Docs:** plan's Files and AC→tests updated to the built names (room-state test, `queries.ts` comment).

## Screens
| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| A2 | `home-live` | ✓ | ✓ | yes: the balance chip alone in the header |
| C1 | `live-c1-not-yet` | ✓ | ✓ | yes: "Bid · ETB 2" |
| C1 | `live-c1-sheet` | ✓ | ✓ | yes: "Got it, bid ETB 2" / "ገባኝ፣ በETB 2 ልጫረት"; max ETB 168 |
| C3 | `live-c3-accepted` | ✓ | ✓ | yes: "Bid #5 placed. ETB 10 · you're leading" |
| C5 | `live-c5-outbid` | ✓ | ✓ | yes: "Bid back · ETB 15" with the next-fee hint (the state's bid 6) |
| F3 | `how-default`, `how-more` | ✓ | ✓ | yes: 5 bidding lines; cancel line without the token clause |
| DesignSystem | `chip-balance`, `chip-tag`, `chip-amounts` | ✓ | ✓ | yes (no free-bids story) |

Removed states: `live-free-bid`, `live-free-ask`, `live-free-ask-no`, `live-c1-free`, stories `chip--free-bids`,
`bidbutton--free`.

## Review findings
_(after the panel)_

## Gaps
_(after the gate)_
