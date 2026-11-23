# F06d — "Use free bids first?" once per drop — plan

Plan gate (23 Nov 2026): **approved** by the user as written — D1: on a later bid Yes sends at once, No closes and
the bar's priced button takes the next tap (no new copy about money).

Contract: 0.10.0 (synced and merged into local main just before this task, `ca411b6`). `POST /drops/{dropId}/bids`
and `BidRequest.useFreeToken` are unchanged since 0.5.0.

## Understanding
F06b always uses a free bid token first when the user state shows one (`user.freeTokens > 0`): the button reads
"Bid · free bid" and the bid goes with `useFreeToken: true`. PRD §6 says the app asks once per drop, "Use free bids
first?", default yes. F06d adds that ask as a step of the bid's sheet: on the first tap in a drop where the user
holds tokens and hasn't answered, before C1 on a first bid. The answer is kept per user and drop in this tab's
`sessionStorage`, becomes `roomState({ freeTokensFirst })`, and so decides both what the button shows and what
`useFreeToken` sends. Nothing about money is decided on the phone: the fee and the tokens are still the server's.

## Doc conflicts and decisions
**For the gate:**
- **D1 — What an answer does (spec AC 1 vs CLAUDE.md rule 7).** AC 1 says "'No' sends `useFreeToken: false` and the
  button shows the fee". The approved No label, "No, pay from my balance" (F06b Q2), has no price, and rule 7 says a
  chargeable action shows its ETB amount on its button. Proposal, no new copy:
  - **First bid** (C1 not confirmed): either answer goes on to C1 in the same sheet, whose button matches it
    ("Got it, use a free bid" / "Got it, bid ETB 2") and sends (F06b B13).
  - **Later bid** (the user got a token after their first bid, or reopened the app mid-drop): **Yes** sends the free
    bid at once, as C1's "Got it, use a free bid" does. **No** closes the sheet and sends nothing; the button now
    reads "Bid back · ETB 10" and the next tap pays. One extra tap, only once, and only on No.
  - Alternative (needs your copy): No reads "No, pay ETB 10 from my balance" and sends at once (am drafted). About
    +20 min: the paid state is worked out under the sheet, and when the balance is short No can't send.

**Decided (no product rule involved):**
- D2 **No user id yet** (`Me.userId` unknown, `knownOwner` null): no ask, the default (yes) applies, as in F06b.
  A choice nobody can be named for can't be kept, and asking again on every tap would make No a loop.
- D3 **The choice is kept on the answer**, not on the send: an answered ask followed by a dismissed C1 keeps it, so
  the next tap goes straight to C1. Dismissing the ask (Escape, the scrim) keeps nothing and sends nothing.
- D4 **When it asks:** a tap on `ready` or `back` while `user.freeTokens > 0` and this user has no answer for this
  drop. The default before an answer is yes (the button names a free bid, PRD).
- D5 **The ask closes when the state under it changes** (not biddable any more, or the tokens are gone), like C1
  (F06b Q3), and opens again only on a tap.
- D6 **"No" with a balance short of the fee:** the bar shows C9a's top-up; the tokens are kept, as chosen. No way to
  change the answer in this drop (spec: once per drop; a new tab asks again).
- D8 **Added after review (one pass, 23 Nov 2026):** the ask shows the bar's own approved hint `live.hintFree`
  ("2 free bids left · otherwise ETB 10"), so the worst case is on screen when Yes sends (money M1, rule 7; no new
  copy). For `TAP_LATCH_MS` after the ask opens its answers do nothing, and after No closes it the bid button does
  nothing (a double tap's second tap, review L4 and A1). Past 0:00 an answer is kept and C1 doesn't open (L2).
- D7 **Storage:** `sessionStorage["drop.bid.free.<userId>.<dropId>"]` = `"1"` / `"0"` through `createTabStore`
  (a refused write is kept in memory for the page). Anything else reads as no answer. No amount, no token.

**design-spec §8 corrections that apply:** §8.5 stays as F06b built it (C1's amounts from the API). No other.

## Design
- **Contract → API:** unchanged. `useBid().bid({ expectedBidNumber, useFreeToken })` with `useFreeToken =
  button.free === true` (F06b B14); `button` comes from `roomState`, which now gets `freeTokensFirst` from the stored
  answer (`?? true`). No new query, key or MSW handler: the mock's bid handler already pays with a token or the
  balance from `useFreeToken`.
- **`bid-prompts.ts`:** `freeFirst(owner, dropId): boolean | undefined`, `chooseFree(owner, dropId, yes)`, and the
  pure `bidStep({ button, freeTokens, owner, dropId })` → `"ask" | "c1" | "send"` (D2, D4, B13).
- **`bid-sheet.tsx`:** `BidSheet` — one `Sheet` with `step: "ask" | "c1"` (focus moves to the new title, one dialog
  throughout, as A4 → A4b). Ask: title `live.freeAskTitle`, body `live.freeAskBody` (count = `user.freeTokens`),
  primary `live.freeAskYes`, secondary `live.freeAskNo`. C1: as F06b.
- **`live-room-screen.tsx` `RoomBar`:** `sheet: null | "ask" | "c1"` replaces `firstBid`; `onBid` → `bidStep`;
  Yes → `chooseFree(true)`, then C1 or send; No → `chooseFree(false)`, then C1 or close (D1); the closing rules
  (D5, F06b Q3).
- **Live fields read:** `user.freeTokens` (from `you`, else the REST state, F06a M2), `user.bidsUsed`; the events that
  change them (`you`, a reconnect) close the sheet through the state (D5).
- **Error codes:** none new. `FLAG_OFF` with a free bid stays F06b's toast (pending contract request, F06b C3).
- **Idempotency:** unchanged: one key per send, made in `bidding.bid` (F06b B1). The ask makes none.
- **ETB shown:** the button's and C1's fee (`user.nextFeeSantim` via `roomState`); none in the ask.
- **i18n (en + am, am drafted for the native copywriter):** `live.freeAskTitle`, `live.freeAskBody` (ICU plural),
  `live.freeAskYes`, `live.freeAskNo`.

## Screens and states
| Frame | Route or sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| — (C1 flow) | /drop/live · bid sheet | the ask on a later bid (C5, 2 free bids, a tap) | fake WS C5 + `you.freeTokens 2`, mock aligned | `live-free-ask-{am,en}` |
| — (C1 flow) | /drop/live · bar | after No on a later bid: "Bid back · ETB 10", tokens kept (review D1) | free-ask, No | `live-free-ask-no-{am,en}` |
| — (C1 flow) | /drop/live · bid sheet | C1 after Yes on a first bid ("Got it, use a free bid") | c1-not-yet + 2 free bids, tap, Yes | `live-c1-free-{am,en}` |

C1 after No is F06b's `live-c1-sheet` (same rows and button).

## Files
- `apps/miniapp/src/features/live/bid-prompts.ts` (+ `.test.ts`) — the answer per user and drop; `bidStep`.
- `apps/miniapp/src/features/live/bid-sheet.tsx` — one sheet, the ask and C1 as steps.
- `apps/miniapp/src/features/live/live-room-screen.tsx` — `RoomBar`: the step, `freeTokensFirst` from the answer.
- `apps/miniapp/src/features/live/bid.test.tsx` — F06d's tests; B14's two tests answer the ask.
- `apps/miniapp/src/test/live-room.tsx` — returns the room's `prompts` (review Q2's test writes an answer).
- `packages/i18n/README.md` — the four Amharic drafts listed for the native copywriter (review A3).
- `packages/i18n/src/messages/{en,am}.json` — the four keys.
- `e2e/live-room.ts` — the `free-ask` and `c1-free` states (screens and axe).
- `e2e/live-demo.spec.ts` — the free-bid room's tap answers the ask.
- `docs/tasks/F06d/{plan,report}.md`, `spec.md` status, `docs/tasks/README.md`.

## Acceptance criteria → tests
`bid.test.tsx` › "the bid: one tap, one key, the server's answer (F06b)" › "Use free bids first? once per user and drop
(F06d)" › …; `bid-prompts.test.ts` › its two F06d describes.

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `bid.test.tsx` › "a later bid: asked once; No sends nothing, the button shows the fee, its tap sends false (AC 1)" | ask shown, 0 bids after No, "Bid back · ETB 10", body `useFreeToken: false`, tokens kept, no ask on the next tap or after a reload |
| 1 | `bid.test.tsx` › "a later bid: Yes sends the free bid at once, with true, and the token pays (AC 1)" | one bid with `true`, "Free bid · you're leading", balance unchanged; "Bid back · free bid" before an answer (the default) is in the first test |
| 1 | `bid-prompts.test.ts` › "the answer for that user and that drop only, kept across a reload; nothing before an answer", "without a user id nothing is read or kept; a value it didn't write reads as no answer", "storage that refuses: the answer holds for the rest of this page (No can't loop), never throws" | per owner and drop; none without an owner; garbage reads as none |
| 1 | `bid-prompts.test.ts` › "bidStep: …" › "asks while free bids are held and this user hasn't answered for this drop", "once answered: C1 on a first bid until it is confirmed, otherwise the bid goes", "no user id yet: no ask, the default (yes) applies; C1 still shows on a first bid" | D2, D4, B13 order |
| 2 | `bid.test.tsx` › "a first bid: the ask, then C1 in the same sheet with the matching button; dismissing either sends nothing (AC 2)" | Escape on the ask: 0 bids, asked again; No → C1 in the same dialog, focus on its title, "Got it, bid ETB 2"; Not now: 0 bids; next tap C1 directly; Got it → `false` |
| 2 | `bid.test.tsx` › "a first bid: Yes → C1's 'Got it, use a free bid' → true; a double tap on Yes doesn't confirm C1 (AC 2)" | the matching C1 button, the latch, body `true` |
| 2 | `bid.test.tsx` › "the state changes under the ask (reconnecting, the tokens gone): it closes, and opens only on a tap (D5)" | a `you` with 0 tokens closes it, tokens back don't reopen it; reconnecting closes it; 0 bids |
| 3 | `bid.test.tsx` › "Amharic: the ask is translated"; `pnpm screens --grep "live-(free-ask\|c1-free)-"` | `live-free-ask-{am,en}.png`, `live-c1-free-{am,en}.png` |

## Risks
- **Money:** a paid bid only from a button that shows its fee (D1); `useFreeToken` from the same `roomState` button
  as the label, so the charge matches the button (F06b B14); the ask sends no amount and makes no key. Tests assert
  the request body in MSW and the balance after.
- **Live/clock:** the clock runs while the ask is open; a send re-reads the clock at the tap (F06b B9); the sheet
  closes when the server's state changes under it (D5). No timers added.
- **Privacy/security:** `sessionStorage` holds `"1"`/`"0"` under the user id and drop id (as C1's flag); no money,
  no phone number.
- **Accessibility:** one dialog for both steps (focus to each step's title); 48 px buttons from `Sheet`; Amharic
  body through the existing tokens.
- **Bundle:** a few hundred bytes in `/drop/live`; recorded against F06e's figures.

## Out of scope
- Reading which tokens are usable (contract: only `you.freeTokens`); changing the answer later in the drop (D6);
  `FLAG_OFF` naming the flag (F06b's pending contract request); the 0.10.0 sync's live and top-up follow-ups.

## Sub-tasks
None (≈ 300 changed lines).

**Time:** ≈ 1.5 h from the gate (≈ 1.75 h with D1's alternative).
