# F37 report: the clock without a hard stop, synced to contract 0.13.13

## Review brief
- **The syncs**, each alone: `35e0bd7` `contracts: sync 0.13.13` (drop-backend contracts at `9f9cacf`), then
  `58dfedb` `contracts: sync 0.13.14` (drop-backend moved mid-task, B23e's share page, plan D10).
  - 0.13.10: `GET /winners` served.
  - 0.13.11: B26a's golden patch (clock 15, phase 11, resume 10 rows; five default phases; no hard stop).
  - 0.13.12: the ledger's five fields and their patterns.
  - 0.13.13: join while live (`joinOpen`, `maxBids` required; WS `registered`).
  - The owner pre-approved it (the PM, 28 Nov).
- **core-ts** (`265fb7c`): `newDeadline` is `max(current, now + reset)`, uncapped. `hardStop()` and its export are
  gone; `Phase.kind?` and `PhaseKind` are added. `clock.test.ts` reads the header strictly and runs every row.
  Properties run past the old 3 h stop and in Last call. `golden.test.ts` counts 15 and 11.
- **Fallout** (`f275fd1`):
  - the mocks: the ledger rows derive the five fields (`DEMO-7F2A9C`), `MyDropState.maxBids`, `joinOpen` always
    sent, the winners 503, and the join's EXCLUDED before ON_BREAK (test first);
  - `maxBids` in `packages/live/src/testing/samples.ts` and **lane A's** `lib/live-demo/sim.ts`;
  - the marks tests (a synthetic query mark: the contract has none left);
  - typed fixtures (lane A's `user-state.test.ts` and `align.test.ts`, one line each).
- **0.13.14 fallout** (`3324f8b`): the share host's page isn't a mock operation, and the share mock's url is `/d/<code>`.
- **The smoke** (`ab9314b`, `8dcadb7`): ran against drop-backend 0.13.14, 7 passed and 1 skipped. The new bid step
  (API: join while LIVE, bid 1, replay) skips while no live drop is open. Home's lists are read
  together, Recent winners comes from `GET /winners`, and the bid step stays skipped (no live drop on demand). This
  is F27c's first live join run.
- **Where the risk is:** a deadline rule that drifts from the server's (the golden rows plus properties guard it),
  and mocks that drift from the contract (`mocks/contract.test.ts` validates them with ajv).
- **Not done:** a resume reader (D4), any screen keyed on `kind`/`maxBids`/`registered` (lane A),
  `group`/`q` in the wallet mock (F34), winners exact-code search (F31).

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

## Automated gate (lean, before review; at `ab9314b`)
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
