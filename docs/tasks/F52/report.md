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

## Status (1 Dec 2026, 01:00 EAT): paused on drop-backend's environment
Every step and extension is applied. A first full run (no `--grep-invert`, 30 Nov ~20:20 UTC) passed 35, with every F52
step green except the rival's H3: a page given the access token alone is signed out. Fixed: F31b now keeps the rival's
session. Five reds are proven (below). Still to run:
- the reds for the pause (in the cancel step), the DROP_CANCELLED amount, the win rows and the Finished tab;
- a full green run with no `--grep-invert`;
- the panel and the final verify.

Why it stopped:
- From ~20:35 UTC drop-backend's dev scheduler started SCHEDULED drops ~10 minutes late (DR-QX40B: start 20:55:01Z,
  LIVE ~21:05). The cancel step's wait for LIVE (start + 90 s) failed twice.
- Then F44's room step failed twice on "the room's clock isn't the server's deadline". It passed in every earlier run,
  and the containers' clocks match this Mac's.
- The Mac looks loaded or asleep between and during runs (load average 51, then 20; gaps of 16 and 48 minutes
  between commands; `make seed-drop` took ~15 minutes once).
- The session's request to keep the computer awake was denied. Told to the PM.

## Automated gate
| check | command | result |
|---|---|---|
| smoke, full (first) | `make seed-drop`; `DROP_PORT_BASE=4173 SMOKE_ADMIN_TOKENS=… pnpm smoke` (no `--grep-invert`) | 35 passed, 1 failed (the rival's H3, fixed after), 3 not run after it |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|

## Tests proven
| step | how it went red |
|---|---|
| F52 the Drops tab | one card more than the server lists: red (1, not 2) |
| F52 NO_WINNER | a Winner badge expected: red, none |
| F52 phase 1 | the limits screen expected at `/me/limits/`: red, the route went to Me |
| F52 Detail's lobby | a Bid bar expected before joining: red, none |
| F32b by code | the code search expected empty: red, it found the award |

## Findings (for the owner, through the PM)
- **The room doesn't show a pause's reason.** WS `paused.reason` is "the admin's public reason" and the contract says
  it is shown to users, but the room draws only "The drop is paused. The clock stands still." No frame draws a paused
  room. With the owner (the PM, 30 Nov). The step asserts the paused line, Bid off, a still clock, and no reason.

## Gaps
- Not reachable here: the Drops tab's results list (D7) and the low-balance lines (D9).
