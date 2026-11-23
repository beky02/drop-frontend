# F06b — The bid — report

## What changed
- The live room's bid: one tap → `sending` → `POST /drops/{id}/bids` with a key made at the tap, one resend with it,
  nothing sent or awaited past 15 s from the tap; the lock and the answer survive Back, a hand-over back to the same
  user and the result's navigation (`use-bid.ts`, TanStack's mutation cache).
- Every answer to what shows (`bid-answer.ts`): C3's placed toast + haptic, C8's "Too late." with `lateByMs` and a
  grey 0:00, "Price updated", G6 for a break (focus on its title), "couldn't place" / "couldn't confirm" / "switched
  off"; the state refetched, never patched; the result waits for the toast.
- C1 before the first bid in a drop, once per user and drop (`bid-sheet.tsx`, `bid-prompts.ts`); a tap at 0:00 sends
  nothing.
- A typed free-bid button and hint (`BidButton` `free`, `room-state.ts`); `States` G6 `focusTitle`; 12 copy keys.

## Review brief
- **The bid** — `apps/miniapp/src/features/live/use-bid.ts`: `POST /drops/{id}/bids` as a TanStack mutation keyed
  `["bid", dropId]` in the app's QueryClient, so Back, a hand-over or the result's navigation remount the room and
  find the same bid (lock, answer, toast). Key made at the tap; one resend with it (NETWORK, 429 ≤ 10 s, busy 503);
  no send and no wait past 15 s after the tap (B3, `answerBy`); the tap's `Acting` on every send; lock and answer
  filtered to this identity or the same `Me.userId`; kept for the page's life (`gcTime: Infinity`, G6 depends on it).
  `bid-answer.ts`: every answer → what shows (B4, B12). `haptic("placed")` on the 201.
- **The room** — `live-room-screen.tsx`: the tap (0:00 check on a fresh `Date.now()` → C1 → send), toasts in the
  bar's always-mounted region, G6 in place of the room after `ON_BREAK`/`EXCLUDED`, the gate holds the navigation
  while a bid is in flight or its toast shows; `room-state.ts`: `sending` wins (C2), the 201 settles ≤ 3 s, the
  free-bid button and hint. `bid-sheet.tsx` + `bid-prompts.ts`: C1 once per user and drop (sessionStorage flag).
- **Kit / copy** — `BidButton` `free` (story, test); 12 new `live.*` keys (en + drafted am), am for `feeChanged`.
- **Risk:** money (key/resend/unknown-outcome rules, the free-bid fallback charge), the lock across remounts, the
  hold before the result. A new key after an unknown outcome relies on `expectedBidNumber` (tested).
- **User's decisions (plan gate):** contract 0.5.0 now, sync 0.10.0 after; the drafted copy; "Use free bids
  first?" split to F06d (free bids always used first, the PRD default; `useFreeToken` true when a token shows, B14).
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

**Final run, after the review fixes (`fe39cdc`):** `pnpm verify` exit 0, no test passed on retry. ui 449, miniapp 690,
the others as above; Playwright live 14, static 225, dev 2, stories 234. `/drop/live` 265.47 kB, `/` 257.33 kB.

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
- After review (each fix undone once, its test red, restored; `scratchpad/prove2.py`):
  - "a tap at 0:00…" + the reset — the tap's lasting `setEnded(true)` (L1).
  - "no answer within the tap's 15 s…" — no deadline on the request (Q2); and money toasts at 4 s (A3).
  - "EXCLUDED: G6 until /me.excludedUntil" past 5 min — without `gcTime: Infinity` (Q1).
  - "ON_BREAK: G6…" focus — without `focusTitle` (A1); "when the break ends…" — the room's title not focused (A5);
    `States.test.tsx` › "focusTitle…" — before the prop existed.
  - "a newer bid while the toast shows…" — the spoken text following the screen (A2).
  - "a stale socket when the 201 lands…" — leading without the live-socket check (L3).
  - "<code>: 'couldn't place it'…" — state-answered 409s quiet again (S1); "… with the REST state (no you)…" — no
    refetch after the answer (3 red).
  - "the server changes the state under C1…" — without closing C1 when the state leaves `ready` (Q3: it reopened).
  - "waits at most 3 s" — `BID_SETTLE_MS` 100; "a delayed 201…" — `BID_TOAST_MS` 1.5 s (Q5).
  - `bid-answer.test.ts` › "CONSENT_REQUIRED…" — consent quiet after an unanswered send (C1).
  - "no token usable after all…" — the toast always "free" (M2).

## Screens
No frames are exported (`docs/design/frames/` missing): compared with design-spec §5 and the C-states table.

| Frame | State | am | en | Matches |
|---|---|---|---|---|
| C1 | first-bid sheet | `live-c1-sheet-am.png` | `live-c1-sheet-en.png` | yes: rows, max strong, "Got it, bid ETB 2" / "Not now" |
| C2 | sending | `live-c2-sending-am.png` | `live-c2-sending-en.png` | yes: busy mint, spinner, the locked hint, status unchanged |
| C3 | accepted | `live-c3-accepted-am.png` | `live-c3-accepted-en.png` | yes: "Bid #5 placed. ETB 10 · you're leading", green status, leading button |
| C8 | too late | `live-c8-too-late-am.png` | `live-c8-too-late-en.png` | yes (after the fix): toast with 0.4 s, grey 0:00, "Drop ended · result coming" |
| — | free bid | `live-free-bid-am.png` | `live-free-bid-en.png` | Deviation 1 (Q2 copy) |
| G6 | on a break | `live-on-break-am.png` | `live-on-break-en.png` | yes: G6 with the countdown and "See my limits" |
| — | price updated | `live-fee-changed-am.png` | `live-fee-changed-en.png` | yes (§6 copy) |
| — | couldn't confirm | `live-bid-unknown-am.png` | `live-bid-unknown-en.png` | Q2 copy |

Every live state was shot again after the review fixes (`playwright test --project=screens --grep live-`, 54): F06a's
states read as before (C1 "Bid · ETB 2", C5 "Bid back · ETB 15" after `fe39cdc` — the fresh shot had caught C5's
pushed `you` keeping the sample's free bids); "price updated" now shows the new price (ETB 15).

## Review findings
One pass, launched while the gate's second run went (it passed). Verdicts: spec-verifier FAIL (S1), quality FAIL
(Q1, Q2), live-clock FAIL (L1), a11y-i18n FAIL (A1, A2); money, security, design-match, perf-budget, contract-keeper
PASS. All on `3a064e9`; the fixes (`b5a4295`, `fe39cdc`) were **not re-reviewed** (user's rule: one pass, each fix
proven by its test).

| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| L1 | live-clock | BLOCKER | A tap at 0:00 set a lasting `ended`; a reset arriving before the next tick left "Drop ended" on a live drop | fixed in `b5a4295` (ended only for the deadline the tap found passed) |
| Q1 | quality | MAJOR | G6 lived in a settled mutation TanStack removes 5 min after its last observer | fixed in `b5a4295` (`gcTime: Infinity`) |
| Q2 | quality (+ live-clock L2) | MAJOR | A stalled POST locked "Placing bid…" and held the result with no limit | fixed in `b5a4295` (`answerBy` 15 s from the tap → "couldn't confirm") |
| S1 | spec-verifier | MAJOR | State-answered 409s were silent while a live `you` outranks the refetch | fixed in `b5a4295` ("couldn't place" toast; REST-backed states tested to land on C9a/b/c) |
| A1 | a11y-i18n | MAJOR | G6 replaced the room and focus fell to the page | fixed in `b5a4295` (`States` `focusTitle`) |
| A2 | a11y-i18n | MAJOR | The placed toast's text changed in the polite region (read twice) | fixed in `b5a4295` (spoken text fixed at insertion, shown text follows) |
| C1 | contract-keeper | MINOR | CONSENT_REQUIRED after an unanswered send read as quiet | fixed in `b5a4295` |
| L3 | live-clock | MINOR | "you're leading" on a stale socket | fixed in `b5a4295` |
| A3 | a11y-i18n | MINOR | 4 s too short for the money toasts | fixed in `b5a4295` (unknown, failed, flag off: 8 s) |
| A5 | a11y-i18n | MINOR | Focus lost when G6 ends | fixed in `b5a4295` |
| A4 | a11y-i18n | MINOR | No test of focus after C1 | fixed in `b5a4295` (Playwright: focus back on the button after Not now and Got it) |
| Q3 | quality | MINOR | C1 could reopen without a tap after a stale blip | fixed in `b5a4295` |
| Q4 | quality (+ perf P1) | MINOR | The memoised room re-rendered on bid changes | fixed in `b5a4295` (the gate owns the hook) |
| Q5 | quality | MINOR | Timing tests didn't pin their numbers | fixed in `b5a4295` |
| M2 | money | MINOR | No screen test of the token-falls-back-to-balance 201 | fixed in `b5a4295` |
| D2 | design-match | MINOR | "Price updated" screen didn't show a new price | fixed in `b5a4295` |
| S2 | spec-verifier (+ money M3) | MINOR | Docs said "always `useFreeToken: true`"; code sends it when a token shows | docs corrected (plan B14, F06d); the code is the safer reading (no `FLAG_OFF` on a paid bid) |
| S3, D1, M1 | spec, design, money | MINOR | The free-bid label's exception to price-on-button undocumented | Deviations 1 below |
| S4 | spec-verifier | MINOR | Plan's AC→tests names didn't match | plan corrected |
| C3 | contract-keeper | MINOR | `FLAG_OFF` doesn't say which flag: wrong copy, and a token holder can't fall back to paying while free tokens are off | contract request — **asked the user**; follow-up F06d |
| C2 | contract-keeper | MINOR | "leading" compares the 201's seq with `bidCount` too | rejected: it can only drop "you're leading", never add it; an optional contract note |
| P2 | perf-budget | MINOR | Three `useMyBids` | now two (gate, bar); left |
| L4 | live-clock | MINOR | `useUntil` can show an old toast for one render when `until` jumps into the past | follow-up (needs a pure way past the compiler's `Date.now` rule; rare trigger) |
| L5 | live-clock | MINOR | `sending` overrides C10 while settling, untested | note: matches F03b; follow-up test |
| D3 | design-match | MINOR | No screen of C1 without an entry fee | rejected: covered by `bid.test.tsx` › "an entry-free drop: no entry row (§8.5)" |
| D4 | design-match | MINOR | Amharic feed handle truncated, app bar wraps, ended header still "Live" (F06a's) | follow-up for F06a's room |
| SEC1 | security | MINOR | No hand-over test for the bid (owner filter, resend identity) | follow-up (needs the room harness to hand over) |

Notes: money confirmed against the contract that a new key after an unknown outcome can't charge twice for one bid
number; security found no identity, storage or privacy issue; perf: `/drop/live` +4.5 kB, nothing per tick.

## Deviations from the design
1. **The free-bid button shows no amount** ("Bid · free bid", "Got it, use a free bid"), an exception to CLAUDE.md
   rule 7 / design-spec §1.1: a token pays the bid, and "Bid · ETB 0" must not show (F03b). The worst case — the
   balance pays the fee when no token is usable (contract) — is in the hint under the button ("2 free bids left ·
   otherwise ETB 10"), and the 201's toast says what was paid. Copy approved by the user at the plan gate (Q2).
2. **Toasts on the state-answered 409s** (INSUFFICIENT_FUNDS, NO_BIDS_LEFT, LIMIT_*, ALREADY_LEADING, NOT_LIVE,
   NOT_REGISTERED): design-spec §6 maps them to states only; F06b adds the approved "We couldn't place your bid. You
   weren't charged." because a live `you` can keep the room unchanged until the server's next one (review S1).
3. **G6 replaces the room** (with a back link) rather than a sheet: design-spec §6 says G6, which is a full state.

## Contract requests
None written. One proposed, waiting for the user (review C3): on a bid's 409 `FLAG_OFF`, say which flag is off
(paid bidding or free tokens), or state that `you.freeTokens` is 0 while free tokens are off. Optional (C2): state
that `bidCount` equals the last bid's seq.

## Follow-ups
- **F06d** — "Use free bids first?" (and, with the contract request below, paying when free tokens are off).
- **Contract** — `contracts: sync 0.10.0` as its own PR (plan Q1); the `FLAG_OFF` contract request if the user agrees.
- **F06a polish (D4)** — the Amharic feed handle shrinking first, the app bar's subtitle on one line, the ended room's
  header still "Live".
- **Room tests** — a hand-over mid-bid (SEC1); `sending` over C10 while settling (L5).
- **`useUntil`** — no one-render toast when its deadline jumps into the past (L4).
- **G6 before a tap** — from `you.breakUntil` / `/me.excludedUntil`, without a refused tap first.
- **`resync`** — ask the server for a fresh `you` after a 409 the state doesn't show (or rely on 0.10.0's unasked
  snapshots).
- **Native copywriter** — the 12 drafted Amharic strings (a11y notes `hintFree`'s plural noun for 1).

## Gaps
- No exported frames: screens compared with design-spec §5 only.
- `TOO_LATE` without `lateByMs` is unit-tested only: the mock's scenario always adds the design's 0.4 s.
- A hand-over mid-bid isn't tested in the room (the `Acting` guard has its own tests; the owner filter that keeps
  a same-person hand-over's lock is untested) — SEC1, follow-up.
- The review fixes weren't re-reviewed (one pass); each is proven by its test failing without it.
- `kept-order.test.tsx` › "M5 joining closes…" (top-up, untouched) timed out once (20 s) in a full parallel
  `pnpm check` while implementing; it passed alone, its file passed alone (≈ 170 s, the suite's longest), and both
  `pnpm verify` runs passed it. Watch it: the suite is near its time limits under load.
- A stale `you` that disagrees with the server (e.g. `INSUFFICIENT_FUNDS` while `you` says the balance is enough)
  stays until the server's next `you`; each tap meanwhile is refused with "couldn't place", never charged (no
  `resync`, plan).
- A token held while free tokens are switched off: every tap is refused `FLAG_OFF` until F06d lets the user pay
  (review C3).
