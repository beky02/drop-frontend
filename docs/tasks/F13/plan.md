# F13 plan: paid bids only

**Plan gate (24 Nov 2026):** approved by the user. D1 (F3 copy): "Delete as planned".

## Understanding
On 24 Nov 2026 the product owner removed free bidding (ADR-F09): every bid is paid from the DROP balance, and a user
who can't cover the next fee tops up. This task deletes the mini-app's free-bid path: F06d's "Use free bids first?"
ask and its per-drop memory, the free labels on the bid button, C1 and the placed toast, Home's free-bids chip, the
free-bid demo room, the mock's token payment and every free-bid string. Every bid then sends `useFreeToken: false`
(still required by contract 0.12.0), and no app code reads `freeTokens`. The contract keeps the fields until
drop-backend lands request 018. F13 doesn't wait for it.

## Doc conflicts and decisions
- **design-spec §8.7 applies** (paid bids only): the A2 chip, the bid button and C1 labels and the ask go. §8.5 (free
  *entry*) stays: `joinFree`, `ctaFree`, `closesFree`, `rulesFree`, `freeTitle`, `noteFree`, Home's `free` state and
  the stories `JoinFree` / `FeeTable › Free` are about a 0 entry fee, not free bids.
- **D1, F3 How it works copy (asked at the gate: copy about money).** A search for free bids finds two lines the spec
  doesn't name, both from F10b:
  - `how.bidding.4` "Free bids work like paid bids: the same clock reset and the same bid limit.": delete the line (en
    and am) and renumber `bidding.5` → `bidding.4`, so the Bidding list has 5 items.
  - `how.cancel.0` "Everything you paid in that drop comes back to your DROP balance, and your free bids come back
    too.": keep the first clause only, "Everything you paid in that drop comes back to your DROP balance." Amharic:
    "በዚያ ጨረታ የከፈሉት ሁሉ ወደ DROP ቀሪ ሂሳብዎ ይመለሳል።" Both changes only delete text. No new wording.
- **D2, AC 4's search.** The contract still requires `freeTokens` on `Me`, `Wallet` and WS `you`, and `useFreeToken`
  on `BidRequest`. So the search still finds: `useFreeToken: false`; `freeTokens: 0` in mock fixtures, samples and
  test data (the shape the contract requires); and the F13 tests that set tokens above 0 to prove they are ignored
  (`bid.test.tsx`, `store.test.ts`, `home.test.tsx`).
  App code (`apps/miniapp/src` outside tests) reads no `freeTokens` and has no `free` bid flag.
- **D3, the mock's bid.** It pays every bid from the balance and answers `paidWith: "BALANCE"`, whatever
  `useFreeToken` says. Tokens are never granted (ADR-F09, request 018 rule 1), and the fixtures hold 0, so with
  contract data this matches 0.12.0. README "What the mock decides" drops "free tokens".
- **D4, `paidWith`.** `bidAnswerOf` no longer reads it. A bid sent with `useFreeToken: false` is paid from the
  balance (contract `POST /bids`), so the toast always names the fee.
- **D5, C1's memory stays** (`bidPrompts.confirmed/confirm`, F06b B13). `freeFirst`, `chooseFree` and `subscribe`
  (only the ask's answer was subscribed to) go. `bidStep` returns `"c1" | "send"`.
- **D6, C1 closes when its fee changes under it.** The F06d M2 rule stays, keyed by the fee only (`fee:<santim>`);
  the "free" key goes.
- **D7, `TicketIcon`.** Only `FreeBidsChip` used it. It is removed with the chip (the export and `icons.tsx`).
- **D8, the "all used" hint.** "You've reached the ETB 168 max" still shows only when `spentSantim` equals the max,
  so a server value is never assumed. The comment saying a token bid leaves it under goes. `SpendBar`'s "amber with no
  bids left" stays as it is, with its comment and test name reworded.
- **Assumption:** the frontend-patterns skill and `apps/miniapp/src/features/README.md` don't mention free bids (a
  search finds nothing), so `.claude/` isn't edited.
- **Settled, not a conflict:** the "feed's Free bid tag" in the spec is `live.freeBid`, the placed toast's body when the
  user isn't leading (`bodyOf(false)`). The feed rows have no tag.

## Design
No new API call, query, idempotency key or amount. What changes:
- **Bid** (`use-bid.ts`): `bid({ expectedBidNumber })`. `BidVariables` loses `useFreeToken`, and the request body is
  `{ expectedBidNumber, useFreeToken: false }`. One key per tap, as before (B1/B2 unchanged).
- **Room state** (`room-state.ts`): `RoomInput.freeTokensFirst`, `RoomButton.free` and the `hintFree` hint go. The
  limit check charges `feeSantim`, and C9a shows whenever `balanceSantim < feeSantim`.
- **User state** (`user-state.ts`): `UserState.freeTokens` goes (not read from `you` or `/wallet`).
- **Live room** (`live-room-screen.tsx`): `sheet` is `"c1" | null`. The `answer` callback, the `freeFirst` store
  subscription and the `freeTokens` reads go. The tap opens C1 on a first unconfirmed bid, otherwise it sends.
- **Sheet** (`bid-sheet.tsx`): C1 only, with "Got it, bid ETB 2" (`live.sheetOk` with the fee).
- **Answer** (`bid-answer.ts`): `placed` loses `free`. The toast body is `placedBody` with the fee when leading,
  otherwise the fee.
- **UI** (`packages/ui`): `BidButton` loses `free`, `Chip` loses `FreeBidsChip`, and their stories and README rows
  are updated.
- **Home** (`home-screen.tsx`): the balance chip only.
- **Mocks/demo:** `fixtures.ts` `freeTokens: 0`; `handlers.ts` always pays from the balance; `samples.ts` (the
  stories' `you`) `freeTokens: 0`; `demo.ts` loses the `free-bid` room and the `paying` rewrite (a no-op once the
  samples hold 0); `align.ts` stops copying `you.freeTokens` into the mock; `sim.ts` sends `freeTokens: 0`.
- **Error codes:** unchanged. `FLAG_OFF`'s comment loses "(or free tokens)".
- **i18n keys deleted (am + en):** `home.freeBids`, `live.bidFree`, `live.bidBackFree`, `live.hintFree`,
  `live.sheetOkFree`, `live.freeAskTitle`, `live.freeAskBody`, `live.freeAskYes`, `live.freeAskNo`, `live.placedFree`,
  `live.freeBid`, `wallet.free`; `how.bidding.4` (5 → 4), and `how.cancel.0` shortened (D1). None are added.

## Screens and states
| Frame | Route or sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| A2 | `/` | Live tab, the balance chip, no free-bids chip | MSW default (`freeTokens: 0`) | `A2-home-live-{am,en}` |
| C1 | `/drop/live` | not yet bid: "Bid · ETB 2" | fake-WS `c1-not-yet` | `C1-c1-not-yet-{am,en}` |
| C1 | `/drop/live` sheet | first-bid sheet "Got it, bid ETB 2" | fake-WS `c1-sheet` | `C1-c1-sheet-{am,en}` |
| C3 | `/drop/live` | placed toast with the fee | fake-WS `c3-accepted` | `C3-c3-accepted-{am,en}` |
| C5 | `/drop/live` | outbid: "Bid back · ETB 10" | fake-WS `c5-outbid` | `C5-c5-outbid-{am,en}` |
| F3 | `/settings/how` | the Bidding list (5 lines), the cancel line | `reachHow` default / `more` | `F3-how-{default,more}-{am,en}` |
| — | removed | `free-bid`, `free-ask`, `free-ask-no`, `c1-free`; stories `chip--free-bids`, `bid-button--free` | — | none |

(Names follow `e2e/screens.spec.ts`; I check the exact file names when I take the shots.)

## Files
**Mini-app**
- `apps/miniapp/src/features/live/use-bid.ts`: `useFreeToken: false` constant; no variable.
- `apps/miniapp/src/features/live/room-state.ts`: no token path, `free` or `hintFree`.
- `apps/miniapp/src/features/live/user-state.ts`: no `freeTokens`.
- `apps/miniapp/src/features/live/bid-prompts.ts`: C1 memory only; `bidStep` without the ask.
- `apps/miniapp/src/features/live/bid-sheet.tsx`: C1 only.
- `apps/miniapp/src/features/live/bid-answer.ts`: no `free`.
- `apps/miniapp/src/features/live/live-room-screen.tsx`: no ask, no free labels or hint.
- `apps/miniapp/src/features/home/home-screen.tsx`, `use-home.ts`: no free-bids chip; comment.
- `apps/miniapp/src/features/wait/readiness.ts`: comments only.
- `apps/miniapp/src/features/how/how-screen.tsx`: the Bidding list has 5 lines (D1).
- `apps/miniapp/src/lib/live-demo/align.ts`, `sim.ts`: no token sync; the sim's `you` has `freeTokens: 0`.
- `apps/miniapp/src/test/live-room.tsx`: comment.

**Packages**
- `packages/ui/src/bid-button/BidButton.tsx`, `.stories.tsx`, `.test.tsx`: no `free`.
- `packages/ui/src/chip/Chip.tsx`, `.stories.tsx`, `.test.tsx`, `packages/ui/src/icons.tsx`,
  `packages/ui/src/index.ts`: no `FreeBidsChip` or `TicketIcon`.
- `packages/ui/src/spend-bar/SpendBar.tsx`, `.test.tsx`: wording (D8).
- `packages/ui/src/stories.test.tsx`: coverage without `FreeBids` or `Free`.
- `packages/ui/README.md`: the chip and button rows.
- `packages/i18n/src/messages/{en,am}.json`, `packages/i18n/README.md`: keys deleted, D1, the draft list.
- `packages/api/src/mocks/fixtures.ts`, `handlers.ts`, `packages/api/README.md`: 0 tokens, balance only (D3).
- `packages/api/src/queries.ts`: `walletQuery`'s comment (no "free tokens"; added while building).
- `packages/core-ts/src/fees.ts`, `limits.ts`, `README.md`, `apps/miniapp/src/features/result/result-screen.tsx`:
  comments only, their token clauses dropped (review Q4, added in the fix round).
- `packages/live/src/testing/samples.ts`, `demo.ts`: 0 tokens, no `free-bid` room.

**Tests (updated or deleted)**
- `apps/miniapp/src/features/live/bid.test.tsx`: delete the "a free bid" and "Use free bids first?" blocks and the
  F06d C1-closes-when-free test (its focus-return and re-tap checks moved into "C1 closes when the fee it named
  changes"); add "paid bids only (F13, ADR-F09)" (AC 1, AC 2).
- `apps/miniapp/src/features/live/bid-prompts.test.ts`, `room-state.test.ts`, `user-state.test.ts`,
  `bid-answer.test.ts`, `live-room.test.tsx`: drop the token cases and overrides.
- `apps/miniapp/src/features/home/home.test.tsx`: no chip even when the server says `freeTokens: 3` (AC 3).
- `apps/miniapp/src/features/how/how.test.tsx`: 5 Bidding lines; no free-bid text.
- `apps/miniapp/src/features/wait/wait-room.test.tsx`, `apps/miniapp/src/lib/live-demo/{align,panel}.test.ts*`:
  token cases and comments.
- `packages/api/src/mocks/{store,contract,fixtures}.test.ts`, `packages/api/src/{client,queries}.test.ts`,
  `packages/live/src/{ws-types.test.ts,testing/demo.test.ts}`: 0 tokens; the mock's "free token pays" becomes "paid
  from the balance whatever `useFreeToken` says".

**e2e**
- `e2e/live-room.ts`: the free states go, along with `paying` and `alignMock`'s tokens.
- `e2e/live-demo.spec.ts`: the free-bid room goes; the F06g fast drop uses paid bids (`Bid · ETB 2`, "Got it, bid
  ETB 2", `Bid back · ETB …`).
- `e2e/live-demo.ts`, `e2e/live-demo.test.ts`, `e2e/live-room.spec.ts`, `e2e/wait-room.ts`, `e2e/stories.ts`: room
  list, redundant token lines, comments.

**Docs**
- `docs/tasks/F13/{plan,report}.md`, `spec.md`, `docs/tasks/README.md`: status.
- `docs/tasks/F06d/spec.md`: the superseded note goes in the frontmatter comment (Phase 4).

## Acceptance criteria → tests
| AC | Test | How it proves the AC |
| --- | --- | --- |
| 1 | `bid.test.tsx` › "paid bids only (F13, ADR-F09)" › "a later bid with tokens on you and /me: Bid back · ETB 10, no ask, the body says useFreeToken: false (AC 1)" | `you.freeTokens: 2` and `mock.db.me.freeTokens = 2`. Tap → the MSW bid body is `{ expectedBidNumber: 5, useFreeToken: false }` and the toast names ETB 10. Red on main (the button reads "Bid back · free bid" and the ask opens). |
| 1 | `store.test.ts` › "every bid is paid from the balance, also with useFreeToken: true and tokens held (ADR-F09)" | the mock charges the balance and answers `paidWith: "BALANCE"` (D3) |
| 2 | `bid.test.tsx` › "paid bids only (F13, ADR-F09)" › "a first bid with tokens held goes straight to C1: Got it, bid ETB 2 sends false (AC 1, AC 2)" (en) + "Amharic: the button, C1 and the toast name the fee (AC 2)" (am) | no "Use free bids first?" dialog; C1's button names the fee; the body is `false`; the toast says "ETB 2" |
| 2 | `room-state.test.ts` › "paid bids only (F13, ADR-F09): the balance pays every bid" › "the button names the fee and its bid number…" + "the fee counts toward the daily limit, and a balance short of it tops up" | `ready`/`back` carry `feeSantim` and the bid number only; the hint is `next`; the limit check charges the fee; C9a when the balance is short (`UserState` has no `freeTokens` to pass) |
| 2 | `e2e/live-demo.spec.ts` › F06g fast drop | the real room: "Bid · ETB 2" → C1 → "Bid #1 placed." → "Bid back · ETB …" |
| 3 | `home.test.tsx` › "the server's balance goes to the wallet; no free-bids chip, even when the server reports some (F13 AC 3)" | `freeTokens = 3` in the mock; the balance chip shows; there's no "free bid" text |
| 3 | screenshots `A2-home-live-{am,en}` | the chip row at 360 × 800 |
| 4 | `rg -i "free ?bid\|freeToken\|useFreeToken: true\|FREE_TOKEN" apps packages e2e` (except `schema.d.ts`, `ws-types.ts`) and `pnpm check`'s i18n key check | output pasted in report.md; only D2's hits |
| 5 | `pnpm verify` (e2e includes the F06g fast drop) + size-limit vs F10b's figures | report.md |

## Risks
- **Money:** the bid body is the one money change. AC 1's test asserts it in MSW with tokens on both sources. The
  limit check now always charges the fee (it used to charge 0 for a token), so C9c and C9a can show where a token
  once hid them. That's correct for paid bids, and `room-state.test.ts` covers both.
- **Live/clock:** C1's open/close rule (F06f M2) keeps the fee key; the tests "C1 closes when the fee it named changes"
  and "a double tap on the bar's first bid doesn't confirm C1" stay. Nothing changes in the bid lock.
- **Privacy/security:** `sessionStorage` writes go down (the ask's keys are no longer written). No new storage.
- **a11y:** the sheet loses its `ask` step, so `step` is always `"c1"`, and the dialog name is C1's title.
- **Bundle:** deletions only, so every route should shrink a little. Checked against F10b's figures.

## Out of scope
- The contract fields and `schema.d.ts`/`ws-types.ts` (request 018, then a sync).
- Top-up flows (F07b, F06c), the wallet (F10c, where F1's "+ 2 free bids" was never built), the practice drop (F08b,
  `live.hintPractice` "Practice bids are free and don't count" stays).
- `docs/design/copy/*.json` (the design's export).
- The `sessionStorage` entries an earlier build wrote (`drop.bid.free.*`): never read again, and they go when the tab
  closes.

## Sub-tasks
None. One concern, mostly deletions (estimate: ~1,000 lines removed, ~200 changed).
