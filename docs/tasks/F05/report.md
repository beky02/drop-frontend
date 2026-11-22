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

**Final run after the review fixes:** `pnpm verify` on `b92abb1` (21 Nov 2026): **exit 0**, first attempt, no
flaky test — Vitest 1,133 in packages/apps (`@drop/live` **108**, 7 files) + 93 root; core-ts golden 140; Playwright
live 14, static 84, dev 2, stories 202; size **232.85–233.06 kB** per route, **236.17 kB** `/welcome` (unchanged).

First run, before the review (the table below): `pnpm verify` on `0d7a5a5`: **exit 0**, first attempt, no retries.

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
| 1 gap → exactly one resubscribe, correct end state; duplicates dropped | PASS | `client.test.ts` › "a seq gap sends one sub and ends on the fresh snapshot plus the bids after it", "bids that arrive while resyncing are neither applied nor a second gap", "drops duplicates and an older bid without resubscribing"; `drop-state.test.ts` › "seq rules" (10 rows + 3) |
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

Review-round tests (each also failed against the code before its fix — see Review findings):

| Test | What was broken |
| --- | --- |
| client › L1: while a gap resyncs… | the fold while resyncing removed |
| client › L4: someone else's newer bid… | `settled()` removed |
| client › Q1/L2: leaving and coming back… | the in-flight flag back to "any attempt" (not per generation) |
| client › Q2/L3: a ticket request that never answers… | no ticket timeout |
| client › Q2/L3: a handshake that never opens… | no open timeout |
| client › S1: a reconnect clears the user's you… | no `clearYou` on resubscribe (the AC 1 test fails too) |
| client › Q6: a sub unanswered for 5 s… | the snapshot wait removed |
| client › Q6: a ticket refused with 503… | every ticket failure treated as a network one |
| client › L7: one slow, lopsided pong… | the newest pong used instead of the lowest RTT |
| client › L8: a socket that dies right after its snapshot… | backoff reset at every snapshot |
| client › Q3: a late unsubscribe after close()… | both the release guard and the idempotent unsubscribe removed (either alone keeps it green) |
| client › P6: a phase boundary weeks away… | the 60 s cap removed |
| client › SEC3: an onSnapshot that throws… | the raw error logged |
| drop-state › Q4/C1, C2, L6 | the unknown-type check / the handle check / "never back" removed |
| view › toView with the previous view (P4) | `remainingMs` not reused |
| react › Q7, P1, L9, hydration (Q5) | the `offline` listener / the hidden check / the ping on return / the prerendered server snapshot removed |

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

Panel (21 Nov 2026): spec-verifier PASS, security PASS, perf-budget PASS, contract-keeper PASS, quality-reviewer FAIL
(2 MAJOR), live-clock-reviewer FAIL (1 BLOCKER, 3 MAJOR). One round of fixes: `8d653ed` (code), `66d255d` (the minors'
tests and two more fixes). "Before" = the new test against the code before the fix, "after" = with it.

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| L1 | live-clock | BLOCKER | During a gap resync the client dropped every bid, so a slow resync showed the pre-gap deadline (0:00, button grey) and leader, labelled `live` | Fixed in `8d653ed`: `foldAhead` — each newer bid's deadline, leader, count and phase apply at once (TDD §6.2), its row and `seq` wait for the snapshot. Test `client › L1: while a gap resyncs…` — before: `expected +0 to be 57600`; after: pass. **CONFIRMED** by live-clock-reviewer on `b92abb1` (its R3 probe now reads 59.85 → 56.85 s across the resync instead of 0, one resubscribe) |
| L4 | live-clock | MAJOR | `you.isLeader` stayed `true` next to a newer bid by someone else | Fixed in `8d653ed`: `settled()` — a leader can't bid (`ALREADY_LEADING`), so a bid newer than the `you` makes `isLeader` false; never derived true. Tests `client › L4…` (before: 1 contradictory view; after: none) and `drop-state › L4…` |
| Q1 / L2 | quality, live-clock | MAJOR | Leaving every drop and following one again while a ticket request was in flight never connected | Fixed in `8d653ed`: the in-flight attempt is per generation (`attemptGen`), so a teardown frees the next one. Test `client › Q1/L2…` — before: 0 connections; after: live. Proven again by restoring the old flag alone |
| Q2 / L3 | quality, live-clock | MAJOR | No timeout for a ticket request that never answers, nor a socket stuck in CONNECTING | Fixed in `8d653ed`: ticket aborted after 10 s, socket abandoned after 6 s, both as network failures (plan, "Added in review round 1"). Tests `client › Q2/L3…` ×2 (new fake `hang(ms)`, a never-answering ticket fetch) — before: `connecting` / `connecting` instead of `offline` / `closed`; after: pass |
| Q3 | quality | MINOR | `release` deleted a channel by id; an unsubscribe after `close()` could take down a new channel | Fixed in `8d653ed` (identity guard + idempotent unsubscribe). Test `client › Q3…` (`66d255d`): fails only with both defences removed — each covers the other |
| Q4 / C1 | quality, contract | MINOR | An unknown message type returned `undefined` (TypeError in `onmessage`) or counted as a gap | Fixed in `8d653ed`: ignored. Test `drop-state › Q4/C1…`. Contract request follow-up below |
| Q5 | quality | MINOR | `getServerSnapshot` was the live getter, not the prerendered view | Fixed in `66d255d`. Test `react › hydration (Q5)` (live getter → fails) |
| Q6 | quality | MINOR | Untested: lost `sub`, non-NETWORK ticket failure, hang | Tests in `66d255d`: `client › Q6…` ×2, plus the Q2 hang tests |
| Q7 | quality | MINOR | The `offline` listener wasn't proven | Test rewritten in `66d255d` (`react › Q7…`; listener removed → fails) |
| C2 | contract (privacy) | MINOR | The leader got the bidder's mask even if the bid named another leader | Fixed in `8d653ed`: the mask only when `bid.handle === leaderHandle`, else "number hidden". Test `drop-state › C2…`. Contract request follow-up below |
| C3 | contract | MINOR | `Retry-After` ignored; 401/403 on the ticket retried forever | Follow-up: F05b spec Notes (needs `toProblem` to expose `Retry-After` and an owner for 401/403) |
| C4 | contract | MINOR | 0.4.0: the outbid `you` is best effort | Handled by the L4 fix; F06 spec note: also compare `leaderHandle` with the user's handle |
| C5 | contract | MINOR | Client frames weren't validated | Fixed in `66d255d`: `createSchemaValidator("ClientMessage")`, the fake's `validateClient`, on in every client test |
| C6 | contract | MINOR | "Contract requests" left for later | Done in this report |
| C7 | contract | MINOR | The SCHEDULED fixture kept `startedAt` / `nextPhaseAt` | Fixed in `66d255d` |
| S1 | spec | MINOR | `you` cleared across a reconnect untested | Test `client › S1…` (`66d255d`; no `clearYou` → fails) |
| S2 | spec | MINOR | "Every scripted message passes the schema" proven only indirectly | Test `client › S2…` (`66d255d`) |
| S3 | spec | MINOR | Plan Risks said "cleared on each snapshot"; report count | Fixed in the plan and this report |
| SEC1 | security | MINOR | Loopback `ws:` accepted in production | Fixed in `8d653ed`: `allowLoopbackWs`, off by default. Test `client › … (SEC1)` |
| SEC2 | security | MINOR | The socket keeps the old identity after sign-out | README (`close()` on sign-in / sign-out / failed refresh) + F05b spec |
| SEC3 | security | MINOR | `onSnapshot` errors logged raw | Fixed in `8d653ed` (name only). Test `client › SEC3…` |
| SEC4 | security | MINOR | Only the source graph keeps ajv out; no built-output check | Follow-up: F05b spec |
| P1 | perf | MINOR | Retries and pings while hidden | (a) Fixed in `8d653ed`: no attempts while hidden or offline; test `react › P1…`. (b) Closing an open socket while hidden: follow-up, F05b spec |
| P2 | perf | MINOR | Listeners told on every frame | Follow-up: F05b (rAF batching) / F06 (keep `useLiveDrop` out of the room root) |
| P3 | perf | MINOR | Timer re-arming per frame | Follow-up: F05b spec |
| P4 | perf | MINOR | New `phase` / `remainingMs` on every view | Fixed in `66d255d`. Test `view › toView with the previous view (P4)` |
| P5 | perf | MINOR | Two snapshot copies and three arrays per bid | Fixed in `8d653ed` (one spread, `slice(0, 19)`); the event tests cover it |
| P6 | perf | MINOR | A far `nextPhaseAt` overflows setTimeout into a busy loop | Fixed in `8d653ed` (re-check at most every 60 s). Test `client › P6…` |
| P7 | perf | MINOR | The idle-view cache never shrinks | Fixed in `8d653ed` (dropped when a channel opens); no behaviour to test |
| L5 | live-clock | MINOR | `phase.soon` / `paused` / `closed` during a resync are left to the snapshot, which can't carry their extras | Follow-up: needs reconciling pending events with the snapshot; F06 spec note (degrades to no banner / no frozen digits / end from `GET …/result`) |
| L6 | live-clock | MINOR | A bid sent before a phase boundary moved the phase back | Fixed in `8d653ed` (phases never go back). Test `drop-state › L6…` |
| L7 | live-clock | MINOR | AC 2's test couldn't catch a wrong sample choice | Test `client › L7…` (`66d255d`; "newest pong wins" → fails) |
| L8 | live-clock | MINOR | Backoff reset on any snapshot, even from a socket that dies at once | Fixed in `8d653ed` (reset after 3 s healthy). Test `client › L8…` |
| L9 | live-clock | MINOR | A visible page waited for throttled timers | Fixed in `8d653ed` (ping at once). Test `react › L9…` |
| L10 | live-clock | MINOR | A device clock change keeps old samples ≤ 10 s | Follow-up (Gaps) |

Notes (no decision needed):
- perf: `@drop/live`'s main entry ≈ 4–4.5 kB gz for the mini-app once F05b mounts it (≈ 237–238 kB per route, ≈ 60 kB of
  headroom); `@drop/live/validate` is 45.7 kB gz, `@drop/live/testing` 2.5 kB gz.
- perf: with real RTT jitter `serverOffsetMs` moves every few pongs and re-renders consumers (~0.2/s; cheap).
- live-clock: L1, L4 and L5 shrink once 005's `fromSeq` (merged bids) and "`you` after every snapshot" land.
- spec: the parent F05 stays `verifying` while F05a verifies (the F03 precedent).
- quality: a socket whose `onclose` fired reads `live` until 3 s after its last frame — deliberate ("a blip never
  shows stale"), and the honest stale rule of AC 3.

## Gaps

- No browser or real socket yet: the client runs only against the in-memory fake (F05b covers a real `ws` server and
  Playwright).
- The ±50 ms of AC 2 holds for jitter spread over both directions (each way 100 ± 40 ms). All 160 ms of jitter on one
  leg can put a single pong 80 ms off; the lowest-RTT-of-5 rule makes that rare, not impossible (selection proven in
  `time-sync.test.ts`).
- A device clock changed mid-session keeps the old samples until five new pongs replace them (≤ 10 s).

## What changed

- `packages/live` has the live client: `createLiveClient` + `LiveProvider` + `useLiveDrop(dropId)` — a single-use ticket per
  attempt, one socket for every drop, `sub`/`unsub`, events in `seq` order with one resubscribe per gap (newer bids'
  clock and leader still shown meanwhile), `stale` at 3 s, replace at 6 s, ticket and open timeouts, backoff 0.5 → 8 s
  with jitter, ping every 2 s, time sync from the lowest-RTT pong, phase flips on the server's clock.
- `useLiveDrop` re-renders only when something changes (never on a tick), hydrates to the prerendered view, and
  `remainingMs(now)` / `phase` keep their identity while unchanged.
- `@drop/live/testing`: an in-memory fake server (latency, refuse, hang, silence, drop; validates client frames),
  `liveStory` builders and four scripts F05b replays over `ws`; `@drop/live/validate`: ajv against the contract.
- F05 split into F05a (done here) and F05b; F05b's and F06's specs carry the review's follow-ups.

## Deviations from the design

None in UI (no UI). From the spec: ping every 2 s, not 5 s (plan gate C1, contract request 005's stopgap). From TDD
§6: `?ticket=` (the contract), and `you` as its own event (the contract) cleared at every resubscribe (005).

## Contract requests

- [005 — live protocol gaps](../../contract-requests/005-live-protocol-gaps.md) (open; this task follows its "Until it
  lands": `you` cleared per resubscribe + `onSnapshot`, no digits for a PAUSED snapshot, merged bids = gaps, ping
  every 2 s). Still missing in drop-backend 0.4.0: heartbeat, `pausedAt`, `fromSeq`.
- [006 — tidy](../../contract-requests/006-tidy-problem-and-ws-base.md) (open; `strictRequired: false` in
  `validate.ts` until `base.type` is declared).
- **Proposed additions to 005 (not written yet — your call):** (a) `bid`: add `leaderPhoneMask`, or state that
  `bid.handle === leaderHandle` (review C2; until then the mask shows only when the handles agree); (b) the WS root
  description: "clients ignore unknown message types; new types are additive" (review C1 — makes 005's own heartbeat
  safe to ship before clients sync); (c) say whether `POST /live/ticket`'s `url` already carries `?ticket=` (works
  either way today).

## Follow-ups

- **F05b** (next on this split): the `ws` fake server, mini-app wiring, and the review items now in its spec — loopback
  `ws:` only in mock/dev, `close()` on session changes (superseded by F05b D3 and F05c: `close()` is final, rebuild
  the client), validator behind a dynamic import + built-output check,
  `Retry-After` and 401/403 on the ticket, closing a hidden socket, render batching, timer churn, throttled refetch.
- **F06**: notes added to its spec (leading vs `leaderHandle`, `you` null during resyncs, events left to the resync
  snapshot, keep `useLiveDrop` out of the room root).
- **Contracts:** sync 0.2.0 → 0.4.0 as its own PR (Phase 0).
- **packages/live:** reconcile `phase.soon` / `paused` / `closed` that arrive during a resync with its snapshot (L5);
  flush time-sync samples on a device clock jump (L10).
