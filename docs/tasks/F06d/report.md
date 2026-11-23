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
- **After the one review pass** (on `ec59e09`): the ask names the worst case with the bar's own approved hint
  (M1), and a double tap can't cross from the bar to the ask or back (L4, A1); fixes in `4ec3937` and `a840992`, each
  proven by its test, not re-reviewed (the user's review limit).

## What changed
- "Use free bids first?" is a step of the bid's sheet, once per user and drop while free bids are held, default yes;
  on a first bid it comes before C1, whose button then matches the answer (`bid-prompts.ts`, `bid-sheet.tsx`,
  `live-room-screen.tsx`).
- The answer is kept per `Me.userId` and drop in `sessionStorage` and drives `roomState({ freeTokensFirst })`, so the
  button's label and `useFreeToken` always agree; the room subscribes to it.
- On a later bid, Yes sends the free bid at once with "otherwise ETB 10" on screen; No only closes, and the bar's
  priced button takes the next tap. A double tap's second tap is ignored on either side for 500 ms.
- Four `live.freeAsk*` strings (en approved at F06b's gate, am drafted and listed for the copywriter); three screens
  in am and en; the demo spec answers the ask.

## Automated gate
| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit, golden, i18n keys, contract types, format, static export | PASS | `pnpm check` (in `pnpm verify`) |
| static export build (live and mock) | PASS | `pnpm build`, `pnpm build:mock` |
| size-limit | PASS | `pnpm size` |
| Playwright: live build 14, static (mock, e2e + axe) 234, dev 2, stories 234 | PASS, no retries | `pnpm verify` |

`pnpm verify` on `db72709` (before review): exit 0, first run, no flaky test. **Final, on `88088c2` (after the
review fixes): exit 0, first run, no flaky test.** Unit: mini-app 751, ui 449, api 444, live 203, core-ts 140 (golden
rows included), config 57, i18n 19, telebirr 15, scripts 118. Playwright: live 14, static 236 (the new screen states
under axe), dev 2, stories 234.

**Size-limit (gzipped, budget 300 kB), final:** `/drop/live` 266.22 kB (F06e final 265.53: +0.69, part of it the
0.10.0 sync's `packages/live` change merged into main before this branch; 266.08 before the review fixes), `/drop`
265.47, `/` 257.5, `/welcome` 248.4, every other route 244.4–244.57.

## Self-review
- **Server is right:** nothing new is shown before the server answers; the bid's lock, 201/409 handling and
  invalidations are F06b's, untouched. The ask shows `user.freeTokens` as the room already counts it.
- **Money:** no amount added; no `/ 100`, `toFixed`, `parseFloat`. `useFreeToken = button.free === true` and the
  label come from the same `roomState` button; No never sends (D1); a token bid's balance is asserted unchanged.
- **Clock:** no ticker or `Date.now()` added (the review's quiet window is a one-shot 500 ms `setTimeout` per hush,
  like the buttons' own latch); every send still goes through `send()`, which re-reads the clock at the tap (F06b B9),
  and an answer past 0:00 opens no C1 (L2).
- **Idempotency:** unchanged — one key per send, made in `bidding.bid`; the ask makes no key. Bodies asserted in MSW.
- **New values:** `freeTokensFirst` is read only by `roomState` (grep); the ask's count is `user.freeTokens`, the
  same value the hint `hintFree` shows.
- **Async tests:** each assertion on bids follows `run()` past the request; the double-tap test waits past the
  latch before the real tap.
- **Static export:** no route, config or server feature added (`check-static-export` OK).
- **Boundaries and privacy:** no package boundary touched; storage holds `"1"`/`"0"` under the user id and drop id.
- **Copy:** all four strings in en and am via `packages/i18n`; none of design-spec §7's banned words.
- **Screens:** `live-free-ask`, `live-free-ask-no` and `live-c1-free`, am and en (below).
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

Review fixes: each test failed on the code before its fix (or with the fix undone) and passes with it.

| Finding | Test | Without the fix | With it |
| --- | --- | --- | --- |
| A1 / Q1 | "a later bid: a double tap on No doesn't pay through the bar's button under it (review A1)" | 1 paid bid (`useFreeToken: false`) from the second tap; again with `hush()` after No removed | 0 bids, then 1 after the latch |
| M1 / S1 | "a later bid: asked once; No sends nothing…" (now asserts "2 free bids left · otherwise ETB 10" in the ask) | fails: the ask had no amount | passes |
| L4 | "a double tap on the bar: its second tap on the ask that just opened answers nothing (review L4)" | the second tap stored No for the drop | still asking; No kept only after the latch |
| L1 | "the deadline passes while the ask is open: Yes sends nothing and shows ended (review L1, B9)" | with `send()`'s clock check removed: a bid at 0:00 | 0 bids, "Drop ended" |
| L2 | "a first bid, the deadline passed while the ask was open: the answer is kept, no C1 (review L1, L2)" | C1 opened past 0:00 | no C1, ended, answer kept |
| Q2 | "the button follows the stored answer whoever writes it (review Q2)" | with a plain read: the label stayed "free bid" | "Bid back · ETB 10", sends `false` |
| Q3 | "the state changes under the ask… (D5)" (now asserts the room is back live first) | with the closing rule removed: the ask reopened after the reconnect | stays shut |
| M3 | "a later bid: a double tap on Yes sends one bid with one key (review M3)" | — (coverage the reviewer asked for; the code was already safe: the bar is `sending`) | 1 bid, a UUID v4 key |

The 0.10.0 sync's `packages/live` tests (coalesced bids) were proven the same way in that commit (`5c7ae76`), merged
into main before this branch; they aren't in this diff.

## Screens
| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| — (C1 flow, no frame) | the ask on a later bid | `live-free-ask-am.png` | `live-free-ask-en.png` | yes: §3 sheet (title, body, the hint line with the fee, primary, text button), 48 px buttons, Amharic body readable, nothing truncated at 360 px |
| — (C1 flow, no frame) | the bar after No on a later bid ("Bid back · ETB 10", the fee hint, tokens kept) | `live-free-ask-no-am.png` | `live-free-ask-no-en.png` | yes: C5's bar as F06a/F06b built it |
| — (C1 flow, no frame) | C1 after Yes ("Got it, use a free bid") | `live-c1-free-am.png` | `live-c1-free-en.png` | yes: F06b's C1 rows and amounts from the API, the free bid's button |

C1 after No is F06b's `live-c1-sheet` (re-shot, unchanged).

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1. Asked once per user and drop when tokens are held; No sends `false` and the button shows the fee; Yes (and the default) sends `true` | MET | `bid.test.tsx` › "a later bid: asked once; No sends nothing, the button shows the fee, its tap sends false (AC 1)", "a later bid: Yes sends the free bid at once, with true, and the token pays (AC 1)", the two B14 tests; `bid-prompts.test.ts` (6) — PASS |
| 2. Asked before C1 on a first bid; neither sheet sends anything when dismissed | MET | "a first bid: the ask, then C1 in the same sheet with the matching button; dismissing either sends nothing (AC 2)", "a first bid: Yes → C1's 'Got it, use a free bid' → true; a double tap on Yes doesn't confirm C1 (AC 2)", "the state changes under the ask… (D5)" — PASS |
| 3. am and en screenshots of the step | MET | `live-free-ask-{am,en}.png`, `live-free-ask-no-{am,en}.png`, `live-c1-free-{am,en}.png`; "Amharic: the ask is translated" — PASS |

## Review findings
One pass on `ec59e09` (all eight in parallel). Verdicts: spec PASS, security PASS, design PASS, perf PASS, live PASS
(one MAJOR: a missing test), money FAIL (M1), quality FAIL (Q1), a11y-i18n FAIL (A1). Fixes are proven by tests
(above) and were **not re-reviewed** (the user's limit: one pass, no review round for a fix).

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| A1 | a11y-i18n (= quality Q1) | MAJOR | a double tap on No: the second tap lands on the bar's "Bid back · ETB 10" and pays | fixed in `4ec3937` (state-based in `a840992`): the bid button ignores taps for 500 ms after No |
| M1 | money (= spec S1, design note) | MAJOR | on a later bid Yes sends with no amount on screen; with no usable token the balance pays the fee | fixed in `a840992`: the ask shows the bar's approved `live.hintFree` ("2 free bids left · otherwise ETB 10"); no new copy |
| L1 | live-clock | MAJOR (test) | nothing tested that an answer at 0:00 sends nothing | test added (`a840992`), proven against `send()` without its clock check |
| L4 | live-clock | MINOR | a double tap on the bar: the second tap answers the ask that just opened (No would hold for the whole drop) | fixed in `a840992`: the ask's answers do nothing for 500 ms |
| L2 | live-clock | MINOR | an answer past 0:00 opened C1 for up to 250 ms | fixed in `a840992` |
| L5 | live-clock | MINOR | the closing rule's comment named "someone's bid" | fixed in `a840992` |
| Q2 | quality | MINOR | the answer was read during render without a subscription | fixed in `a840992`: `useSyncExternalStore(prompts.subscribe, …)` |
| Q3 | quality | MINOR | the D5 test's 20 s wait didn't check the room came back | fixed in `a840992` |
| P2 / Q4 | perf, quality | MINOR | C1's rows built on every render, even on the ask | fixed in `a840992` (the ask returns first); the discriminated props union is a follow-up |
| M3 | money | MINOR | no test for a double tap on a later Yes, no key assertion | test added in `a840992` |
| D1 | design | MINOR | no screenshot of the bar after No | `live-free-ask-no-{am,en}` added in `a840992` |
| A2 | a11y-i18n | MINOR | Amharic body used a plural noun after the number | redrafted with the singular (as `home.freeBids`), for the copywriter |
| A3 | a11y-i18n | MINOR | the Amharic drafts weren't listed for the copywriter | listed in `packages/i18n/README.md` |
| S2 | spec | MINOR | "Tests proven" listed the sync's tests as this branch's | fixed: marked as merged before the branch |
| M2 / L3 | money, live-clock | MINOR | after Yes, a `you` with 0 tokens relabels C1's button to "Got it, bid ETB 2" under the finger (as in F06b) | follow-up: the label is right at the tap; close C1 when `free` changes |
| P1 | perf | MINOR | the answer read per render | rejected: event-driven renders only, a few µs (perf's own figure); now through `useSyncExternalStore` |

Notes: security's "a stored No isn't read before `/me` answers" is plan D2 (no owner → default yes); see Gaps. Design's
two Amharic layout issues (the app bar subtitle wraps; "Sela…" cut in feed rows) predate F06d: follow-up.

## Gaps
- **Not re-reviewed:** `4ec3937` and `a840992` (A1, M1, L1, L2, L4, Q2…) — each proven by its test, no reviewer read
  the final code.
- **D2 window:** right after a reload or hand-over, until `/me` answers, the user id is unknown, so a stored No isn't
  read: the button says "free bid" and a tap would use a token the user chose to keep (no money; the label matches).
  The socket's `you` usually arrives after `/me`; not simulated.
- **The token fallback:** `you.freeTokens` can say 2 while none is usable at the server (expiry, another bid holding
  it); the bid is then paid at the fee. The ask now shows that fee; MSW simulates it (B14's test), the real timing
  can't be.
- No designed frame for the step: compared with design-spec §3 and F06b's C1 only.

## Deviations from the design
- None from a frame (there is none). The ask carries the bar's hint line (review M1), which F06b's plan Q2 draft of
  the ask didn't list; it is approved copy reused for rule 7.

## Contract requests
None. (Still pending the user from F06b: `FLAG_OFF` naming which flag is off.)

## Follow-ups
- C1 closes (or keeps its label) when the free bid it named stops being free under it (M2/L3; F06b's C1 too). A
  double tap on the bar's first-bid "Bid · ETB 2" can likewise land on C1's "Got it" (F06b; L4's mechanism applies).
- `BidSheet` props as a union on `step` (Q4).
- Amharic: the four `live.freeAsk*` drafts for the native copywriter; the app bar subtitle wrap and the cut handle in
  feed rows (design notes, older than F06d).
- From the 0.10.0 sync (commit `5c7ae76`): F04e part B for the top-up's 0.7.0–0.9.1 behaviour; the channel's `error`,
  close codes 4409/4401, the paused clock from `snapshot.pausedAt`, the jittered refetch on cancelled/postponed; F10's
  "paid, waiting".
