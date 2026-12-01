# F52 report: real-backend coverage of the served-but-unproven screens

## Review brief
- **What:** `e2e/live-backend.smoke.ts` only, no app code. New steps:
  - **the Drops tab:** Starting soon is `GET /drops?status=upcoming`, in the server's order;
  - **NO_WINNER:** a public result nobody bid in: no winner badge, the "no bids" lines;
  - **phase 1:** `/config`'s three flags off, and no telebirr login, safer play, limits route, wallet top-up or Top-ups
    chip;
  - **Detail of a live drop not joined:** the gateway's lobby players and phase word, Join live at the entry, no Bid,
    no feed (rule 11), in the room's context;
  - **My drops' Finished tab:** the won and the cancelled drop, as `GET /me/drops?tab=finished` gives them.
- **Extensions to existing steps:**
  - **F32b:** finds the seed's award by paging `GET /winners`, then by its code;
  - **the cancel step:** two admins pause and resume the drop with its room open (the paused line, Bid off, the clock
    still; then running), then its DROP_CANCELLED carries the refund, also on H3;
  - **the win step:** PRIZE_WAITING to the account (API and H3), and WINNER_ANNOUNCED with the winner's handle to the
    rival (API, and the rival's own H3).
- **Helpers:** `serverLobby` (a lobby-reading twin of `serverSnapshot`) and `rowOf` (polls an inbox for a notice).
  F31b's rival now keeps its session, for its H3.
- **Where the risk is:** money (the DROP_CANCELLED amount is the server's refund, compared with `spent` as the ledger
  shows it); live (the pause and resume read from the room, the main live drop never paused); tickets (30 a minute).
- **Decisions:** auto-approved plan, D1–D12.
  - Not reachable here: the Drops tab's results list (V2 has none) and the low-balance lines (free drops are open,
    and a fresh account starts with ETB 1,000).
  - The pause reason isn't shown by the room: the owner's call (the PM, 30 Nov). The step asserts today's behaviour.
- **Not done:** app code; B25's and B23f's screens.

## The night of 30 Nov (history)
The runs stopped from ~20:35 to 07:18 UTC. The Mac was asleep: lid closed, on battery, with brief wakes. drop-backend's
engine, worker and API froze in between, so scheduled drops started ~10 minutes late, a seed took ~15 minutes, and
F44's room clock check failed. The PM held the runs, the owner plugged the Mac in, and the panel reviewed the code
meanwhile. Review L9 turned up the check's own share of the failure: it ignored the server's clock offset (fixed).

## Automated gate
| check | command | result |
|---|---|---|
| reds | subset runs (`-g`), each after `make seed-drop` with fresh admin tokens | every one red as meant (Tests proven) |
| smoke, full (first) | `make seed-drop`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke` (no `--grep-invert`) | 35 passed, 1 failed (the rival's H3, fixed after), 3 not run after it |
| final | `pnpm verify` under the lock, after merging main 8c9ba94 (dfe473e) | PASS: e2e live 67, static 967, dev 2, no flakes; unit miniapp 1,902, root 251; build; size, the largest route 284.72 kB. The smoke isn't in it (its full run is the next row) |
| smoke, full (after the review fixes, 403c147) | the same, drop-backend 4005a55 (0.13.31, `DEV_TLS=1`) | **39 passed, none skipped**: every F52 step, F34c, F32b (the seed's award found by paging), F49's four including the outage case, F50's pill |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | every step and extension green on drop-backend (the full run's lines below), each red first (Tests proven); D7's results list and D9's low balance named as not reachable |
| 2 | done | the full run with no `--grep-invert`: 39 passed, none skipped |
| 3 | done | the final `pnpm verify` green (gate); the panel: money and live-clock PASS, quality's MAJOR fixed, spec's only failure the then-pending runs; no BLOCKER or MAJOR open |

The full run's F52 lines:
```
F52 drops: Starting soon lists the server's 1 upcoming drop(s) in its order
F52 result: DR-4VG1M (Seed phone) ended NO_WINNER — nobody bid, no winner shown
F52 flags: phase 1 on the server's /config — no telebirr login, no safer play (the limits route goes to Me), no Top-ups in transactions
F52 detail: DR-0ECFS live, not joined — the lobby's clock running, 2 players and phase WARMUP as the gateway's lobby; Join live at Free
F52 room: DR-3QZJ7 paused by two admins (the room's paused line, Bid off, the clock still), resumed (running)
F52 win: PRIZE_WAITING to Renamed29886, WINNER_ANNOUNCED to Rival67062 (on its H3)
F52 my drops: the Finished tab shows the won drop (its claim by code) and the cancelled one (its refund) among the server's 2 finished row(s)
```

## Tests proven
| step | how it went red |
|---|---|
| F52 pause (cancel step) | "the clock keeps running while paused": red, it held at 5:00 for 5 s |
| F52 DROP_CANCELLED (cancel step) | the amount expected one santim more: red, the server's was 1200 (= spent) |
| F52 WINNER_ANNOUNCED (win step) | a handle not the winner's expected: red, it carried the winner's ("Smoke93834") |
| F52 Finished tab | the cancelled card expected twice: red, exactly once ("came back: ETB 12"). A first by-code version found 0 (a cancelled card links to the refund, not its code): rewritten |
| F52 the Drops tab | one card more than the server lists: red (1, not 2) |
| F52 NO_WINNER | a Winner badge expected: red, none |
| F52 phase 1 | the limits screen expected at `/me/limits/`: red, the route went to Me |
| F52 Detail's lobby | a Bid bar expected before joining: red, none |
| F32b by code | the code search expected empty: red, it found the award |

## Review findings
Panel: money PASS, live-clock PASS, spec FAIL only on the pending runs (known), quality FAIL on Q1 (fixed).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | Phase 1's absence checks could pass before the app read `/config` (its fallback is phase 1 too) | fixed in 403c147: each screen is read after `GET /config`'s answer. Not re-reviewed |
| M1 / S1 | money, spec | MINOR | The wallet top-up check can't fail (the wallet draws none in any phase) | fixed: dropped, the reason in the step and D1. Note for the PM: wallet-screen.tsx's header comment still describes top-up controls it doesn't draw |
| M2 / S2 | money, spec | MINOR | D9's reason cited Me's rule; Detail's and the room's lines are per drop | fixed (D9: the ~ETB 990 drain, no debit route) |
| M3 / Q4 | money, quality | MINOR | NO_WINNER: no refund-row check; the title matched the body | fixed: `[data-refund]` none; the title as a heading |
| L1 / L2 / L5 / Q10 | live-clock, quality | MINOR | The held clock could be dashes; the resume not tied to the server's deadline; single status reads | fixed: digits required; resumed never behind held (red-proven rule nearby); the admins' 200s carry the status |
| L3 / L7 / Q2 / Q3 | live-clock, quality | MINOR | Detail's lobby proven only by the phase word; a phase race; a substring players match; rule-11 guards presented as proof | fixed: the stage clock running and not stale; the phase re-read up to three times; the players line exact; rule 11 commented as guards |
| L4 / Q7 / S3 | live-clock, quality, spec | MINOR | The rival's token could be past 15 minutes; a silent `if (run.rival)`; the result read unchecked | fixed: the rival required and refreshed first; the read status-checked |
| L6 / Q5 | live-clock, quality | MINOR | `serverLobby` ignored gateway errors and wasn't typed `Lobby` | fixed |
| Q6 | quality | MINOR | The cancel and win steps' timeouts didn't cover the new waits | fixed (+120 s, +90 s) |
| Q8 / S4 | quality, spec | MINOR | The Finished tab matched by product name (every seed drop is "Seed phone"), no tab-selected check, an overclaiming log; F50's "Last" comment stale | fixed: the tab selected; the won card by its claim's code, the cancelled card by its chip and the server's refund; the log and comment reworded |
| Q9 / S5 | quality, spec | MINOR | F32b stopped at 20 pages with a wrong skip reason; reads unchecked | fixed: to the end (cap 100), status-checked, the right reason |
| Q12 | quality | MINOR | A 4409 on the main room during the cancel's room page would surface far away | fixed: the main room's close code checked as none after it |
| S6 | spec | MINOR | The plan's Design and AC rows missed the Drops tab step | fixed |
| L9 | live-clock | MINOR (in F44's step) | F44's room clock check ignored the server's offset, so clock lag after a sleep failed it while the app was right | fixed here (the PM's OK): the offset from the snapshot's `serverTime`, as the app's pong |
| S7 | spec | MINOR | The README row says `todo` | the PM's board |
| L8 / S8 | live-clock, spec | NOTE | "No reason shown" pins the gap with the owner | kept, commented: it flips if the owner shows the reason |
| L10 / Q11 | live-clock, quality | NOTE | The pause adds wall time before the win; a rare race on the Drops tab's count | noted: the win step annotates when its outage case can't run |

## Findings (for the owner, through the PM)
- **The room doesn't show a pause's reason.** WS `paused.reason` is "the admin's public reason" and the contract says
  it is shown to users, but the room draws only "The drop is paused. The clock stands still." No frame draws a paused
  room. With the owner (the PM, 30 Nov). The step asserts the paused line, Bid off, a still clock, and no reason.

## Gaps
- Not reachable here: the Drops tab's results list (D7) and the low-balance lines (D9).
- The review fixes (403c147) weren't re-reviewed; each new check is green in the full run, and the reds above cover the
  pause, the refund, WINNER_ANNOUNCED and the Finished card.

## Follow-ups (for the PM)
- The pause reason (D4): the owner's call; the step flips with it.
- wallet-screen.tsx's header comment describes top-up controls the screen doesn't draw (review M1): app code, a
  one-line comment fix.
