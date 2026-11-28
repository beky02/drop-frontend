# F37 report: the clock without a hard stop, synced to contract 0.13.14

## Review brief
- **Syncs**, each alone: `35e0bd7` `contracts: sync 0.13.13`, then `58dfedb` `contracts: sync 0.13.14`
  (drop-backend moved mid-task, plan D10). Owner pre-approved ("whatever drop-backend's main has").
- **core-ts** (`265fb7c`, after review): `newDeadline` = `max(current, now + reset)`, uncapped, and refuses
  `now ≥ current` as `clock.py` does. `hardStop()` is gone; `Phase.kind?` is added. Every golden row runs (clock 15,
  phase 11), with a strict header and properties past the old 3 h stop and in Last call.
- **Fallout** (`f275fd1`, `3324f8b`): mocks honest to 0.13.10–0.13.14 (ledger fields and patterns, `maxBids`,
  `joinOpen`, winners 503, the join's EXCLUDED before ON_BREAK, the share page left out, the share url `/d/<code>`);
  `maxBids` in the live samples and **lane A's** sim (one line each); marks tests on marks that still exist.
- **Smoke** against drop-backend: 8/8, including the new bid step (join while LIVE, bid 1, same-key replay).
- **Not done:** a resume reader (D4); screens keyed on `kind`/`maxBids`/`registered` (lane A); `group`/`q` (F34);
  winners search (F31).

## Self-review
- **Server is right / money:** no app amount, button or flow changes. The mocks' `maxBids` is the ladder's length,
  and no screen reads it here.
- **Clock:** `newDeadline` stays pure (no `Date.now()`). Nothing in the app called it with `maxDurationS` (F23), so
  the runtime is unchanged; only the practice engine (F35) will call it.
- **Idempotency:** unchanged. The smoke replays the app's own key and body.
- **New values:** `maxBids` is set from `ladderSantim.length` everywhere it is built (samples, sim, mock). The
  ledger's `reference` matches the contract's pattern (ajv in `mocks/contract.test.ts`).
- **Static export / boundaries / privacy / copy:** no app code beyond one sim line per message; no copy.
- **Docs:** plan D7's file list matches the diff. `smoke-output.txt` holds the run.

## Automated gate (lean, before review; at `ab9314b`, before the 0.13.14 sync: see the final verify below)
| check | result | command |
| --- | --- | --- |
| check | PASS (core-ts 178, api 1,552, live 237, ui 785, miniapp 1,345, root 181; i18n, generated files, format, static-export) | `pnpm check` |
| contract drift | PASS: `pnpm contract:sync --check` is clean | `CONTRACTS_SRC=../drop-backend/contracts pnpm contract:sync --check` |
| build (live) | PASS | `pnpm build` (in `pnpm smoke`) |
| size-limit | PASS 36/36, the largest route 280.34 kB | `pnpm size` |
| area e2e (mock build) | PASS 200/200: live-room, wait-room, live-demo, detail, home, drops, live-socket | `playwright test --project=static …` |
| smoke (drop-backend on :8000, `make seed-drop MINUTES=10` by the PM: LIVE DR-6RQQ4) | **8 passed** (`docs/tasks/F37/smoke-output.txt`): the bid step joined the live drop (free entry), bid 1 for 200 santim, the replay was the stored 201, balance 98,800 santim | `DROP_PORT_BASE=4173 pnpm smoke` (port 4181, the origin drop-backend's `make dev` allows) |

## Tests proven
- core-ts (`clock.test.ts`), each break on `newDeadline` then restored:
  - the old 3 h cap put back: fails `no_hard_stop`, `no_hard_stop_after_pause`, "never clamps…", "a bid never
    shortens…" (shown on capped clocks), "a bid always gives at least the reset… (no cap)" and "in Last call…";
  - `now + reset` (shortening): fails `heating_boundary`, `never_shorten`, `last_call_boundary`, the branch coverage,
    "a bid never shortens…" and "in Last call…";
  - Last call capped at 30 s instead of 10: fails `last_call_boundary`, `last_call_reset`, `last_call_late`, both
    `no_hard_stop` rows, "never clamps…" and "in Last call…".
- core-ts's new tests already passed on the code before the change. That is expected: F23 left `newDeadline` uncapped
  without `maxDurationS`, and no caller passed one. The breaks above are what prove them.
- "the parameter comment is read strictly…": a 0.13.10 header (`max_duration_s=10800`), a hard stop before or after
  the text, and a missing `phases=` each throw.
- `join.test.ts` "each code wins over the next…": EXCLUDED before ON_BREAK was written first. It failed on the old
  mock ("EXCLUDED: expected ON_BREAK"), then passed with the mock's checks swapped.

## Review findings
Panel on `81354cf`/`76b400b`: spec-verifier PASS, quality-reviewer PASS, contract-keeper PASS (0.13.14's share page,
`Config.links.shareHost` and request 013 covered, at the PM's request), live-clock-reviewer PASS, money-reviewer PASS.
No BLOCKER or MAJOR: nothing is re-reviewed. The MINOR fixes are each proven red then green (Tests proven, below).

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| L1 | live-clock | MINOR | `newDeadline` didn't refuse `now ≥ current` (drop-backend raises) | fixed: a RangeError naming TOO_LATE, test first |
| L2 | live-clock | MINOR | the coverage check didn't require Last call setting 0:10 | fixed: `lastCallReset` ≥ 50 |
| L3 | live-clock (+ spec AC 5 note) | MINOR | the live samples and the sim still play four phases | follow-up: five-phase samples and a Last call room test (lane A / F35); AC 5's "the sim's five phases" corrected here: the Galaxy fixture has five, the sim four |
| L4 | live-clock | MINOR | `nextPhaseAt` before the start differs from `clock.py` (no golden row) | note: predates F37, no golden; not described as bit for bit |
| C1 | contract (+ spec S5) | MINOR | `registrationClosesAt` is only the start time; V1 Detail says "Joining closes at …" | follow-up: V1's unrouted `detail-screen.tsx` only, goes with V1 (F36); plan Out of scope |
| C2 | contract (+ quality Q8) | MINOR | a typo, the declared 409 list's order, `join.test.ts`'s "0.13.5" | fixed |
| M1 | money (+ quality Q4) | MINOR | the smoke's bid body wasn't the app's (`useFreeToken: false`) | fixed: `{ expectedBidNumber: mine.nextBidNumber, useFreeToken: false }` |
| M2 | money | MINOR | after the replay, the drop's counts weren't checked | fixed: `bidsUsed` 1, spent, next fee |
| M3 | money (+ quality Q3) | MINOR | a mock top-up's `TB-` tail comes from the row id, not the order id | follow-up: with top-ups (F34 / F04g); no screen reads it yet |
| M4 | money | MINOR | no exact-value test for rows with no drop | fixed: `wallet/ledger.test.ts` |
| M5 | money (+ quality Q2) | MINOR | `maxBids ?? 10` for an unknown drop | rejected: reachable only from the scenario extras (which read `nextFeeSantim`); never served, the handler answers 404 first. Q2's other half fixed: a 6-rung ladder test |
| M6 | money | MINOR | the F26a step's `ETB ${fee / 100}` | fixed: core-ts `formatEtb` |
| Q1 | quality | MINOR | the live client test "maxBids from you, else the ladder" now gets 10 from the snapshot | follow-up: drop the ladder fallback (dead since 0.13.13) or vary the snapshot's `maxBids` (lane A, `packages/live`) |
| Q4 | quality | MINOR | the bid step had no time-left check and joined a free drop | fixed: 15 s guard, a paid live drop first, a log line when free |
| Q5 | quality | MINOR | the older-server casts were untyped | fixed: `Omit<Drop, "joinOpen">`; the fallbacks themselves: follow-up to remove (dead since 0.13.13) |
| Q6 | quality | MINOR | `PhaseKind` duplicates ui's | follow-up: ui re-exports core-ts's |
| Q7 | quality | MINOR | `GET /winners` read without a status check | fixed |
| S1–S5 | spec | MINOR | the brief (smoke count, length), gate commits, titles at 0.13.14, files in D7, Out of scope items | fixed in plan.md and report.md |

## Tests proven (fixes)
- L1 "refuses a bid at or after the deadline…": written first, failed; passes with the precondition; fails again
  with the precondition removed.
- Q2 "is the drop's own ladder length, before and after joining": with `maxBids: 10` hard-coded, it fails.
- M4 `wallet/ledger.test.ts`: with the tail in lower case, two fail; with a `dropCode` on a no-drop row, three fail.

## Gaps
- The smoke's live join met a free live drop on its only run: the entry charge on a live join was checked at 0. The
  bid step now prefers a paid live drop when one is open.
- `resume_cases.csv` is synced with no reader (D4), and nothing fails if it changes.
- The live samples and the sim still play four phases (L3): no room test runs Last call.

## Follow-ups
- Five-phase `SAMPLE_PHASES` and sim phases, and a Last call room test (lane A or F35; L3).
- Remove the `joinOpen ?? …` fallbacks in `cta.ts`, `drop-card-action.ts` and `room-screen.tsx`, and their
  older-server tests (Q5), plus the `maxBids` ladder fallback in `packages/live/src/view.ts` (Q1).
- `PhaseKind`: one definition (ui re-exports core-ts's), tied to the contract's enum (Q6).
- The mock top-up's `TB-` reference from its order id (M3), with F34 or F04g.
- V1 Detail's "Joining closes at …" goes with V1 (F36; C1).
- A core-ts resume reader if practice ever pauses (F35; D4).
- Lane A: merge main after F37 (`maxBids` is required on WS snapshot and you).
