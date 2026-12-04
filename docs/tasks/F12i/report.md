# F12i report: the fifth combined re-review

## Review brief
- **One pass, six reviewers in parallel** on main 4892c201: security (lead), money, live-clock, contract-keeper,
  design-match, quality. F72 got its first review; F71, F73 and F62's fixes were re-reviewed.
- **Verdict:** no BLOCKER or MAJOR, new or regressed. Every original MAJOR still holds (F73 Q1, F62 S1/Q2). Every F72
  change is sound.
- **One regression, fixed here:** design D1. F72's 12 px around the legal line's "·" pushed "Terms · Privacy" onto a
  second line in English on Welcome and log in, where the board has one line. Now each link's box reaches 6 px toward
  the "·" with 1 px around it, so the boxes stay apart and the line fits (`features/auth/components/legal-line.tsx`).
  `e2e/auth.spec.ts`'s check now asserts both 48 × 48 boxes and one line. It was red on F72's version: 8 English states,
  the line 64 px tall.
- **One MINOR fixed in the same file:** quality Q4. The log-out e2e reads the app's `SESSION_STORAGE_KEY`.
- **18 MINOR rows → follow-ups** (some raised by two reviewers; below).
- **For BACKLOG §1** (the PM applies): close the four rows.
- **Smoke: not relevant.** The fix is layout plus a test.

## Every row (AC 1; verdicts on 4892c201; app paths under `apps/miniapp/src/`)

### F72: the first review (merge a4f432a8)
| change | reviewer | verdict | file:line | guarding test |
|---|---|---|---|---|
| SEC-N1: a replacing sign-in posts a logout for the replaced login | security, quality | sound (the other tab's `clear()` keeps the new slot; only a random login marker crosses the channel) | `lib/session.ts:977-982` | `lib/session.test.ts:2514` |
| SEC-N2: logged-out logins refused at launch | security, quality | sound (refused inside the lock, nothing sent) | `lib/session.ts:390, 819-821, 877` | `lib/session.test.ts:2529` |
| C2: lost-answer resends bounded at 28 s on the monotonic clock | security, quality | sound for a running tab (see SEC-M3) | `lib/session.ts:165, 709, 720` | `lib/session.test.ts:2143`, `:2134` |
| Q3: `lib/session-keys.ts` | security, quality | sound (constants only); partly adopted (Q4) | `lib/session-keys.ts:1-13` | — |
| F56 SEC4: the release check's loopback pattern | security, quality | sound for every spelling it claims; no false match in `out/` (see SEC-M4) | `scripts/api-mode.mjs:76-84` | `scripts/api-mode.test.mjs:388-421` |
| m2: the tap latch on `performance.now()`, capped at 400 ms | money, quality | sound; guards a navigation only (joins have `inFlight`, `goingOn` and one key per tap) | `features/join/pay-tap.ts:13-21` | `pay-tap.test.ts:22, 30`; `joined-screen.test.tsx:280` |
| Q2: `closingNow`, no second Back on a JOIN_CLOSED during ✕ | money, quality | sound and reachable; nothing optimistic; the key is cleared on the refusal | `features/drop/drop-detail.tsx:286-289, 330, 334` | `detail-sheet-back.test.tsx:146` |
| MN2: "ETB 85 → ETB 75" after the 201, never 65 | money | sound (exact pair, one POST) | `detail-sheet-back.test.tsx:310-322` | itself |
| MN1: the wallet's comment | money | mostly true; two claims wrong (money N3) | `packages/api/src/queries/wallet.ts:22-24` | — |
| the legal links' 48 px boxes | design, quality | the boxes sound; **the English line wrapped: regression D1, fixed here** | `features/auth/components/legal-line.tsx` | `e2e/auth.spec.ts` `legalLinksApart` |
| Q1, Q4, Q5, C1 (test hygiene) | quality, live-clock, contract | sound | `login-screen.test.tsx:48`, `code-screen.test.tsx:66`; `e2e/smoke-order.test.ts:13-21`; `room-bid.test.tsx:321-325`; `e2e/api-calls.spec.ts:469-484` | themselves |

### F71: its review fixes (b0f51f5a; merge 16bc617c)
| finding | reviewer | verdict | file:line | guarding test |
|---|---|---|---|---|
| L1/Q1: a lobby becoming the room tells no false start | live-clock, quality | holds | `packages/live/src/client.ts:553-562` | `client.test.ts:1082` |
| L2: a start-only resync keeps the old `at` | live-clock, quality | holds | `lib/live.tsx:390-396` | `lib/live.test.tsx:474` |
| L4/Q2: an equal value never contradicts (no loop) | live-clock, quality | holds | `lib/live.tsx:338` | `lib/live.test.tsx:495` |
| C2: a kept AWARDED meets FULFILLED or FORFEITED | contract, live-clock | holds (FORFEITED unpinned: contract N2) | `lib/live.tsx:328-339` | `lib/live.test.tsx:495` |
| C4, C1/S2/L3, C3/S3 (documented) | contract | holds as documented; every fact read is in the event that carries it at 0.13.38 | `client.ts:41-81`; `lib/live.tsx:322-399` | `client.test.ts:977`; `live.test.tsx:410, 425, 436` |
| onDropChanged, the 6 s window | live-clock | holds | `client.ts:56-80, 526, 551-562` | `client.test.ts:977, 1019, 1049` |

### F73: its review fixes (0ab5900b; merge 8f6b4ac4)
| finding | reviewer | verdict | file:line | guarding test |
|---|---|---|---|---|
| Q1 (MAJOR): the room test shows a `join` line | quality, money | holds | `features/live/room.test.tsx:1190-1240` | itself |
| Q2–Q4 | quality | hold | `room.test.tsx:24`; `lib/page-messages.ts:49-62, 83` | `room.test.tsx` F73 block |
| timing: only the lazy sheet's module changed | live-clock | no longer applies (nothing fires differently) | `features/live/room-screen.tsx:71-77` | — |
| copy and amounts: the sheet reads `common`, `states`, `live`, `join`, `topup`; the room only `detail.notFound` | money, quality | holds | `features/live/room-topup-sheet.tsx:12-19` | `room.test.tsx` |

### F62: its review fixes (fe23ca9a; merge 8e50b591)
| finding | reviewer | verdict | file:line | guarding test |
|---|---|---|---|---|
| S1/Q2 (MAJOR): the app's `?livelog=1` switch tested | live-clock, quality, security | holds (the gate; the hand-off of `.push` untested: L3/Q1) | `lib/live.tsx:430`; `packages/live/src/diagnostics.ts:45-55` | `lib/live.test.tsx:917`; `diagnostics.test.ts:28-48` |
| log content: nothing secret | security | holds (no ticket, URL, token, phone, handle or balance) | `client.ts:284-292, 512, 644, 750-759, 799, 822-829` | `client-log.test.ts:269-306` |
| SEC1: quoted strings | security | holds | `diagnostics-read.ts:14` | `diagnostics.test.ts:116-125` |
| L2, L3, Q1, Q5 | live-clock, quality | hold; no timer moved, same close order | `client.ts:284-293, 750-759`; `diagnostics.ts:57-73` | `client-log.test.ts:203, 247`; `diagnostics.test.ts:70` |
| TIMEOUT/ABORTED within the contract | contract | holds (log labels only, never sent) | `client.ts:749-759`; `diagnostics.ts:24-28` | `client-log.test.ts:203` |

## Findings (new, from this pass)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| D1 | design-match | MINOR (a regression from F72) | the English legal line wraps on Welcome and log in (the board has one line) | **fixed** e439ae83: 6 px reach toward the "·", 1 px around it; e2e asserts one line and both 48 × 48 boxes (red on F72's: 8 en states) |
| Q3 | quality | MINOR | `legalLinksApart` checked Terms' height only | **fixed** e439ae83 (same check) |
| Q4 | quality | MINOR | the log-out e2e asserted a literal `"drop.session"` | **fixed** e439ae83 for auth.spec; `connection-room.spec.ts:609` and the smoke's `:849-853` → follow-up |
| SEC-M1 | security | MINOR | an anonymous tab's sign-in overwrites another tab's kept login with no revoke or logout post (F63 D3 pins it as intended) | follow-up |
| SEC-M2 / Q6 | security, quality | MINOR | `restore()` doesn't check `loggedOut` (its comment says it does); `signOut`'s local `loggedOut` shadows the set | follow-up |
| SEC-M3 | security | MINOR | C2's bound isn't re-checked after the sleep (a backgrounded WebView resends past 28 s; fails closed) | follow-up |
| SEC-M4 | security | MINOR | the release check misses unclaimed loopback spellings (`127.1`, decimal/hex, `[::]`, `*.localhost`, …): check the parsed hostname in `resolveApiBase` | follow-up |
| N1 (money) | money | MINOR | the latch's 400 ms cap has no test | follow-up |
| N2 (money) | money | MINOR | MN2's test doesn't anchor the server's balance before the check | follow-up |
| N3 (money) | money | MINOR | wallet.ts: "errs low (only credits)" and "by SMS" are wrong | follow-up |
| N4 / Q2 | money, quality | MINOR | Q2's test doesn't show the JOIN_CLOSED answer applied (the closed copy) | follow-up |
| L1 | live-clock | MINOR | F71's `EVENT_WINS_MS` runs on `Date.now()`: a clock set back stretches it | follow-up (with F71's C1 window follow-up) |
| L2 | live-clock | MINOR | a resync changing status and start re-stamps a kept postpone for another 6 s | follow-up |
| L3 / Q1 | live-clock, quality | MINOR | the `?livelog=1` test proves the gate, not that the log's `push` reaches the client | follow-up |
| N1 (contract) | contract | MINOR | `postponed`'s `typeof startAt` guard is dead per the contract (and `{}` would end a kept start) | follow-up |
| N2 (contract) | contract | MINOR | C2's test pins FULFILLED, not FORFEITED | follow-up |
| N3 (contract) | contract | MINOR | ask drop-backend whether a re-sub's snapshot can be overtaken by a broadcast it predates (F71's L6) | follow-up: a `/contract-request` at the owner's word |
| Q5 | quality | MINOR | SEC4's renamed test asserts < 30 s, its title says 22 s | follow-up |
| Q7 | quality | MINOR | `longTimers()` and its self-test copied in two files | follow-up |
| Q8 | quality | MINOR | a real 20 ms sleep in `diagnostics.test.ts:76` | follow-up |
| Q9 | quality | MINOR | the page log singleton ignores `limit` after the first call | follow-up |

Notes:
- security: a server close reason is stored as-is in the in-memory log (never sent): a dependency on drop-backend
  keeping identifiers out of close reasons.
- security / owner (known, not F72's): F63 keeps the refresh token in localStorage outside telebirr (the owner's
  "Stay signed in" against the brief's "never localStorage").
- design: in Amharic, Privacy's box reaches ~0.4 px into the 20 px page margin (nothing clipped).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `e2e/auth.spec.ts` `legalLinksApart` (one line, both boxes 48 × 48) | F72's `legal-line.tsx` (12 px around the "·") | red, 8 (`auth-welcome-en`, `-telebirr-en`, `-error-en`, `login-*-en`: the line 64 px, at most 49) |

## Automated gate
| check | command | result |
|---|---|---|
| the fix | `pnpm build:mock` + `playwright --project=static e2e/auth.spec.ts --retries=0` | **PASS** 40/40 (red first on F72's line: 8 failed) |
| unit | `legal-line.test.tsx`, `signup-screen.test.tsx` | PASS 23/23 |
| final verify | `caffeinate -i pnpm verify` on 2ef2066c (main 4892c201 in), on AC, under final-verify.lock | **PASS** (~20:55–21:10): 30/30 turbo tasks; unit mini-app 2,154; e2e 106 + 1,038 + 2 passed, none flaky; `/drop/live` 286.68, `/welcome` 272.79, `/login` 273.01, `/signup` 274.19 kB |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | the verdict tables above: every row, reviewer, verdict, file:line, test |
| 2 | PASS | no open BLOCKER or MAJOR; the one regression (D1) fixed red then green |
| 3 | PASS | `pnpm verify` green on 2ef2066c |

## For BACKLOG §1 (the PM applies)
- Close **F72, F71, F73 and F62** on this pass (verdicts above). F12i's own fix (e439ae83: D1, Q3, Q4) is proven red
  then green and isn't re-reviewed: a row for the next combined pass.
- Move "Still not re-reviewed" past F62: every row after F62, plus F12i's own.

## Follow-ups (for the backlog)
- The 18 MINOR rows marked follow-up above, grouped by area:
  - **Session:** SEC-M1, SEC-M2/Q6, SEC-M3, Q5.
  - **Release check:** SEC-M4.
  - **Money tests and the wallet comment:** N1, N2, N3, N4/Q2.
  - **The live client:** L1, L2, L3/Q1, contract N1 and N2, Q8, Q9.
  - **Tests:** Q7; Q4's two remaining literal keys.
  - **For drop-backend:** contract N3 (a request, at the owner's word).

## What changed
- The legal line's links: each box reaches 6 px toward the "·" (8 px outside), 1 px around the "·"; English fits one
  line again.
- `e2e/auth.spec.ts`: the legal check asserts both boxes 48 × 48, apart, on one line; the log-out test reads
  `SESSION_STORAGE_KEY`.

## Deviations from the design
None. D1 restores the board's one line.

## Contract requests
None raised. Contract N3 is proposed as a follow-up, for the owner to decide.
