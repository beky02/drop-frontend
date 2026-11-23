# F06b — The bid — plan

Plan gate (23 Nov 2026): **approved** by the user — Q1 sync 0.10.0 after F06b (own PR), Q2 the drafted copy,
Q3 "Use free bids first?" is the follow-up F06d (until then free bids are always used first, the PRD default: see
B14 for when `useFreeToken` is sent).

## Understanding
F06a built the room from the server's state; its bid button does nothing. F06b makes the tap a bid: one tap → the
button locks (`sending`) → `POST /drops/{id}/bids {expectedBidNumber, useFreeToken}` with a key made at the tap →
the server's `201` or `409` decides what shows. Nothing is decided by the tap: "You're leading", the spend and bids
left still come only from `you` / the REST state. The first bid in a drop shows the C1 max-spend sheet once; a bid
paid by a free token says so on the button. The lock, the key and the answer's toast live in TanStack's mutation
cache, above the room, so Back, a hand-over or the navigation to the result can't lose them or let a second tap bid.

## Doc conflicts and decisions
**Asked at the gate:**
- **Q1 — Contract.** drop-backend is at 0.10.0 and now says "this version may be synced" (0.9.1 said don't). The bid
  operation is the same in 0.5.0 and 0.10.0 (only its 503's description is longer). Proposal: build F06b on 0.5.0
  and sync as its own PR right after (`contracts: sync 0.10.0`: coalesced bids with `fromSeq`, the `error` message,
  unasked snapshots, `pausedAt` — F05's code, not the bid's).
- **Q2 — Copy the design doesn't have** (en below; am drafted, listed in report.md for the native copywriter):
  - Free-bid button (F03b note: "Bid · ETB 0" must not show): `live.bidFree` "Bid · free bid", `live.bidBackFree`
    "Bid back · free bid"; hint `live.hintFree` "{count} free bids left · otherwise {fee}" — the worst case: the
    contract pays the bid from the balance at the same fee when no token is usable, and `wallet.freeTokens` (REST
    fallback) isn't called "usable" (F06a M2).
  - C1's button when the first bid is a free one: `live.sheetOkFree` "Got it, use a free bid".
  - The `201` toast of a free bid: `live.placedFree` "Free bid · you're leading"; without "· you're leading" when a
    newer bid is already known (`snapshot.seq > 201.seq`): `live.freeBid` "Free bid" / the fee alone.
  - `TOO_LATE` without `lateByMs` (it's optional): `live.toastBodyNoTime` "The clock hit zero before your bid
    arrived. You weren't charged."
  - No answer after the one resend (the bid may or may not have gone): `live.unknownTitle` "We couldn't confirm your
    bid." · `live.unknownBody` "If it went through, it shows in the latest bids. Tapping again can't charge you twice
    for it." (true: a new tap sends the same `expectedBidNumber`, which the server refuses once that bid exists —
    `FEE_CHANGED` / `ALREADY_LEADING`.)
  - `FLAG_OFF` (paid bidding off: the free-to-play pilot, PRD §9): `live.flagOffTitle` "Bidding is switched off right
    now." · body "You weren't charged." (`live.notCharged`; a 409 is "never charged", contract).
  - Any other definitive refusal (403 FORBIDDEN, 404, 422): `live.failedTitle` "We couldn't place your bid." · "You
    weren't charged."
  - am for the existing `live.feeChanged` (still `TODO(am)`): drafted.
  - "Use free bids first?" (F06d, not added here): `live.freeAskTitle` "Use free bids first?", `live.freeAskBody`
    "You have {count} free bids. A free bid works like a paid one and costs nothing.", `live.freeAskYes` "Yes, use
    free bids", `live.freeAskNo` "No, pay from my balance".
- **Q3 — "Use free bids first?" now or as a follow-up.** PRD §7: asked once per drop, default yes. Without the ask
  the app always sends `useFreeToken: true` (the default) and the button says "free bid". Now: +≈ 45 min (a sheet
  step, its storage, 2 screens, tests). Follow-up `F06d`: F06b ≈ 2.5 h instead of ≈ 3 h.

**design-spec §8 corrections that apply:** §8.5 — the C1 sheet's amounts come from the API: entry
`snapshot.entryFeeSantim` (row hidden at 0), the bids' total `cumulativeSpend(ladderSantim, ladderSantim.length)`
(core-ts), the max `snapshot.maxSpendSantim`; never 158 / 168.

**Settled by a higher source (no question):**
- PRD §5's C1 text ("You can spend up to ETB 158…") vs the C1 frame's rows (entry · 10 bids at most · most this drop
  can cost): the design is the UI source of truth; the existing `live.sheet*` keys already follow it (with the PRD's
  "aren't refunded unless the drop is cancelled" as the body).
- TDD §9's `201 {bidId, seq, receiptAt, deadline}` predates the contract's `BidAccepted`: the contract wins.
- design-spec §6 "ALREADY_LEADING → refresh `you`", "NOT_LIVE → refetch snapshot": the live client has no call to
  ask for a `you` and adding one is `packages/live` work. The server sends a `you` after each of the user's bids
  (any device) and every lifecycle event; F06b refetches the REST state (`dropMe`, `wallet`, `me`) after every
  answer and lets the socket correct `you`. Every tap on a stale state is refused, never charged.

**Decided (no product rule involved):**
- B1 **One key per tap.** `newIdempotencyKey()` inside the tap handler, in the mutation's variables with
  `expectedBidNumber`, `useFreeToken`, `as` (`useActingAs`) and `owner` (`knownOwner`: `Me.userId`, or null). The
  bid number and the button's fee come from the same `UserState` (F06a D1).
- B2 **At most one resend per tap, the same key**: after NETWORK (`shouldRetryMutation`), a 429 of ≤ 10 s
  (`shouldRetryRateLimited`) or the contract's busy 503 with `Retry-After` ≤ 10 s; the button stays `sending`. The
  server's first decision for a key is final, so a resend after a lost answer gets the stored 201/409 back.
- B3 **A resend that would leave late is not sent** (F06 note): TanStack pauses a retry while the page is hidden and
  sends it when it shows. A resend leaves only within 15 s of the tap; otherwise it fails as not sent → B4. A bid
  the user can't see go out minutes later would reset a clock they're no longer watching.
- B4 **Outcome unknown** (no answer after the resend, a 5xx without `Retry-After`, a resend refused before the
  replay — 401/403/404/422 or `FLAG_OFF` after a first attempt that got no answer — or not sent per B3): the
  unknown toast, the REST state refetched; the next tap is a new key. No sessionStorage key for bids: unlike the
  join, a second key can't charge twice for one bid number (`expectedBidNumber` → `FEE_CHANGED` /
  `ALREADY_LEADING`).
- B5 **The lock lives above the room.** `useMutation({ mutationKey: ["bid", dropId] })`; the bar reads every bid
  mutation of the drop with `useMutationState` and shows `sending` while one of *this user's* is pending
  (`as.current()`, or the same `owner` after a hand-over back to the same person). A tap while one is pending does
  nothing. A remount (Back, hand-over) finds the same pending mutation in the app's QueryClient.
- B6 **After a 201, `sending` until the server's state has the bid** (`user.bidsUsed ≥ 201.bidNumber`), at most
  3 s: the `you` that follows the bid sets the status and the button (C3); the tap isn't open on the pre-bid fee.
- B7 **The answer's toast** shows 4 s from the answer, in the bar's always-mounted `ToastSlot` (polite, read once):
  `placed` (success), `tooLate`, `feeChanged`, `flagOff`, `failed`, `unknown` (info). The answer time travels with
  the result (the mutation's data / its `ApiError`), so a remounted room shows the rest of the same toast.
- B8 **Navigation held** (F06a D5, Q9): while a bid of this user is pending, settling (B6) or its toast shows, the
  gate keeps the room (C8: ended button, the toast) and replaces the route after.
- B9 **Tap at 0:00** (F03b note, Q7): the handler reads `live.remainingMs(Date.now())`; ≤ 0 sends nothing and sets
  `ended` at once. `TOO_LATE` also sets `ended` (the server says the deadline passed).
- B10 **`lateByMs` → seconds** with one decimal, rounded up, at least 0.1: 400 → "0.4", 1250 → "1.3" (display only,
  not money).
- B11 **`haptic("placed")`** in the mutation's own `onSuccess` (runs even if the room unmounted), only while
  `as.current()`.
- B12 **409 → state** (design-spec §6): `TOO_LATE` → C8 toast + ended; `FEE_CHANGED` → toast + refetch;
  `ALREADY_LEADING` → C4, `NO_BIDS_LEFT` → C9b, `INSUFFICIENT_FUNDS` → C9a, `LIMIT_REACHED_DAILY/MONTHLY` → C9c,
  `NOT_LIVE` → paused/ended/result, `NOT_REGISTERED` → spectator: each by refetching the state the room already
  derives (F06a D3 order kept: C9c before C9a, M5), and the approved "We couldn't place your bid. You weren't
  charged." toast — a live `you` outranks the refetch until the server's next `you`, so the room may not change and a
  tap must never go unanswered (amended while verifying: spec S1); `ON_BREAK` → G6 with the problem's `breakUntil`,
  `EXCLUDED` → G6 with `me.excludedUntil` (refetched), shown in place of the room until its countdown ends or the
  user leaves; `FLAG_OFF` → toast; 403 `CONSENT_REQUIRED` → A1 (the app's QueryClient already does it).
- B13 **C1 sheet** before a tap when `user.bidsUsed === 0` and C1 wasn't confirmed for this user and drop:
  `sessionStorage["drop.bid.c1.<userId>.<dropId>"]` (`createTabStore`), set on "Got it" only, so "Not now" asks again
  next tap. Without a `userId` yet it shows and isn't saved. The sheet's "Got it" sends with the key made then.
- B14 **Free bid** (`roomState`): when the user state shows a usable token (`user.freeTokens > 0`), `ready`/`back`
  carry `free: true` (BidButton's typed label) and the free hint, and the bid is sent with `useFreeToken: true`;
  otherwise `false`, so a paid bid is never refused `FLAG_OFF` because free tokens are switched off (contract) and the
  charge always matches the button. The limit and top-up checks already skip a token-paid bid (F06a). (Corrected
  while verifying: the gate text said "always true"; money M3, spec S2.)

## Design
- **Contract → API:** `POST /drops/{dropId}/bids` through `api.POST(…, { params: { path, header:
  idempotencyHeader(key) }, body: { expectedBidNumber, useFreeToken }, middleware: [...as.middleware, late guard] })`,
  `unwrap()`. No new query key; after every answer invalidate `queryKeys.dropMe(dropId)`, `queryKeys.wallet`,
  `queryKeys.me` (never patched).
- **MSW:** the existing `POST /drops/{dropId}/bids` handler (ladder fee, tokens, replay of 201 and 409) and its
  scenarios (`bid:<every 409 code>`, `bid:NETWORK`, `bid:LOST`, `bid:RATE_LIMITED`); no fixture change.
- **Feature module `apps/miniapp/src/features/live/`:**
  - `use-bid.ts` — `useBid(dropId, deps)` → `{ bid(input), pending, answer, settling }`: the mutation (B1–B5, B11),
    `useMutationState` filtered to this user (B5), the answer with its time (B7), the settle lock (B6).
    `useBidHold(dropId, deps)` for the gate (B8).
  - `bid-answer.ts` — pure `bidAnswerOf(result)` → `placed | tooLate | feeChanged | flagOff | onBreak | excluded |
    failed | unknown | quiet` (B4, B12) and `lateSeconds(lateByMs)` (B10).
  - `bid-prompts.ts` — the C1 flag per owner and drop (B13).
  - `bid-sheet.tsx` — the C1 sheet (`Sheet` + `SheetRows`): entry (paid, ✓), the bids' total, the max (strong),
    `live.sheetBody`; "Got it, bid ETB 2" / "Not now".
  - `live-room-screen.tsx` — `RoomBar`: `onBid` (B9 → C1 → send), `sending`, the toast, G6; `RoomGate`: the hold.
  - `room-state.ts` — `free` on `ready`/`back` + `hintFree` (B14).
- **`packages/ui`:** `BidButton` `ready`/`back` take `free?: boolean` → `live.bidFree` / `live.bidBackFree` (story,
  `COVERAGE`, test, README).
- **ETB shown:** the button's fee and the C1 "Got it" fee (`user.nextFeeSantim`), C1's entry
  (`snapshot.entryFeeSantim`), bids' total (core-ts `cumulativeSpend` of `snapshot.ladderSantim`), max
  (`snapshot.maxSpendSantim`), the placed toast's fee (`201.feeSantim`), the free hint's fallback
  (`user.nextFeeSantim`) — all `formatEtb` at render.
- **Idempotency key:** made in the tap handler (or C1's "Got it"), reused only by the mutation's own resend (B2).
- **i18n:** Q2's keys (en + am), am for `live.feeChanged`.

## Screens and states
| Frame | Route / sheet | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| C1 | /drop/live, sheet | first-bid sheet | `c1-not-yet` + tap | `live-c1-sheet-{am,en}` |
| C2 | /drop/live | sending | the bid request held (`holdRequests`) + tap | `live-c2-sending` |
| C3 | /drop/live | accepted: toast + leading | 201, then the fake server's `you` (isLeader) | `live-c3-accepted` |
| C8 | /drop/live | too late toast, ended | `bid:TOO_LATE` (lateByMs 400) + tap | `live-c8-too-late` |
| — | /drop/live | free-bid button (B14) | `you` freeTokens 2 | `live-free-bid` |
| G6 | /drop/live | on a break after `ON_BREAK` | `bid:ON_BREAK` + tap | `live-on-break` |
| — | /drop/live | price updated toast | `bid:FEE_CHANGED` + tap | `live-fee-changed` |
| — | /drop/live | couldn't confirm toast | `bid:NETWORK` twice + tap | `live-bid-unknown` |

## Files
- `apps/miniapp/src/features/live/use-bid.ts` — the bid mutation, lock, answer, hold (B1–B8, B11).
- `apps/miniapp/src/features/live/bid-answer.ts` (+ `.test.ts`) — answers → what shows (B4, B10, B12).
- `apps/miniapp/src/features/live/bid-prompts.ts` (+ `.test.ts`) — the C1 flag (B13).
- `apps/miniapp/src/features/live/bid-sheet.tsx` — the C1 sheet.
- `apps/miniapp/src/features/live/live-room-screen.tsx` — tap, toast, G6, the hold.
- `apps/miniapp/src/features/live/room-state.ts` (+ `.test.ts`) — free bid (B14).
- `apps/miniapp/src/features/live/bid.test.tsx` — the bid on the app's wiring (fake live + shared MSW mock).
- `apps/miniapp/src/test/live-room.tsx` — `remount()`, the tab's storage, mock scenarios (`use`).
- `apps/miniapp/src/features/live/live-room.test.tsx` — F06a's room tests: their user pays (`freeTokens: 0`), as in
  the frames, now that a held token shows "free bid" (added while implementing).
- `packages/ui/src/bid-button/*`, `packages/ui/src/stories.test.tsx`, `packages/ui/README.md` — `free`.
- `packages/i18n/src/messages/{en,am}.json` — Q2's keys.
- `scripts/check-i18n.test.mjs` — its real-messages example was `live.feeChanged`, now translated (added while verifying).
- `e2e/live-room.ts`, `e2e/screens.spec.ts`, `e2e/a11y.spec.ts` — the states above; `e2e/live-room.spec.ts` — C1 →
  C2 → C3 on the real fake server.
- `docs/tasks/F06b/*`, `docs/tasks/README.md`.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `bid.test.tsx` › "a delayed 201: sending until it lands, then the toast; leading only from the server's you" | request held: `sending` + `aria-busy`, no "You're leading" anywhere; released: the toast; status and button leading only after the pushed `you` |
| 1 | `room-state.test.ts` › "a free bid token pays the next bid (F06b B14)" › "the free label, the tokens left and the fee the balance pays without one" | B14 |
| 2 | `bid.test.tsx` › "TOO_LATE: 'Too late.' with the seconds from lateByMs, ended, and the result waits for the toast (AC 2)"; `bid-answer.test.ts` › "lateSeconds (B10)" › "one decimal, rounded up, at least 0.1" | the toast's seconds from the problem; 1210 → 1.3; no `lateByMs` → the no-time body (unit) |
| 3 | `bid.test.tsx` › "one key per tap (AC 3)" › "two taps, two keys…", "no answer (NETWORK)…", "a 429 with Retry-After 1…", "the busy 503 with Retry-After 1…", "no answer: the resend is the same request and the button stays locked until it answers" | `mock.log` keys: two taps → two keys; a tap + resend → one key twice |
| 3 | `bid.test.tsx` › "bid:LOST: the resend gets the stored 201 back, one bid placed and charged once"; "no answer twice: 'couldn't confirm'; the next tap is a new key the server can't charge twice (B4)" | `mock.db` bidsUsed +1 once, `replayed` |
| 3 | `bid.test.tsx` › "a remount mid-bid (Back and forward) stays sending, and a tap there sends nothing" | remount on the same QueryClient while held: `sending`, one POST |
| 3 | `bid.test.tsx` › "a resend TanStack held while the page was hidden isn't sent 15 s after the tap (B3)"; "no answer within the tap's 15 s: 'couldn't confirm', and the result doesn't wait on it (Q2)" | B3 |
| 3 | `bid.test.tsx` › "a tap at 0:00 sends nothing and shows ended, before the tick does (B9)" | B9, no POST; a reset reopens the room (L1) |
| 4 | `bid-answer.test.ts` › "every 409 code of the contract has an answer" | table over the contract's bid 409 codes (`OPERATIONS`), so a new code fails |
| 4 | `bid.test.tsx` › "every answer to its state (AC 4)": FEE_CHANGED, ON_BREAK (G6, focus), EXCLUDED (G6 past 5 min), FLAG_OFF, FORBIDDEN, each state-answered 409 ("couldn't place"), "INSUFFICIENT_FUNDS / NO_BIDS_LEFT / LIMIT_REACHED_DAILY with the REST state (no you): the room lands on its state (§6)" | the screen per code |
| 4 | `bid.test.tsx` › "C1: the first bid in a drop (B13, §8.5)" › "the max from the API before the first bid…", "once per user and drop…", "an entry-free drop: no entry row (§8.5)", "the server changes the state under C1…" | B13, §8.5 |
| 4 | `e2e/screens.spec.ts` › `live-c1-sheet`, `live-c2-sending`, `live-c3-accepted`, `live-c8-too-late` (+ rows above), am and en | the frames |

## Risks
- **Money:** one key per tap, one resend with it, nothing late (B3); a new key after an unknown outcome is safe
  only because of `expectedBidNumber` — tested (a second tap after `bid:LOST` → `ALREADY_LEADING`/`FEE_CHANGED`,
  one bid in `mock.db`). A free bid can fall back to the fee: the hint says so (Q2). No amount from the tap.
- **Live/clock:** the 0:00 check on a fresh `Date.now()` through `live.remainingMs` (core-ts); the hold keeps C8's
  toast; the settle lock is capped at 3 s so a lost `you` can't lock the button.
- **Privacy/security:** sessionStorage keeps only "C1 confirmed" per `userId` and drop; resends carry the tap's
  `Acting` (a hand-over never sends as someone else); the lock and toast filter by identity/owner.
- **a11y:** toasts in the always-mounted polite region (read once); C1 is a `Sheet` (focus on its title, room
  inert); `sending` has `aria-busy`.
- **Bundle:** the C1 sheet and the bid hook ≈ 4–6 KB on /drop/live; size-limit figures recorded.
- **Time:** ≈ 2.5 h (Q3 = follow-up F06d).

## Out of scope
"Use free bids first?" (F06d); C9a's top-up tap and F7 (F06c); reading `you.breakUntil` / `me.excludedUntil` before a tap (G6 before the 409: a
follow-up); a `resync` call in the live client; the contract sync (Q1); the bid log screen.

## Sub-tasks
`F06d` — "Use free bids first?" once per drop (Q3), after F06b (`docs/tasks/F06d/spec.md`).
