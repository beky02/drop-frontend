# F59 report: sync 0.13.33 + 0.13.34, no funding gate

## Review brief
- **The sync** (02ebbb71, generated only): contracts 0.13.32 → 0.13.34 from drop-backend main a43ddc7 (its contracts are
  444bb93's): 0.13.33 B29 (admin products: nothing the mini-app reads), 0.13.34 B25a (no funding gate: WS `postponed`
  requires `startAt` and `postponedFromStartAt`; POSTPONED is no longer produced, old drops keep it; B25a's five
  pendings gone from `implemented.gen.ts`).
- **`packages/live`:** `DropEnd = Closed | Cancelled`; a `postponed` always moves the start (`moved`), in the room and
  outside it; one without a start (an older server's gate, e.g. staging before its redeploy) is never an end: in the
  room a gap (one `sub`, that server's POSTPONED snapshot decides: review L1), outside it ignored (plan D1). The
  testing sample's new start is required; `END_STATUS` is typed against `DropEnd`.
- **Readers:** the waiting room (`features/wait/leave-for.ts`), the room (`features/live/room-access.ts`: an old
  POSTPONED drop → the result, as the waiting room; review D1) and the live provider (`lib/live.tsx`, F57's file: the onEnd line) drop the gate's branch; My drops
  reads an old POSTPONED drop as a cancel with what came back (`my-drops-screen.tsx`), as the result does (plan D2).
- **Marks:** `scripts/sync-contracts.test.mjs` pins B25a's pendings gone (B21h, B23f, B25c, B26c stay).
- **Not done:** copy (none promises a postpone or refund for too few players: plan D4); "the results list" (no V2
  screen reads `status=results`: D3); admin (F11). ADR-019's "the funding gate is checked at the start" is history now.
- **Risk:** live (no postpone ends a drop; a gate message can't corrupt the clock), money (no refund implied, no wallet
  re-read for a postpone, old gate drops not shown as lost), contract (the marks).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `sync-contracts.test.mjs` "on today's contracts/…" (B25a's pendings gone; four tasks left) | 0.13.32's contract (read from git in memory; nothing written to `contracts/`) | red: five B25a pendings |
| `drop-state.test.ts` "a postponed without a new start (an older server's gate) is ignored in the room / outside it" | main's code (it ended the drop) | red, 2 |
| `drop-state.test.ts` "a postponed always moves the start and ends nothing…" | the gate's ending back in `drop-state` | red |
| `wait-room.test.tsx` "a postpone… never sends the waiting room to the result, and nothing re-reads the wallet" | the gate's ending back | red |
| `room.test.tsx` "a postpone is never an end…: the room sends no one to the result or Detail" | the gate's ending back | red |
| `live.test.tsx` "a postpone ends nothing…: no ended refetch…" | the gate's ending back | red |
| `my-drops.test.tsx` "a drop the funding gate postponed…: as a cancel, its chip and its refunds, never ended or lost" | main's code (read as lost); after review Q2 also the POSTPONED mapping removed: the chip, the refunds link and "no Ended" each fail | red |
| **Review fixes** | | |
| `drop-state.test.ts` "a postponed without a new start (an older server's gate) in the room: gap…" (L1) | the first fix's "ignored" | red: `ignored` ≠ `gap` |
| `client.test.ts` "postponed moves the room's start…; an older server's without a start: one sub, its snapshot decides" (L1, L2: no validator) | the first fix's "ignored" | red: subs 1 ≠ 2 |
| `room-access.test.ts` "over or cancelled… an old POSTPONED drop too" and `room.test.tsx` "opened on a drop the funding gate postponed… → the result" (D1) | the old Detail branch | red |
| `wait-room.test.tsx`, `live.test.tsx`, `client.test.ts` onEnd: "the move arrived" (Q3) | every postpone dropped (`newStartOf` always null) | red, 3 (and the F29b moved test) |
| `view.ts` `END_STATUS satisfies Record<DropEnd["type"], …>` (C3) | the `postponed` key put back | typecheck red: 1 error |

## Automated gate (lean)
| check | result |
|---|---|
| `pnpm contract:sync --check` | clean (0.13.34) |
| `pnpm check` | PASS |
| `pnpm build` + `pnpm size` | PASS: the largest route 284.79 kB gzipped |
| `pnpm build:mock` + e2e (wait-room, live-room, my-drops, detail, connection-room, connection-screens) | PASS, 212 |

## Self-review
- Server is right: no postpone shows an end, a refund or a wallet change; an older server's gate postpone is decided by
  that server's snapshot (room) or REST's status (outside), never by the client.
- Money: no amount computed; My drops' cancel card reads the row's `outcome.refundedSantim` only (and hides it with no
  bids, the approved pending rule); no copy changed.
- Clock: the countdown moves only to a `postponed`'s own `startAt`; a message without one changes no start.
- Idempotency, static export, boundaries, privacy: untouched.
- Async tests: each postpone test now also asserts the move arrived (review Q3), so none passes on a dropped message.
- Docs: the live README, view.ts, wait-screen and the tests' wording no longer describe the gate's end.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 sync 0.13.34, `--check` clean, types compile | MET | `pnpm contract:sync --check` clean; `pnpm check` PASS; the marks pin |
| 2 a postpone always moves the countdown; nothing reads one as stopped/refunded; old POSTPONED drops render | MET | the drop-state, client, wait-room, room, live, room-access, leave-for, my-drops and result tests above; "the results list": no V2 screen reads `status=results` (D3, confirmed by spec-verifier) |
| 3 real-backend smoke | see "Real-backend smoke" | |
| 4 `pnpm verify` green, no BLOCKER/MAJOR open | see "Final gate" | L1 (the only MAJOR) fixed in 862da23b |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2MyDrops | Finished: an old POSTPONED drop as the cancelled card | — | — | the existing cancelled card (no bids: the chip alone and the refunds link), checked by design-match against the board's refund row; no new screenshot state (design-match D2: the existing no-bids cancel state) |
| V2Waiting | moved (unchanged) | ✓ | ✓ | `wait-postponed-*` unchanged |
| V2Result | POSTPONED (unchanged) | ✓ | ✓ | `result-postponed-*` unchanged |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock | MAJOR | an older server's gate postpone ignored in the room: the held SCHEDULED outranks REST, the countdown holds at 0:00 and the refund isn't re-read until a chance resubscribe | fixed in 862da23b: a gap in the room (one sub; the POSTPONED snapshot decides: the result, the refund re-read via onSnapshot); ignored outside (no snapshot there); red first |
| L2 | live-clock (quality Q1) | MINOR | the client's gate case ran with the validator, which drops the frame before drop-state | fixed in 862da23b: no validator for that case; asserts no console error |
| D1 | design-match (contract, money noted) | MINOR | the room sent an old POSTPONED drop to Detail ("postponed"), the waiting room to the result ("cancelled · refunded") | fixed in 862da23b: the room sends it to the result too. Detail's own POSTPONED line and badge stay (copy: the owner's) |
| Q2 | quality (spec S1, money M2) | MINOR | My drops' F59 test: `/^Lost/` can't fail; "what came back" unasserted | fixed in 862da23b: no Ended/See the result, the refunds link, no amount line |
| Q3 | quality | MINOR | the postpone tests only assert that nothing happened | fixed in 862da23b: each asserts the move arrived |
| C3 | contract (live-clock L4, quality Q4) | MINOR | `END_STATUS.postponed` unreachable, untyped | fixed in 862da23b: removed, `satisfies Record<DropEnd["type"], …>` |
| C1, C4, Q4 | contract, quality, live-clock L4 | MINOR | stale gate wording (wait-screen, live README, view.ts, leave-for.test header and duplicate, ws-types.test, result-view, cta) | fixed in 862da23b. Left: `lib/live.tsx` lines 6/39/83 (F57's file: reword at the F57 merge, quality Q5), `packages/api/src/queries/join.ts:12` (F57's area) and `e2e/result.ts:156` (outside owns): follow-up |
| C5, L3 | contract, live-clock | MINOR | 0.13.34's `postponed` says "Refetch GET /drops/{id}/me"; nothing re-reads it on a move | rejected: `MyDropState` holds nothing a move changes (entries carry over, nothing refunded), main never read it for a V2 move, and the owner's "API calls only when needed" (2 Dec); the wait-screen comment now says so |
| M1 | money | MINOR | the ignored gate postpone dropped the old money re-read | fixed by L1 (the POSTPONED snapshot's onSnapshot re-reads `me` and the wallet) |
| M3 | money | MINOR | "Cancelled · refunded" shows even when `refundedSantim` is 0 (a free-entry gate drop) | follow-up for the PM: the chip copy is the owner's (as CANCELLED since F30b) |
| D2 | design-match | MINOR | no screenshot of the chip-alone card for an old POSTPONED row | accepted: the existing no-bids cancel state; the unit test pins chip, link and no amount |
| S2 | spec | MINOR | spec status `planned` | fixed: `verifying` |
| S3 | spec | MINOR | report sections missing; D1/D4 not listed for the PM | fixed: this report, "For the PM" below |
| S4 | spec | MINOR | My drops' look changes for old POSTPONED drops ("Ended" → "Cancelled · refunded") | for the PM to confirm (plan D2): the result's cancel view, the owner 28 Nov |
| S5 | spec | MINOR | the spec says "B26c 4"; it's 3 | noted: the pin checks the tasks left, not counts; the spec line is the lead's |

Notes: quality Q5 — the F57 merge has one conflict hunk in `lib/live.tsx` (F59's onEnd line); resolve as
`if (end.type === "cancelled") refetchEnded(dropId); else if (end.type === "closed" && joined.has(dropId)) refetch(dropId, "closed");`
(taking F57's side unchanged fails the typecheck), then re-run `lib/live.test.tsx`.

## For the PM / owner
- **D1, staging:** until staging runs 0.13.34, a drop its funding gate postpones is handled as before for a joined
  user in the waiting room (that server's snapshot sends them to the result and re-reads the refund, after one
  resubscribe); outside the room REST's POSTPONED rules. No owner call is needed now that L1 is fixed.
- **D2 / S4:** My drops shows old POSTPONED drops as "Cancelled · refunded" (was "Ended"), as the result does.
- **D4:** PRD §9 still describes the gate ("no one is charged" when too few join): PRD drift for the owner's docs.
- **M3:** "Cancelled · refunded" with ETB 0 back (a free-entry drop): copy, the owner's.
- **Detail:** an old POSTPONED drop's Detail still says "This drop has been postponed." with a "Postponed" badge:
  copy, the owner's (no route lands there now but a direct link).

## Gaps
- The red proof of the marks pin ran in memory against 0.13.32 (writing to `contracts/` is protected).
- An older server's gate postpone can't be produced by drop-backend 0.13.34; L1's path is proven by the client test
  with the fake server, not on a real backend.

## Final gate
`pnpm verify` on 435fa774 (review fixes 862da23b, main 681387a8 merged; under `final-verify.lock`, 13 GB free):
**exit 0**. Vitest: config 59, i18n 37, core-ts 179, telebirr 15, ui 492, api 1710, practice 137, live 240, miniapp
1946, scripts 385. Playwright: 100 passed; 980 passed, 1 flaky; 2 passed. Size: the largest route 284.68 kB gzipped
(limit 290). The flake: `acceptance.spec.ts` "acceptance-drop-am" failed first at 765 ms (`page.evaluate`: the mock's
`db` not on the page yet, a startup race while lane B's smoke loaded the machine), passed on retry; before any
postpone code runs.

**After merging main with F57 (0efc5213; merge 976ea3d9: `lib/live.tsx`'s onEnd keeps F59's cancel-only refetch and
F57's close branch, the "cancel or postpone" wording fixed, F57's postpone test timing with F59's expectations):**
`pnpm verify` **exit 0** under the lock, no flakes. Vitest: api 1732, live 240, miniapp 1966, the rest as above;
Playwright: 100, 989, 2 passed. Size: the largest route 285.6 kB gzipped (limit 290). `pnpm check` before it: only the
auth code-screen long-wait tests failed under load 9.35 (the known machine-load flake); that file passes alone, twice
(21/21), and F59 touches no auth file.

## Real-backend smoke
| run | build | result |
|---|---|---|
| 1 | 47ad840c (before the review fixes), drop-backend 0.13.34, `make seed-drop`, no admin tokens | **37 passed, 3 skipped** (F54's postpone and F12e's cancel: no `SMOKE_ADMIN_TOKENS`; F50 delivered: fulfilment off in dev) |
| 2 | 862da23b, `--grep "F54\|F12e"` | not a run: the steps are serial (401 without the earlier login) |
| 3, 4 | 862da23b, two dev admin tokens, `make seed-drop` + a 36/45-minute drop | steps 1–20 passed; F54 passed the move by two admins, the gateway's `postponed` in the waiting room (the banner and the new countdown with no reload), the balance unchanged and the DROP_POSTPONED notice, then failed on Home's card: Home shows the two soonest upcoming drops (`HOME_UPCOMING`) and two unstarted drops from my earlier seeds came first (environment, not F59's code) |
| 5 | 976ea3d9 (merged with F57), under `smoke.lock`, two dev admin tokens, `make seed-drop` + a 36-minute drop, started 08:31Z once drop-backend listed nothing upcoming | not a run: Chromium's launch timed out (180 s) — the Mac slept (lid closed, on battery) until 10:49Z and is still on battery, so no re-run (the smoke's precondition is AC power) |

**What the smoke proves for F59:** run 1 (every step but the two admin-token steps and F50's fulfilment-off step) on the
F59 code before the review fixes; runs 3 and 4 the postpone path itself on the fixed build (two admins' move, the
gateway's `postponed`, the waiting room's banner and new countdown with no reload, nothing charged, the notice).
**Not run on drop-backend with the final build:** F54's remaining screens (Home's card, Detail's bar, My drops, H3),
F12e's cancel with its refunds (needs the admin tokens), and the chain after step 20. The review fixes after run 1 touch
only an older server's postpone (unreachable on 0.13.34), the room's exit for a POSTPONED status, comments and tests;
F57 (merged) ran its own smoke 40/40. **Follow-up:** one full `pnpm smoke` with `SMOKE_ADMIN_TOKENS` on AC under
`smoke.lock` on local main.
