# F71 report: sync 0.13.38; a lifecycle event's own fields win over a re-read

## Review brief
- **The sync** (54969ee8): `pnpm contract:sync` 0.13.37 → 0.13.38 (B31a, request 025): descriptions only; the generated
  files change in comments and doc text. Request 025 → `synced`.
- **The event's own fields win** (plan D1–D3): F66b only marked the drop stale, and Detail drew the REST copy, so in
  B31a's ≤ 5 s degraded case it showed the old start or status. Now:
  - `packages/live/src/client.ts`: `onDropChanged(dropId, facts)` replaces F66b's `onLifecycle(dropId, type)`: a start
    or resume → LIVE, a pause → PAUSED, a close → AWARDED or NO_WINNER, a cancel → CANCELLED, a postpone → its
    `startAt`/`postponedFromStartAt`; a resync's snapshot or lobby with a new status (F66b L5; a new start only marks the
    drop stale, since a snapshot has no `postponedFromStartAt`).
  - `apps/miniapp/src/lib/live.tsx`: `markDropChanged(queryClient)(dropId, facts)` writes the facts into the cached
    `GET /drops/{id}` (keeping the read's age) and, for `EVENT_WINS_MS` (6 s), a drop read that still says otherwise gets
    them back and is marked stale again (F66b L3: a read already on its way when the event came).
- **Tests:** Detail's postpone and cancel ACs; F64's two start tests and You're in's start test now pin the event's
  status (their re-reads aren't needed any more).
- **Risk:** live (the guard's window, no loop, a newer event's facts replace an older one's), bundle (`/drop/live`).
- **Not done:** `started` outside the room still changes nothing in the live view (only the cache takes LIVE).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `drop-detail.test.tsx` "a postpone moves Detail's start at once, and the re-reads … don't move it back" | main (the REST copy drawn) / the guard off | red / red |
| `drop-detail.test.tsx` "a cancel's status survives the re-reads that still say SCHEDULED" | main / the guard off | red / red |
| `drop-detail.test.tsx` "the start's re-reads are the shared copy …: the stage stays live" | the guard off | red |
| `client.test.ts` the three `onDropChanged` tests (facts per event; pause/resume/repeat while awaiting; L5's resync) | main's `onLifecycle` (types only, no resync) | red, 3 |
| `live.test.tsx` the facts in the cache; a read within 6 s gets them back (past 6 s it stands); a read in flight (L3) | main's `markDropChanged` (stale mark only) / the guard off | red, 4 / red, 2 |

## Self-review
- Server is right: the facts are the server's own (the WS schema: an event's fields win); nothing guessed; a read past
  6 s stands.
- Money: not touched.
- Clock: no countdown change; `EVENT_WINS_MS` is a cache window, not a clock.
- Idempotency: not touched.
- New values: `DropFacts` only from `lifecycleFacts`/`heldFacts`; written only into `queryKeys.drop(id)` (not the user's
  `/me`); `updatedAt` kept, so a patched read doesn't count as freshly read.
- Async tests: the Detail tests count the re-reads before asserting the screen.
- Static export, boundaries, copy: unchanged; no copy added.

## Automated gate
| check | result | command |
|---|---|---|
| lean gate | PASS: check, build, size, mock build; e2e detail, wait-room, api-calls, connection-screens, back, live-demo green. Two mixed runs at load 6–8 each lost a different cluster (live-demo's panel tests once; connection-screens' outage scenarios and api-calls (j) once), each green alone right after (live-demo 16/16 on 3 workers, connection-screens 20/20, api-calls 16/16): load, not the code | `pnpm check`, `pnpm build`, `pnpm size`, `pnpm build:mock`, `npx playwright test --project=static …` |
| size-limit | PASS: `/drop/live` 289.37 kB (F66b: 288.92 kB, +0.45 kB; 0.63 kB left of 290) | `pnpm size` |
| the call budget | "e-hidden-home" 0, every other row as before | `e2e/api-calls.spec.ts` |

## Review findings
All four reviewers PASS (contract-keeper leading, live-clock, quality, spec); no BLOCKER or MAJOR. One lean fix pass (the
PM, 4 Dec: "keep fix rounds lean").
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 / Q1 | live-clock, quality | MINOR | a lobby becoming the room (a join while live) told a false start change | fixed: starts compared only when both have one, as instants; red first |
| L2 | live-clock | MINOR | a start-only resync re-stamped older kept facts, so the server's newer start was reverted | fixed: a start-only change ends the kept start and isn't stamped again; red first |
| L4 / Q2 | live-clock, quality | MINOR | an unreadable time could loop the guard | fixed: an equal value never contradicts; red first |
| C2 | contract | MINOR | a kept AWARDED would overwrite a later FULFILLED/FORFEITED | fixed: AWARDED met by them; red first |
| Q3 / L5 | quality, live-clock | MINOR | two events in the window untested | test added (pins the merge) |
| Q5 / S1 | quality, spec | MINOR | F64's start test titles, a count and a comment | fixed |
| Q6 | quality | MINOR | duplicate snapshot/lobby blocks, an unused default, a type name | fixed (folded; a few bytes off `/drop/live`) |
| C4 | contract | MINOR | the rule's citation | fixed: drop-backend's 0.13.38 line and the schema's "apply every one" |
| C3 / S3 | contract, spec | MINOR | `deadlineAt`/`winnerHandle` not taken; the owns comment | documented (plan D3); owns comment amended |
| C1 / S2 / L3 | contract, spec, live-clock | MINOR | the 6 s window's ends: a very late answer from a pre-change copy stands | documented (plan D2's limits); follow-up: anchor on when the read was sent |
| L6 | live-clock | MINOR | a re-sub's snapshot built before a pause, delivered after it, would tell LIVE (predates F71) | follow-up: ask drop-backend whether a re-sub's snapshot is ordered with broadcasts |
| S1 | spec | MINOR | no test left for Detail's late look past the shared age | follow-up (the code is unchanged) |
| S4 | spec | MINOR | the postpone test asserts "Moved to", not the new date's text | follow-up (the exact start is pinned in `live.test.tsx`) |

## Follow-ups
- Anchor the event's window on when a read was sent (C1, S2, L3).
- Ask drop-backend whether a re-sub's snapshot is ordered with the drop's broadcasts (L6).
- A Detail test for its late look past the shared age (S1); the postpone test's new date on screen (S4).

## Final verify (main with F72 merged) — stopped, not merged
| check | result | command |
|---|---|---|
| final `pnpm verify` | **FAIL**: 1,023 passed, 10 failed, 5 flaky — every failure in `e2e/live-demo.spec.ts` (the demo panel's room states and events, the V2 demo states, the panel screens, the demo journey), each a 15 s wait (`:554`'s `expect.poll … toBeGreaterThan`); unit, check, build green; `/drop/live` 289.52 kB (limit 290) | `caffeinate -i pnpm verify` under final-verify.lock, on AC |

The same spec lost a cluster in the first lean-gate run and passed alone after (16/16), so the likely cause is F71's
facts written into the drop's read meeting the demo panel's room-state switching (its re-subs answer with other
statuses), not only load. Stopped here as the PM asked (the owner, 4 Dec: stop after F71; "if the gate goes red …
stop and tell me instead of digging"): not merged, no smoke run. Next step for whoever resumes: run
`e2e/live-demo.spec.ts` on main (F72) alone to confirm F71 is the cause, then look at `lib/live.tsx`'s guard against the
panel's state switches.

## Resumed (4 Dec, the owner): live-demo.spec checked alone
| run | result | command |
|---|---|---|
| main 3a2e912f (F72 in, no F71), mock build | PASS 16/16 (3.6 min) | `pnpm build:mock`; `npx playwright test --project=static e2e/live-demo.spec.ts --workers=3` |
| F71 f11b8043, mock build | PASS 16/16 (3.6 min) | the same, `--retries=0 --trace=retain-on-failure` |
| F71 f11b8043, 6 workers (the verify's count) | PASS 16/16 (2.8 min) | the same, `--workers=6` |

Neither branch fails alone, at 3 or at 6 workers. In the red final verify every failure was the first room choice's
wait for a new `sub` (`e2e/live-room.ts:556`, the page never subscribed again within 15 s), in one burst while all six
workers were in this spec (tests 411–436); the retries that ran after the burst passed (437–441). That first choice is
a resync to a LIVE snapshot from a LIVE one: no status change, so F71's `onDropChanged` tells nothing and
`markDropChanged` never runs there. No fix made: nothing red to prove a fix against. The final verify runs again with
its traces kept (copied out of `test-results/` on a failure).

## Final verify (main 3a2e912f merged, 8382fde1) — green
| check | result | command |
|---|---|---|
| final `pnpm verify` | **PASS**: unit and check green; e2e 106 passed, 1,038 passed (8.3 min), 2 passed; no failed, no flaky (live-demo.spec included) | `caffeinate -i pnpm verify` under final-verify.lock, on battery 61% → 53%, lid open |
| size-limit | PASS: `/drop/live` 289.52 kB (limit 290; 0.48 kB left), `/drop` 288.71 kB, `/` 287.5 kB | `pnpm size` (in verify) |

So the 4 Dec red was most likely the full run's load, not F71 (not proven: no trace of the burst was kept): the same code is green alone (3 and 6 workers) and in a full run.
Nothing changed for it, so there's no new commit for F12i from this step.

## Smoke (local drop-backend) — green
`pnpm smoke` 43 passed (6.6 min) under smoke.lock, after `make seed-drop` and `make seed-drop MINUTES=36`, two dev admin
tokens, `DROP_PORT_BASE=4173`, battery 53% with `caffeinate -i`, lid open.
