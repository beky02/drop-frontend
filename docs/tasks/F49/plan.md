# F49 plan: connection loss on drop-backend (F43's other scenarios on the real server)

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Next is F49. Run `/task F49 auto`"). Branch
`task/F49-connection-real-backend` from local main 9de39c9. The smoke's edits wait for lane A's F47b to merge (the PM).
Runs against drop-backend wait for the PM's go (B23c's migration, 30 Nov).

## Understanding
F44 proved the live room's reconnect on drop-backend's wss gateway. F43, F43b and F43c proved every other
connection-loss scenario on the fake live server only. This task proves on the real server the four whose behaviour the
real gateway decides:
- a user's sixth connection closing the oldest with 4409;
- the room opened while offline, before any snapshot;
- Home's and Drops' live cards cut and resumed;
- the drop closing during an outage.

They go in as steps of the real-backend smoke, in the room's own context (F44), each seen failing first. The cut is the
test's, as in F44, since Chromium's offline emulation leaves an open WebSocket be. App code stays as it is: a bug is a
finding with steps.

## Doc conflicts and decisions
- **D1 Spikes (30 Nov 2026, against the running stack):**
  - **4409** (`scratchpad/f49-spike-4409.mjs`): with seven of one user's sockets open, the gateway closed the two
    oldest with 4409 and kept five, as the contract says ("more than 5 connections on one server": the oldest
    closed with 4409).
  - **The app's three** (`scratchpad/f49-spike-app.mjs`: 4409 in the room, offline first, Home's cards): written, held
    by the PM's stop (B23c's migration), then dropped on resuming after F50 (30 Nov 2026). The smoke steps' own runs,
    each red first (D4), cover the same ground on the same stack.
- **D2 Where each step goes in the serial smoke** (the room's context is the gate's, F44):
  1. **Home's and Drops' live cards:** after the gate, before the live join, on a new page in the room's context. The
     account is in no live drop yet, so the cards follow the lobby.
  2. **Offline before the first snapshot:** after the join, before F44's room step, on the room's page.
  3. **4409:** right after F44's room step (the room live, the account leading).
  4. **The drop ending during an outage:** inside the win step, around the server's close.
- **D3 How each is cut and proven:**
  - **Cards:** the context offline, and the page's own sockets (a page-level pass-through route) closed with 3000.
    - Cut: every live clock dimmed (`data-stale`) and frozen 2 s, and Home's offline banner.
    - Back online: no stale clock, and the clocks run again from the gateway's lobby.
    - The same on `/drops/`.
  - **Offline first:**
    - The ticket request is held, the context goes offline, then the held request fails as a dropped network would.
    - While offline: the room's offline screen. Try again is heard while offline (busy).
    - Back online: the room opens by itself (no reload) on the real snapshot (Bid at the server's next fee).
  - **4409:**
    - The smoke opens more sockets for the account (its own tickets, for the gated gateway only), one at a time, each
      seen open, until the room's is closed: five with the room's alone counted. The dev gateway (one process; its
      per-user list in `hub.py`) may still count earlier connections the smoke closed (the first full run needed
      eight), so up to 20, and a miss names how many opened and closed.
    - The room's own close code is read from the gateway's side of its routed socket: 4409 (review L2).
    - The room shows its replaced screen (the generic error with Try again).
    - No ticket at all from the step's start to 10 s after the close (past the backoff's longest step): the contract
      says don't reconnect.
    - The five are closed. Try again reloads, and the room is live and leading again.
  - **The end:**
    - About 15 s before the server's deadline (at once when nearer, but more than 8 s), the context goes offline and the
      room's socket is closed; the cut counts only if the drop is still LIVE after it. When it can't run (no deadline,
      too near, or the cut after the close) the run says why, in the log and as a reporter annotation, and the room
      goes on as F44's (a full run's earlier steps take ~5 of the seed's ~5.5 minutes). Not a failure: the run's pace
      decides it.
    - The poll waits for AWARDED through the API.
    - While cut off: still the room, Bid "off" ("Reconnecting…"), no "Drop ended" and no result.
    - Back online: the room leaves for the result (the claim follows as today).
- **D4 Red first (AC 1):** each step is run once with the rule it pins broken (an expectation turned around). Cards,
  offline first and 4409 use short subset runs (`-g` through the step). The end uses a full run, whose earlier steps
  show green. Then a full green run.
- **D5 The smoke's `codeFor`** (found by the 4409 spike; resolved by lane A's F47b, `arrivedSince`, before F49 resumed): drop-backend's dev SMS sink keeps the last 200 messages. Once
  it is full, "the messages after the count" is always empty, so no code is ever found and the first sign-up fails.
  Told to the PM for lane A's F47b. If F47b doesn't carry the fix, F49 does: count the number's own messages, then
  poll for one more.
- **D6 No contract note:** the gateway's limit and close code match the contract (D1).

## Design
`e2e/live-backend.smoke.ts` only (and an `e2e/smoke-*.ts` helper if the steps share one). The room's context, its
pass-through routes and `roomGate` are F44's. No app code.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Home / Drops | `/`, `/drops/` | the cards cut (frozen, dimmed, offline banner) → resumed | D3 | — (the smoke takes none) |
| States (G3) | `/drop/live` | offline before the first snapshot → the room | D3 | — |
| V2Live | `/drop/live` | 4409: the generic error, Try again → the room | D3 | — |
| V2Live → V2Result | `/drop/live` → `/drop/result` | the close during an outage | D3 | — |

## Files
- `e2e/live-backend.smoke.ts`: the four steps (D2, D3) and their helpers. One change to F44's gate (the smoke is lane
  B's until F49 merges): its routed sockets keep the gateway's close code and pass the close on themselves (review L2).
- `docs/tasks/F49/drafts/`: deleted after the review (the steps are built; the spikes held an ungated context).
- `docs/tasks/F49/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | The smoke on drop-backend (`DEV_TLS=1`): "F49: Home's and Drops' live cards…", "F49: offline before the first snapshot…", "F49: 4409…" and the win step's outage. Each red with its rule broken (D4), then a full green run. |
| 2 | the final `pnpm verify`; the panel (live-clock, security, quality, spec) |

## Risks
- **Security:** the dev CA stays the smoke's own (F44's guard test). The cards' page is in the room's context.
- **Live:** every cut is the test's on a real socket, as F44's. Every reconnect is the client's own (its `online`
  retry, or Try again).
- **The run:**
  - The end's cut must land before the server's close: the step reads the deadline and cuts 15 s ahead. A late cut is
    said with its reason, in the log and as an annotation (D3), never claimed as proof.
  - drop-backend is shared: no run while lane A's runs, or while the PM holds.
- **The 5-connection limit:** the 4409 step opens five on purpose. Every other step's sockets are closed when it ends.

## Out of scope
App code (findings only); F43's scenarios the fake server already proves the same way on both; speed work; contract syncs.

## Sub-tasks
None.
