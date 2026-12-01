# F52 plan: real-backend coverage of the served-but-unproven screens

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Run `/task F52 auto`"). Branch
`task/F52-real-backend-coverage` from local main cd53934. Scoped by the PM's message and the integration audit (no
project-lead scope: in lane mode the PM keeps the board). The smoke's edits wait for lane A's F51 to merge.

## Understanding
The integration audit found screens drop-backend serves today that no smoke step proves. This task proves them in the
real-backend smoke. Each extends the step that already reaches the state, or adds one where none does. Each is seen
failing first with its rule turned around. A scope item the app or this stack can't reach is named with its reason, not
faked. No app code: a bug becomes a finding with steps.

## Doc conflicts and decisions
- **D1 Phase-1 flags (item 1):** `/config` reads `telebirrLogin`, `topup` and `saferPlay` all false today
  (`otpLogin`, `paidBidding` true). A new step after F30e (the account signed in) checks:
  - the REST flags;
  - welcome (signed out) has no "Continue with telebirr";
  - Me has no safer-play group or limits row;
  - `/me/limits/` sends to Me (routes.ts, F34b);
  - transactions have no Top-ups chip.

  Each screen is read only once the app holds the server's `/config`: the app's fallback config is phase 1 too, so an
  absence read before the answer proves nothing (review Q1). The wallet isn't checked: it draws no top-up control in
  any phase (review M1).

  If a flag ever reads true, the step names it and skips.
- **D2 The win step's rows (item 2):** after AWARDED, `GET /me/notifications` holds the account's PRIZE_WAITING for the
  drop, and H3 shows "Your {product} is waiting for you". The rival's inbox (F31b's second account, `run.rival`) holds
  WINNER_ANNOUNCED with the winner's handle (the result's `winnerHandle`); a page signed in as the rival shows
  "{handle} won the {product}". The rival's tokens are refreshed first (review L4). The
  server writes both a few seconds after the close: polled, never assumed.
- **D3 The cancel step's row (item 3):** after the two admins' cancel, the account's DROP_CANCELLED for the drop carries
  `params.amountSantim` equal to what came back (`spent`), and H3 shows "{product} drop was cancelled · ETB … is back in
  your balance" with that amount.
- **D4 Pause and resume (item 6), in the cancel step:** its drop is LIVE, joined and bid in, with two admins, before
  the cancel. A page in the room's context opens that drop's room.
  - The two admins pause it (202, then 200 with the approval id).
  - The room shows the paused line and "Bidding is paused", and the clock holds still. `GET /drops/{id}` reads PAUSED.
  - The two admins resume it. The room is live again, its clock running.
  - Then the cancel as today. The main live drop is never paused, so the win step's timing is unchanged.

  **Finding:** the room doesn't show the pause's reason. The contract's WS `paused.reason` "is the admin's public
  reason" and is "shown to users", but the room draws only `live.pausedStatus`, and no frame draws a paused room.
  Showing an admin's text to players is the owner's call (copy), so it goes to the PM with the steps. The step asserts
  what the app shows.
- **D5 My drops' Finished tab (item 4):** a new step after the win (and after the cancel): `/me/drops/?tab=finished`
  lists the rows `GET /me/drops?tab=finished` gives, the won drop and the cancelled one among them, by product name.
- **D6 Detail's lobby before the live join (item 5):** a new step before F12e's live join, on a page in the room's
  context (the lobby comes over wss). It opens the same live drop the join picks. It checks:
  - the stage's clock runs and isn't stale (it needs the socket's lobby, not REST alone: review L3);
  - the players count and the phase word (`data-phase`) are the gateway's lobby's, read through the account's own socket
    (`serverLobby`, a twin of `serverSnapshot` that expects a lobby), re-read up to three times when a phase boundary
    falls between the reads (review L7);
  - no Bid bar and no Latest bids before joining (rule 11);
  - "Join live" at the server's entry fee.
- **D7 The Drops tab (item 7):** the "Starting soon" list is `GET /drops?status=upcoming`'s drops, by name, in the
  server's order.
  - **Not provable: the results list.** V2's Drops tab has none (it draws "Live now" and "Starting soon"), and no
    app code reads `?status=results`. Ended drops show on Winners (F31a proves them) and on each drop's result page.
- **D8 F32b by code (item 8):** page through `GET /winners` by its cursor until the seed winner's award, then
  `GET /winners?q=<its code>` must find it (the search's own proof). Still skipped on the seed number's daily code cap.
- **D9 Low balance (item 9): not reachable here.** Detail's and the room's low lines need the balance under that drop's
  entry or next fee (cta.ts, room-state.ts). A fresh account starts with ETB 1,000 of demo money and the seed's fees
  are ETB 10 to 40, so it would mean ~ETB 990 of spending: about six full ladders, each needing a rival. drop-backend
  has no debit route. (Me's and the wallet's line can't hold either while a free drop is open.) The mock's e2e pins
  the lines (F30a, F34a). Review M2/S2 corrected the reason.
- **D10 NO_WINNER (item 10):** drop-backend has NO_WINNER results already (46 on 30 Nov: seeded drops nobody bid in).
  A new step after F29a opens the first one from `GET /drops?status=results` on its public result page: "No bids were
  placed, so there's no winner. Entry fees aren't refunded." and no winner card. If none is listed, it skips with that
  reason.
- **D11 Tickets (30 a minute per user):** the new sockets (Detail's lobby page, the cancel's room page and
  `serverLobby`) cost a few tickets. The 4409 step already waits out a 429. `serverLobby` is called at most twice.
- **D12 Red first:** each step or extension is run once with its rule turned around, on a subset run (`-g`) where its
  prerequisites allow (the cancel and win extensions need the longer subsets). Then a full run with no
  `--grep-invert` (AC 2), once F51's receipts make F34c pass.

## Design
`e2e/live-backend.smoke.ts` only: four new steps (the Drops tab, NO_WINNER, flags, Detail's lobby), one new step after
the win (Finished tab), extensions to F32b, the cancel step and the win step. Helpers: `serverLobby` (with `serverSnapshot`),
and an inbox poll (`rowOf(request, headers, type, dropId)`). Drafts stay in the session's scratchpad until F51 merges.
No app code, no mocks, no copy.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| A1 / V2Me / H2 | `/welcome/`, `/me/`, `/me/transactions/`, `/me/wallet/`, `/me/limits/` | phase-1 entry points absent | D1 | — (the smoke takes none) |
| V2Detail | `/drop/?code=` | a live drop not joined: lobby, no Bid | D6 | — |
| V2Live | `/drop/live/?code=` | paused → resumed | D4 | — |
| V2Notifications | `/me/notifications/` | PRIZE_WAITING, WINNER_ANNOUNCED, DROP_CANCELLED rows | D2, D3 | — |
| V2MyDrops | `/me/drops/?tab=finished` | the won and the cancelled drop | D5 | — |
| V2Drops | `/drops/` | Starting soon from the server | D7 | — |
| V2Result | `/drop/result/?code=` | NO_WINNER | D10 | — |

## Files
- `e2e/live-backend.smoke.ts`: the steps and extensions above. One change to F44's existing room step (the PM's OK,
  1 Dec): its clock check takes the server's offset from the snapshot's `serverTime` (review L9), as the app does.
- `docs/tasks/F52/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | Each step or extension green on drop-backend, red first (D12): "F52: the Drops tab…", "F52: phase 1…", "F52: Detail of a live drop not joined…", "F52: a NO_WINNER result…", "F52: My drops' Finished…", and the F32b, cancel (pause, resume, DROP_CANCELLED) and win (PRIZE_WAITING, WINNER_ANNOUNCED) extensions. D7's results list and D9's low balance named as not reachable. |
| 2 | A full smoke run with no `--grep-invert`, after F51: every step green or skipped by its own condition |
| 3 | `pnpm verify` green; the panel (money, live-clock, quality, spec) |

## Risks
- **Money:** the DROP_CANCELLED amount must be the server's refund (`spent`, as the ledger shows), never a sum the
  test makes up.
- **Live:** the pause must hold the clock (frozen 2 s) and the resume must run it again; both read from the room, with
  `GET /drops/{id}`'s status as the server's word. Pausing a second drop, never the main one, keeps the win step's
  timing.
- **The run:** tickets (D11); the rival's access token at the win step (well inside its 15 minutes); the seed number's
  daily code cap (F32b skips by its own condition).
- **Privacy:** the rival's page shows the account's handle only, and no phone number is logged.

## Out of scope
App code (the pause reason is a finding); B25's and B23f's screens; speed work; copy.

## Sub-tasks
None.
