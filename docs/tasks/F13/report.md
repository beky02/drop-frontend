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
- **Not done:** contract fields ([request 018](../../contract-requests/018-paid-bids-only.md)), top-up flows, wallet,
  practice drop, `docs/design/copy/*.json`.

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

First `pnpm verify`: exit 0 on `f732f76`, no retries.

**Final `pnpm verify` (after the review fixes, on `2aa87bc`): exit 0.** `pnpm check` (miniapp 980 tests, the rest as
above), build, size-limit, live 14 passed, static 384 + 10 passed on retry, stories 250 + 6 passed on retry, dev 2.
**The 16 retries are the machine, not the code:** each first failure is `ENOSPC: no space left on device` while
Playwright wrote its traces (the disk is at 100 %, 630 MB free of 460 GB). The tests that hit it (axe on live-room
spectator/paused/syncing/loading/offline and limits sheets, the StartCountdown and States stories) aren't touched by
F13, and they all passed on retry. Size-limit on the final run: `/drop/live` 273.63, `/` 264.91, `/settings/how`
257.7, `/wallet` 251.8, the rest as above (every route still smaller than main).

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
| `bid.test.tsx` › "after Got it, a double tap's second tap on the bar sends nothing more: one bid, one key (review L1, was M3)" (fix round) | `sending: false` in the room state **and** `bid()` without its `pending` guard: 2 bids, failed (either layer alone still holds it: the bar is already `sending` when the second tap lands) |
| `bid.test.tsx` › "the deadline passes while C1 is open: Got it sends nothing and shows ended (review L2, B9)" (fix round) | red before the fix (C1 kept as confirmed past 0:00); green after `prompts.confirm` moved behind `atZero()` |
| `bid.test.tsx` › "C1 closes when the fee it named changes under it" (guards the Q1 rewrite) | `sheetFits` without the `feeSantim === c1Fee` check: failed |
| `home.test.tsx` › AC 3 test after Q2 (the header's text) | a bare `<span>{freeTokens}</span>` in the header: failed (the old row check would have missed a span outside the row) |
| `bid.test.tsx` › "a new fee in the same moment as the tap…" (review Q1) | not provable: passes before and after the rewrite (the fake socket delivers asynchronously, so tap and `you` can't share a batch); kept as a guard |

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
One pass on `4b8a329` (code `f732f76`): **all eight PASS** (spec, quality, money, live-clock, design, a11y-i18n, perf,
contract), no BLOCKER or MAJOR. Security wasn't on the panel: `touches_security: false`, and the only storage change is
that F06d's `drop.bid.free.*` key is no longer written. Fixes in `2aa87bc`; nobody re-reviewed them (the user's rule).

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| Q1 | quality | MINOR | C1 kept two states (`sheet`, `c1Named`) with render-phase syncing, a leftover of the ask | fixed in `2aa87bc`: one `c1Fee` set from the tapped button; guarded by "C1 closes when the fee it named changes" (proven); the claimed same-batch race doesn't reproduce in the harness (Tests proven) |
| Q2 | quality | MINOR | Home's chip row wrapped one chip; the AC 3 test checked the wrapper | fixed in `2aa87bc`: chip straight in the header; the test checks the header's text (proven) |
| Q3 | quality | MINOR | `FIRST`, `firstBidMock`, `normalizer` copied three times in `bid.test.tsx` | fixed in `2aa87bc`: module scope |
| Q4 | quality | MINOR | "free-token"/"token bid" comments AC 4's search missed (`core-ts` fees/limits/README, `result-screen.tsx`, a `room-state.test.ts` name) | fixed in `2aa87bc`; AC 4 search widened (`free.?token\|token bid`: no hit outside the contract fields) |
| L1 | live-clock | MINOR | the deleted M3 test (double tap after a sheet's send) had no C1 version | fixed in `2aa87bc`: test added and proven; the stale-`pending` race it worried about doesn't reproduce (the bar is `sending` within the same act), so no code change — follow-up if it shows on a device |
| L2 | live-clock | MINOR | no C1 test for "Got it" after 0:00; C1 kept as confirmed before the clock check | fixed in `2aa87bc`: test (red → green) and `prompts.confirm` behind `atZero()` |
| L3 | live-clock | MINOR (pre-existing) | `hush()`'s timer isn't cleared on unmount (a no-op setState) | follow-up (backlog, live room polish) |
| A1 | a11y-i18n | MINOR | no live-room test that C1 opened from the bar takes focus to its title | fixed in `2aa87bc` (en and am tests) |
| C1 | contract | MINOR | the mock (and its test) pay from the balance with `useFreeToken: true` and tokens held, unlike 0.12.0; comments said it as if 018 were contract | fixed in `2aa87bc`: test, handler comment and README say it models proposed request 018 ahead of 0.12.0, to check at its sync; behaviour kept (the spec asks for it) |
| C2 / S1 | contract, spec | MINOR | no "Contract requests" section linking 018 | fixed (below) |
| S2 | spec | MINOR | Gaps still a placeholder | fixed (below) |
| S3 | spec | MINOR | plan listed `sim.test.ts` as changed (it already sent `false`) | fixed in the plan |
| D1 / D3 | design | MINOR | other Home states and the BidButton stories not re-shot | fixed: `pnpm screens --grep "home-\|live-c1-\|DesignSystem-bidbutton"`, 56 shots, checked (balance chip alone; "Bid back · ETB 10") |
| D2 | design (+ a11y note) | MINOR | screenshots of removed states left in `e2e/screenshots/` | fixed: the 10 orphaned PNGs deleted (gitignored output) |
| D4 | design | MINOR (pre-existing) | Amharic feed rows for "(እርስዎ)" wrap the time onto a third line (~72 px) | follow-up (backlog, live room polish) |
| M1 | money | MINOR (pre-existing) | the mock bid handler never answers `LIMIT_REACHED_*` | rejected for F13: by design the mock never decides limits ("use a scenario", `packages/api/README.md`); noted for F06h's connected demo |
| M2 | money | MINOR (pre-existing) | `how.bidding.2` hard-codes "up to 10 bids" | follow-up (copy, needs product wording) |

Notes: perf measured every route smaller than main (no runtime cost; the store subscription is gone). Design noted
the clock reading 1:01 right after a reset into a 1:00 phase in two shots (clock code not in this diff): follow-up.
a11y noted two long comment lines: rewrapped.

## Gaps
- The contract still carries `useFreeToken`, `paidWith: FREE_TOKEN` and `freeTokens` until drop-backend lands request
  018 and a `contracts: sync`; until then a 0.12.0 server could still grant tokens that no screen shows (the app never
  uses them).
- The mock pays from the balance even when a test hands it tokens with `useFreeToken: true` (models 018, review C1).
- L1's stale-render race and Q1's same-batch `you` can't be produced with jsdom and the fake socket; covered only by
  the guards above.
- No exported frames: screens compared against design-spec §3, §5, §8.7.
- The final `pnpm verify` ran on a full disk: 16 Playwright tests passed only on retry, every first error `ENOSPC`
  (trace writes). Re-run `pnpm verify` once there is space to see a clean run.
- Old `sessionStorage` entries `drop.bid.free.*` from earlier builds stay until the tab closes (never read).

## What changed
- Every bid sends `useFreeToken: false`; no app code reads `freeTokens` or `paidWith` (ADR-F09).
- F06d's "Use free bids first?" step and its stored answer are gone: a first bid goes straight to C1, a later bid
  straight to the request; C1 is one fee-keyed state and isn't kept as confirmed past 0:00.
- The bid button, C1 and the placed toast always name the ETB fee; the limit check and C9a count the fee.
- Home shows the balance chip only (`FreeBidsChip`, `TicketIcon` removed); How it works lost the free-bid rule and
  the token clause of the cancel line (am and en).
- Mocks, stories, the demo panel and e2e have no tokens and no free-bid room; the F06g fast drop bids ETB 2, then
  ETB 3. Every route is 0.44–1.14 kB smaller.

## Deviations from the design
None. design-spec §8.7 is implemented as written; C5's screenshot shows "Bid back · ETB 15" because that e2e state is
bid 6 (the spec's ETB 10 is its example).

## Contract requests
- [018 — paid bids only: stop granting free tokens, deprecate the token fields](../../contract-requests/018-paid-bids-only.md)
  (status `proposed`, written 24 Nov 2026, **not yet raised in drop-backend**). F13 doesn't wait for it; when it lands,
  a `contracts: sync` removes the fields and the mock's "models 018" notes (handlers, README, `store.test.ts`) are
  checked again.

## Follow-ups
In `docs/tasks/BACKLOG.md`:
- Live room polish: Amharic feed rows wrap the time for "(እርስዎ)" (`F13 D4`); clear `hush()`'s timer on unmount
  (`F13 L3`); the clock reading 1:01 just after a reset into a 1:00 phase (`F13` design note); if the double-tap race
  after "Got it" ever shows on a device, `hush()` in `onConfirm` or an in-flight ref in `bid()` (`F13 L1`).
- F06h: whether the connected demo needs the mock to answer `LIMIT_REACHED_*` (`F13 M1`).
- Copy: "You have up to 10 bids in a drop" names a number the API decides (`F13 M2`).
