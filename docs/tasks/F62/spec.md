---
id: F62
title: "Live diagnostics on staging (opt-in, in memory): why each socket was replaced, slow pongs, tickets — for drop-backend's B30a"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F66 (the PM, 3 Dec 2026)
depends_on: [F66b] # the lane's order only (both touch packages/live/src/client.ts)
frames: []
touches_money: false
touches_live: true # the live client's replace paths get a cause; nothing about when they fire changes
touches_ui: false # no screen; a console accessor only
touches_api: false
touches_security: true # nothing secret in the log: no ticket, token, phone number or handle
owns:
  - packages/live/src/client.ts # a cause on each replaceSocket / close; the log hooks
  - packages/live/src/diagnostics.ts # new: the ring buffer and its switch
  - packages/live/src/*.test.ts
  - apps/miniapp/src/lib/live.tsx # turning it on from the URL or storage
  - docs/tasks/F62/**
---
# F62 — Live diagnostics on staging

**Read first:** drop-backend's B30 (merged de36489: a socket whose snapshot or `you` read hangs is closed with 1013
within 10 s; Render restarts a gateway that can't serve for ~90 s at `/livez`) and their B30a ask (below);
`packages/live/src/client.ts` (`replaceSocket`: every replacement closes with `4000 "replaced"`, whatever fired it;
`LIVE_TIMING`: `openTimeoutMs`, `snapshotWaitMs`, `replaceAfterMs`, `pongsMissedDead`, `hiddenCloseAfterMs`); BACKLOG §2
(the 2 Dec stuck gateway, the drops seen on 3 Dec).

## Goal
drop-backend's PM, 3 Dec 2026 (B30a, measuring the drops): "please log on staging, per replaced socket: the time, the
`LIVE_TIMING` rule that fired, and the close code and reason. Also log pong round trips over 1 s and the tickets taken.
… No ticket, token or phone number in it. One live drop after the deploy is enough."

The client can't say today which rule replaced a socket: every replacement closes with `4000 "replaced"`. There's no
telemetry endpoint, and none is wanted (the owner: don't add backend load). So the log stays on the phone, in memory,
and is read by hand.

## Scope
1. **A cause on every replacement and close** inside the live client: `open-timeout`, `snapshot-wait`,
   `silent` (`replaceAfterMs`), `pongs-missed`, `hidden`, `network` (`online`/`offline`), `server-close` (with the
   server's code and reason), `done`. Nothing about when they fire changes. The live-clock reviewer checks that.
2. **The log**, off by default: a ring buffer of the last 500 entries, in memory only, never sent anywhere. Entries:
   - each socket open and close: time, cause, close code and reason, how long it lived;
   - each ticket request: time, outcome (status only, never the ticket);
   - each pong whose round trip is over 1 s: time, round trip;
   - visibility changes, which explain `hidden` closes.
   Drop codes may appear; never a ticket, token, phone number, handle or balance.
3. **On only when asked:** `?livelog=1` on any page, remembered for the visit (`sessionStorage`), or the dev tools as
   today. Read it with `window.__dropSocketLog()` (an array) and `window.__dropSocketLog.text()` (copyable lines; renamed from `__dropLiveLog`, which the release build's `__dropLive` mock marker refuses: plan D7). It works
   in the release build on staging.
4. **Size:** under 1 kB gzipped added to the first load (size-limit stays green). The off path costs one boolean check.

Out:
- Any network telemetry, analytics or error reporting.
- Changing a timing rule. B30a's numbers decide that later, in its own task.

## Acceptance criteria
1. Unit tests, each seen failing first: each replace path records its cause; a server close records its code and
   reason; a pong over 1 s is logged and one under it isn't; the log is empty and off without `?livelog=1`; no entry
   holds a ticket, token, phone number or handle (a test scans every field).
2. The existing live tests stay green: nothing about when a socket is replaced changes.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: live-clock, security, quality, spec, perf (the size).

## Notes
- Size S (~1 h).
- **Using it (the PM, with the owner):** after drop-backend's staging deploy (B30) and our Vercel deploy with F62, open
  staging with `?livelog=1`, sit through one live drop, and copy `window.__dropSocketLog.text()` to drop-backend's PM.
- **The 2 Dec stuck spell, what we saw** (for B30a; sent to drop-backend's PM):
  - In the browser, every socket failed to open ("WebSocket connection … failed") while `POST /live/ticket` answered 200.
  - No page load synced its clock. The client pings as soon as a socket opens, and the countdown stayed "– –", so no
    pong ever arrived.
  - A raw client (Node) got `101` and then nothing: no close frame even for a malformed ticket, and a `1006` after
    about 20 s.
