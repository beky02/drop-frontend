# F05 — report (F05a: the live client)

## Review brief

- **What:** `packages/live` gains the live client behind `useLiveDrop(dropId)` (F05a; F05b — real `ws` fake server and
  mini-app wiring — is next). No UI, no app wiring: nothing in `apps/` imports it yet.
  - Protocol and state: `src/drop-state.ts` (pure reducer: seq rules, every event, phase flips), `src/view.ts` (the
    returned `LiveDrop`, `remainingMs(now)` via core-ts), `src/time-sync.ts` (lowest-RTT of the last 5 pongs).
  - Socket: `src/client.ts` — ticket per attempt (`POST /live/ticket`), one socket, `sub`/`unsub`, one resubscribe per
    gap, `stale` at 3 s, replace at 6 s, backoff 0.5 → 8 s + jitter, ping every 2 s, `online`/visibility retries.
  - React: `src/react.tsx` (`LiveProvider`, `useLiveDrop` on `useSyncExternalStore`).
  - Test kit: `@drop/live/testing` (in-memory fake server, `liveStory` builders, 4 scripts), `@drop/live/validate` (ajv).
- **Risk:** `client.ts` timers and ordering (gap while resyncing, stale vs replaced, backoff reset, phase timer on the
  server clock); `you` cleared on every resubscribe (contract request 005); `ws:` allowed only on loopback.
- **User's decisions:** split F05 → F05a/F05b; ping every 2 s, not 5 s (005's stopgap); contracts stay 0.2.0 with
  0.4.0's "don't dedupe `registered` on seq" (Phase 0).
- **Not done here:** the `ws` server, mock tickets → it, `LiveProvider` in the app, `onSnapshot` refetch, dev-mode
  validation in the browser, Playwright (F05b); any screen (F06).

## Automated gate

`pnpm verify` on `0d7a5a5` (21 Nov 2026): **exit 0**, first attempt, no retries (no flaky test).

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests | PASS — Vitest 1,110 in packages/apps (`@drop/live` 85: 7 files) + 93 root | `pnpm check` (turbo) |
| golden CSVs | PASS — core-ts 140 (unchanged) | `pnpm check` |
| i18n key check | PASS (5 `TODO(am)` from earlier tasks, none new) | `scripts/check-i18n.mjs` |
| contract types | PASS — generated files match `contracts/` (0.2.0) | `sync-contracts.mjs --check-generated` |
| Prettier, static export (source + out) | PASS | `pnpm check`, `pnpm build` |
| size budget | PASS — **232.85–233.06 kB** per route, **236.17 kB** `/welcome`, of 300 kB: identical to F03b's figures (no app imports `@drop/live` yet; F05b will) | `pnpm size` |
| Playwright live build | PASS — 14 | `playwright test --project=live` |
| Playwright static (smoke, a11y/axe, mocks, session, welcome) | PASS — 84 | `--project=static` |
| Playwright dev (reused the running `pnpm dev`, answered 200) | PASS — 2 | `E2E_DEV=1 --project=dev` |
| Storybook stories (axe, 48 px, Amharic) | PASS — 202 | `E2E_STORIES=1 --project=stories` |

## Acceptance criteria (F05a)

| AC | Status | Evidence |
| --- | --- | --- |
| 1 gap → exactly one resubscribe, correct end state; duplicates dropped | PASS | `client.test.ts` › "a seq gap sends one sub and ends on the fresh snapshot plus the bids after it", "bids that arrive while resyncing are neither applied nor a second gap", "drops duplicates and an older bid without resubscribing"; `drop-state.test.ts` › "seq rules" (10 rows + 4) |
| 2 offset within ±50 ms at 200 ± 80 ms RTT | PASS | `client.test.ts` › "the offset estimate stays within ±50 ms at 200 ± 80 ms RTT" ×3 (−90 s, +2 h 13 min 7 s, +37 ms; 600 samples each); `time-sync.test.ts` (5) |
| 3 disconnect → stale ≤ 3 s; live after reconnect with a fresh snapshot; backoff; new ticket per attempt | PASS | `client.test.ts` › "a dropped socket goes stale within 3 s and live again on a fresh snapshot", "a silent socket goes stale at 3 s and is replaced at 6 s", "a blip that reconnects at once never shows stale", "reconnects after 0.5, 1, 2, 4, 8, 8 s, and starts again at 0.5 s once a snapshot came", "every attempt gets a new single-use ticket from POST /live/ticket" |
| 4 every scripted message passes the schema; a rejected one is dropped and logged | PASS | every test client runs `validate: createSchemaValidator()` (a fixture drift fails the test); `client.test.ts` › "a message the contract rejects is dropped and logged; the drop stays live" |
| 5 one socket, re-renders only on change, main entry free of ajv/schema/testing | PASS | `react.test.tsx` › "two components share one socket and one sub", "re-renders on a message, not on a clock tick or a pong"; `entry.test.ts` |

## Tests proven

Each was green, then the behaviour it guards was broken once, the test failed, and the code was restored.

| Test | What was broken |
| --- | --- |
| time-sync › keeps the lowest-RTT pong of the last 5 | picked the highest RTT |
| time-sync › takes serverTime − (t0 + rtt/2), rounded to whole ms | dropped the rounding |
| drop-state › seq rules › a bid after a missing one → gap | gap only from `last + 3` |
| drop-state › a bid already applied → duplicate; … leaves the state as it was | `seq < last` instead of `≤` |
| drop-state › a you older than the last you is ignored; one at the same seq applies | `≤` instead of `<` |
| client › AC 1 gap test; bids that arrive while resyncing… | drop events applied while resyncing |
| client › AC 1 gap test; bids that arrive while resyncing… | no resubscribe on a gap |
| client › AC 2 ×3; moves to the next phase at the server's nextPhaseAt | offset with the whole RTT instead of half |
| client › AC 3 dropped socket; silent socket | stale after 4 s |
| client › AC 3 silent socket | a quiet socket never replaced (60 s) — first stayed green because the test read `LIVE_TIMING`; rewritten with the plan's literal 6 s, then failed |
| client › AC 1, duplicates, two drops, phase, AC 3 dropped socket | no `sub` on a new socket |
| client › reconnects after 0.5, 1, 2, 4, 8, 8 s… | backoff never reset after a snapshot |
| client › every attempt gets a new single-use ticket | the first ticket cached and reused |
| client › moves to the next phase at the server's nextPhaseAt | the phase timer ignoring the server offset |
| react › back online, it reconnects at once… | the `online` listener not added |
| react › re-renders on a message, not on a clock tick or a pong | a new view on every frame |
| entry › the main entry imports neither the testing helpers nor ajv nor the schema | `createSchemaValidator` exported from `index.ts` |

## Screens

None: F05a has no UI (`touches_ui: false`).

## Self-review

- **Server is right:** `you` only from `you` events, cleared at every resubscribe; leader, deadline and count only from
  a snapshot or a `bid`; the phase moves at the server's announced boundary. Nothing optimistic.
- **Money:** no money maths; `you`'s santim integers pass through. No `/ 100`, `toFixed`, `parseFloat`.
- **Clock:** countdown and the phase timer through core-ts (`remainingMs`, `serverNowMs`, `nextPhaseAt`,
  `phaseIndex`) — **fixed in self-review:** the phase timer did `Date.now() + offset` by hand. The offset estimate
  itself is time sync, owned by `packages/live` (TDD §9). No component timer; `useLiveDrop` never ticks.
- **Idempotency:** none here — `POST /live/ticket` declares no `Idempotency-Key` and is not a user action; a fresh
  ticket per attempt (single use).
- **New values:** `serverOffsetMs`, `remainingMs`, `phase`, `connection` — only produced here, read nowhere yet.
- **Async tests:** each assertion follows `advanceTimersByTimeAsync` past the arrival of what it checks; time-bound
  assertions (2,999 / 3,000 ms) are measured from the recorded arrival of the last message.
- **Static export:** no Next APIs; `react.tsx` is `"use client"`; the server snapshot is the idle view (nothing opens
  during prerender).
- **Boundaries and privacy:** `live` imports `api`, `core-ts` (lint); `phoneMask` passed through as sent; the ticket URL
  is never logged (tested).
- **Copy:** none. **Screens:** none.
- **Docs:** plan's Files and AC → tests updated to the code (the AC 2 latency model, `socket.ts`, `you` cleared at the
  `sub`, the `offline` definition).
- **Fixed in self-review:** one publish per frame — a frame for another drop, or one ignored during a resync, now also
  republishes a drop it woke from `stale` (before: the next pong, ≤ 2 s later, did). No dedicated failing test: pongs
  every 2 s republish anyway, so the window can't be isolated with the fake; the 85 tests stay green.

## Review findings

_After the panel._

## Gaps

- No browser or real socket yet: the client runs only against the in-memory fake (F05b covers a real `ws` server and
  Playwright).
- The ±50 ms of AC 2 holds for jitter spread over both directions (each way 100 ± 40 ms). All 160 ms of jitter on one
  leg can put a single pong 80 ms off; the lowest-RTT-of-5 rule makes that rare, not impossible (selection proven in
  `time-sync.test.ts`).
- A device clock changed mid-session keeps the old samples until five new pongs replace them (≤ 10 s).

## What changed

_At finish._

## Deviations from the design

_At finish._

## Contract requests

_At finish._

## Follow-ups

_At finish._
