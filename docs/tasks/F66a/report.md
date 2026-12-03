# F66a report: the QA fixes and the gate's fail-closed paths

## Review brief
- **Log out (QA1)**: `features/me/me-screen.tsx` calls `beginLogOut()` before `signOut()`; `lib/session-gate.tsx`'s
  redirect then goes to plain `/welcome` (no `next`), so the next sign-in goes Home; a session that ends by itself keeps
  `next`.
- **Double tap (QA2)**: `features/drop/drop-detail.tsx`'s `goingOn` latch (set in `goOn`): the join sheet stays drawn
  and busy, and `detail-bar.tsx`'s joined/enter-live buttons are busy (no link) until the route changes; You're in's
  Go to waiting room (`features/join/joined-screen.tsx`) shows disabled for what is left of a double tap's window
  after the Pay tap (`features/join/pay-tap.ts`, 400 ms; below).
- **The claim's own number (QA3)**: `confirm-screen.tsx` groups E1's number (sent normalised) and scrolls Confirm into
  view 350 ms after the field is focused; `own-number.ts`'s `maskedOwn` (`+251 9•• ••• 142`) on E3's timeline and
  contact line and on G7 (the PM, D3); G7's rule-9 guard in `packages/ui` admits the own form's seven digits and still
  refuses a full number.
- **ETB 0 chip (F59 M3)**: `my-drops-screen.tsx` says `cancelledPlainChip` ("Cancelled", home's approved line copied into
  `myDrops` en/am) unless `refundedSantim > 0`.
- **Waiting room offline**: `wait/wait-offline.tsx` (Home's banner, `useOnline`); `wait-screen.tsx` renders it and dims
  the countdown digits (`start-boxes.tsx` `stale`: caption colour, lighter weight; opacity failed AA in checkScreen).
- **F60's pieces**: the gate's fail-closed regex in `isProtected`, the route table over every route, three more `next`
  cases, `SIGN_IN_PAGES` in `lib/sign-in-pages.ts` (gate and back.tsx), the bid log's live warning for a non-player, the
  result for a user not in the drop, and the smoke's `liveTicket` (cherry-picked).
- **Risk**: money (one registration on a double tap; a failed join never latched), privacy (rule 9), security (the
  regex, `next`), lane B's F57c (a few lines in `wait-screen.tsx`).
- **For the PM** (plan D3–D5): E3's own form for a contact number that may not be the login one; G7's guard; the ETB 0
  link stays the refunds list; the waiting room's offline rule copied from Home.
- **Not done here**: F66b (items 7–9).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `session-gate.test.tsx` "the user's own Log out on Me: Welcome without next" | a gate that ignores the mark | red |
| `my-drops.test.tsx` "a cancel that gave back ETB 0 … says Cancelled" | main's chip | red |
| `claim.test.tsx` E1 grouped (and sent normalised); E3's own form | main's raw digits / others' mask | red, 2 |
| `claim.test.tsx` "with the keyboard up, focusing the number scrolls Confirm into view" | the scroll removed | red |
| `wait-room.test.tsx` "the device goes offline: the offline banner … and the countdown dimmed" | main's waiting room | red |
| `detail-sheet-back.test.tsx` "a double-tapped Pay behaves as one tap" | main's Detail (the sheet gone after the 201) | red |
| `joined-screen.test.tsx` "a touch as You're in appears … doesn't hand over" | the latch removed | red |
| `States.test.tsx` G7 in the own form | the guard at six digits | red |
| `session-gate.test.tsx` "an encoded or dot segment is protected" | main's gate | red |
| the route table, the three `next` cases, the bid log's warning, the result's non-player | — | green on main (they pin what holds; the warning's red was shown on F60's branch) |
| `detail-sheet-back.test.tsx` the held sheet keeps "ETB 85 → ETB 75"; a low wallet after the join: busy Pay, no "used up" (M1) | main's held sheet redrawn from the wallet re-read | red, 2 |
| `detail-sheet-back.test.tsx` "a double-tapped Pay on a live drop … never Enter live drop" (L3) | the bar's `leaving` branch removed | red |
| `my-drops.test.tsx` "a cancel with bids that gave back ETB 0 has no 'came back: ETB 0' line" (M3) | the line without `refundedSantim > 0` | red |
| `wait-room.test.tsx` the banner first, the digits' and the bar's marker (D1, D2, Q2) | the banner after the prize; no marker | red |
| `wait-room.test.tsx` "offline, the countdown keeps the server's time and claims no start" (L2) | the digits' marker missing (the counting already held) | red |
| `States.test.tsx` G7 refuses a partial number, other-script digits, another person's mask (SEC3) | the digit count | red, 3 |
| `claim.test.tsx` "focus that moves on before the keyboard has risen scrolls nothing" (Q5) | the timer never cleared | red |
| `session-gate.test.tsx` a protected page by its exported file or a doubled slash (SEC1) | the deny-list alone | red |
| `session-gate.test.tsx` "a Log out with no session to end leaves no mark" (SEC2, Q4) | the mark set without the guard | red |
| `own-number.test.ts` maskedOwn's table incl. none (Q6) | — | green (pins it) |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money | BLOCKER | the held join sheet redrew from the wallet's re-read: "ETB 75 → ETB 65", or "used up" after a join that succeeded | fixed in a449c172 (the sheet keeps the balance it was paid from), red first |
| M2 | money | MINOR | a join held for its Retry-After made the bar's joined/enter-live buttons busy | fixed in a449c172 (`leaving` only from the latch) |
| M3 | money (design-match noted it) | MINOR | "came back: ETB 0" beside Cancelled for a cancel with bids and no refund | fixed in feebab05, red first |
| M4 | money | MINOR | a second charge after the 201 rested only on the kit's busy button | fixed in a449c172 (`if (goingOn) return` in pay; not reachable from the UI, so no test) |
| L1 | live-clock | MINOR | the waiting room's sign follows only `navigator.onLine`, not the socket's own stale/offline | follow-up for the PM (D5's rule: dim on a quiet socket too, as Detail does; needs a fake-WS test) |
| L2 | live-clock | MINOR | nothing pinned the clock counting on offline, or 0:00 offline | fixed in feebab05 |
| L3 | live-clock | MINOR | the live double tap untested | fixed in 59ae8355, proven red |
| SEC1 | security | MINOR | `/drop/live/index.html` and `//me/` passed the gate | fixed in 59ae8355 (read as the page they name); an allow-list rejected: an unknown path must stay the not-found page (F34b AC 3, `e2e/info.spec.ts`) |
| SEC2 | security (quality Q4) | MINOR | Log out's mark could outlive a sign-out that did nothing | fixed in 59ae8355 (`logOut` marks only a signed-in session; the effect's one `replace`) |
| SEC3 | security (quality Q7) | MINOR | G7's digit count admitted a partial number or other-script digits | fixed in feebab05: only the contract's own form shows |
| Q1 | quality | MINOR | the double-tap e2e could pass without the after-201 window | fixed in 59ae8355 (a settled spot; the second touch once the join is answered); 10/10 on 4 workers |
| Q2 | quality | MINOR | the offline test checked a marker set apart from the dimming | fixed in feebab05 (the marker on the digits) |
| Q3 | quality | MINOR | `useOnline` in three copies (Home, Drops, the waiting room) | follow-up: one `lib/use-online.ts` (Home and Drops are outside F66a's owns) |
| Q5 | quality | MINOR | the claim's scroll timer never cleared; the test's prototype not restored | fixed in feebab05, red first |
| Q6 | quality | MINOR | `maskedOwn` beside core-ts's `maskMsisdn`; its none branch untested | the none branch pinned (`own-number.test.ts`); moving it to core-ts with FORMS: follow-up (the contract sends E.164) |
| Q8 | quality | MINOR | went-offline left the fake socket open | fixed in feebab05 (refuse + drop, as connection-screens does) |
| Q9 | quality | MINOR | the smoke's Retry-After as an HTTP date waited 0 s | fixed in 59ae8355 |
| D1 | design-match | MINOR | the offline banner sat after the prize | fixed in feebab05 (first, under the app bar) |
| D2 | design-match | MINOR | the bar's Starts in wasn't dimmed | fixed in feebab05 (lighter weight; the disabled button keeps its colour for contrast) |
| D3 | design-match | MINOR | no screen state for the ETB 0 cancel | fixed in 59ae8355 (`my-drops-finished-cancel-zero`); its chip keeps the cancel's green tint: for the PM |
| S1 | spec | MINOR | the brief said G7 keeps maskMsisdn | fixed in 72abcc2f |
| S2 | spec | MINOR | the report's gate/AC/screens sections | filled here |
| S3 | spec | MINOR | README rows for F66a/F66b | rejected: the PM owns README (lane mode) |
| S4 | spec | MINOR | F66b's owns lacked the claim tests | fixed in 59ae8355 |
| S5 | spec | MINOR | no single test does log out → sign in → Home | not done: the two halves are proven (no `next` after Log out; a sign-in with no `next` goes Home) |

Notes: You're in's tap latch made back.spec's instant tap on Go to waiting room do nothing; those two tests now wait
the latch, as a person reads You're in first (72abcc2f). The money reviewer's ETB 0 refunds link (D4) stays the refunds list.

## Acceptance criteria (F66 AC 1, items 1–6)
| AC | status | evidence |
|---|---|---|
| log out then sign in lands on Home | met | `session-gate.test.tsx` Log out → `/welcome`; the sign-in tests with no `next` → `/`; `e2e/auth.spec.ts` Log out → `/welcome/` |
| a double-tapped join: You're in, Back → Detail without the sheet, one registration | met | `detail-sheet-back.test.tsx` (scheduled and live), `joined-screen.test.tsx`, `e2e/back.spec.ts` double tap |
| E1's number grouped | met | `claim.test.tsx` H4 (`912 345 142`, sent as E.164) |
| E3 in the own-screen format | met | `claim.test.tsx` H6 and G7 (`+251 9•• ••• 142`) |
| an ETB 0 cancel says Cancelled | met | `my-drops.test.tsx` (two cases), `my-drops-finished-cancel-zero` |
| the waiting room's offline state | met | `wait-room.test.tsx` (two cases), `wait-went-offline` |
| encoded and dot segments protected; the route table covers every route | met | `session-gate.test.tsx` (route table, encoded/dot, exported file/doubled slash) |

## Automated gate
| check | result | command |
|---|---|---|
| lean gate (before the merge) | PASS: build, size, mock build, 324 e2e (claim, wait-room, back, my-drops, auth, detail, info, smoke, auth-stay); check's one lint error (Date.now in render) fixed in 129c6ed4, its re-run below | `pnpm check`, `pnpm build`, `pnpm size`, `pnpm build:mock`, `npx playwright test --project=static …` |
| size-limit | PASS: 285.1 kB the largest first load (limit 290 kB) | `pnpm size` |
| `pnpm check` after merging main (F64) | PASS bar Prettier on one file (fixed in 4fe64535): 2031 + 385 tests | `pnpm check` |
| final `pnpm verify` (attempt 1) | cut by a Mac sleep (battery, 20:19–20:23, lid): two tests at ~936 s, then the claim tests after them; not a code failure | `pnpm verify` under final-verify.lock |
| final `pnpm verify` (attempt 2) | FAIL: `live-demo.spec.ts`'s journey tapped Go to waiting room as You're in appeared (the 500 ms latch); fixed in e2840812, then the latch itself replaced (the PM: ≤ ~400 ms; 480caf89) | `caffeinate -i pnpm verify` |
| final `pnpm verify` (attempt 3, after merging main with F57c) | FAIL at Prettier on one test file only; fixed in c9dcea6d | the same |
| **final `pnpm verify` (attempt 4)** | **PASS**: 1004 passed, 1 flaky (below); the size limits pass (largest 283.1 kB of 290 kB) | the same, at c9dcea6d |

**Smoke: relevant** (the owner's rule, 3 Dec 2026: per task only when it touches the real-server paths). F66a touches
the join (the double tap, the held sheet's balance, the bar's hand-over), the claim's contact number and the session gate
and Log out; it runs once the Mac is on AC (the PM: battery under 50%).

| smoke run 1 (AC, 22:18) | FAIL at F12e: it still wanted E1's raw digits; the smoke's claim checks now follow F66a (grouped E1, H6's own form; 60d82674) | `caffeinate -i pnpm smoke` under smoke.lock, DROP_PORT_BASE=4173 |
| **smoke run 2** | **PASS**: 41 passed, 1 skipped (F32b: the seed's award already claimed, as in F57c's run) | the same |

**The flaky test:** `connection-screens.spec.ts:494` "conn-wait-replaced-retrying" (en/am): 1 of 20 alone with no
retries. A weak test, on main as it is: its last line reads the fake server's socket count once, right after the
reloaded waiting room shows from its REST read, before the new socket has opened (`expect(...).toBeGreaterThan` with no
poll, :519). F66a doesn't touch the spec; the fix (an `expect.poll`) is F66b's (item 8, tests that don't flake).

## You're in's double-tap window (the PM, 3 Dec 2026)
- **The number: 400 ms, counted from the Pay tap** (`DOUBLE_TAP_MS` in `features/join/pay-tap.ts`), not from You're in
  appearing. Detail marks the time at the tap (`markPayTap()` in `pay()`); You're in shows Go to waiting room
  **disabled** (the kit's disabled look, `aria-disabled`) for what is left of the window, then the link. If You're in
  appears 300 ms after the tap, it is disabled for 100 ms; if it appears after 400 ms, or was opened with no Pay tap
  just before (a reload, a link), never.
- **The reason:** QA2's second touch is the same finger's double tap, within ~300 ms of the first, landing where Pay
  was. Before You're in appears it lands on Detail's held, busy sheet (the `goingOn` latch); after, on You're in's
  button, disabled until 400 ms after Pay. A deliberate tap on Go to waiting room after that always works, and is never
  silently ignored: the earlier version (500 ms from You're in appearing, a dead link) is replaced.
- **Tests:** `joined-screen.test.tsx` "opened within a double tap's window of the Pay tap: … disabled, then the link"
  (red against a stub window) and "opened with no Pay tap just before: the link at once"; `e2e/back.spec.ts`'s double
  tap (two touches ~150 ms apart at Pay's spot) 10/10 on four workers; the journeys that tap Go to waiting room
  (back, live-demo, acceptance, api-calls) wait for the link by its role, with no fixed wait.

## Screens (checkScreen in en and am, from the final verify)
| frame | state | screenshots | matches |
|---|---|---|---|
| E1Confirm | the own number grouped | `claim-confirm-filled-{en,am}` | yes (design-match) |
| E3Status / G7 | the own form `+251 9•• ••• 142` | `claim-status-agreed-{en,am}`, `claim-unreachable-{en,am}` | yes |
| V2Waiting | went offline: the banner first, the digits and the bar dimmed | `wait-went-offline-{en,am}` | yes after D1/D2 |
| V2MyDrops | an ETB 0 cancel: Cancelled | `my-drops-finished-cancel-zero-{en,am}` | the chip keeps the cancel's green tint: for the PM |

## Gaps and not re-reviewed
- The review fixes after the panel (M1–M4, L2, L3, SEC1–SEC3, Q1–Q9, D1–D3) and the double-tap window (480caf89) were
  not re-reviewed by the panel: each has a test seen failing first, and the gate and the smoke ran on them.
- You're in's window is 400 ms from the Pay tap: a double tap's second touch after that (a slow finger, > 400 ms) lands
  on Go to waiting room and goes on, by the PM's rule.
- Follow-ups for the PM: L1 (dim on a quiet socket), Q3 (one `useOnline`), Q6 (`maskedOwn` in core-ts), D3's chip tint,
  the flaky `connection-screens.spec.ts:494` (F66b, item 8).
