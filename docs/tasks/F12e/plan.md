# F12e — plan (auto-approved, lane A, chain mode)

## Understanding
Prove on a laptop everything F12b asks that doesn't need the owner's phone or telebirr:
- the three journeys on a local drop-backend, in the app's own screens:
  - win → claim on a real award;
  - joining while live, with the entry and the most it can cost shown before the first bid;
  - a cancelled drop's refunds;
- the budgets (TTI and the room's input-to-spinner) under a low-end profile, from a script;
- four release checks as scripts, each with a red case: `nginx -t` on the rendered conf, the predeploy `api-mode` check, the https API base and the `drop.mocks.sim` marker.

F12b then keeps only devices and telebirr.

## Doc conflicts and decisions
- **One task, not split** (the lead suggested F12e/F12f). It is about 4–5 h, at the owner's "split only past ~4 h" line (26 Nov). Splitting would need the board, which the PM owns. Order: release checks, then the journeys, then the budgets, so each part lands on its own commits.
- **The claim step** is the new account's own award, with a typed name (an SMS account: `nameEditable`, NAME_REQUIRED). F32b's seeded-winner step keeps its skip, because it signs in +251900000005, which this lane doesn't use.
- **An award and a cancelled drop in dev** both exist:
  - The award comes from `make seed-drop`'s LIVE drop played out. The account bids last, and the engine closes the drop 5:00 later (warm-up reset, `core.clock.DEFAULT_PHASES`).
  - The cancel goes through the admin API, `POST /admin/drops/{id}/cancel`. It needs two admins: `make admin-token ROLE=OPS`, and a second admin minted with `--sub`. The smoke reads both from `SMOKE_ADMIN_TOKENS` (two tokens, space-separated), so it never runs make across repos.
  - **Open:** the running drop-backend answers 401 to dev admin tokens (asked the PM, 30 Nov). Until it accepts them, the cancel step skips with that reason.
- **"Production live build"** (the lead's spec fix 2):
  - Every `api-mode build live` refuses a base that isn't `https:` unless its host is this machine. That's render.mjs's rule: plain http only to localhost.
  - A release build (`pnpm build:release`, `DROP_RELEASE=1`) needs the base set and `https:`, so an unset base's `http://localhost:8000/v1` default can't ship.
  - The check runs in `api-mode.mjs build`, in the shell's own process before turbo. A turbo cache hit can't skip it, and turbo doesn't pass `DROP_RELEASE` to `next build`.
  - So `apps/miniapp/src/config/env*` is unused, and no app file changes.
- **The budgets' measure** (Playwright with CDP; no new dependency):
  - TTI follows Lighthouse's observed definition. Start from FCP; find the first 5 s window with no long task and at most 2 requests in flight; TTI is the end of the last long task before it, or FCP. The long tasks and resources come from the page's own Performance APIs.
  - Input-to-spinner: from the tap's `pointerdown` timestamp to the first frame that paints the busy Bid button.
  - The build measured is the live build against the local drop-backend (a mock build carries MSW). It's served by nginx 1.27 in Docker with the rendered conf: production's gzip, headers and CSP.
  - Two network profiles at 4× CPU and 360 × 800. The budget is DevTools' "Slow 3G" (2,000 ms RTT, 400 kbit/s). Lighthouse's mobile profile (150 ms RTT, 1.6 Mbit/s) is recorded beside it.
  - The cost of a byte: 290 KB at Slow 3G's 50 KB/s takes 5.8 s on its own, so TTI < 4 s there probably can't be met at today's first load. If so, AC 2 names the gap and its cause, as a follow-up.
  - Not in `pnpm verify`: it needs drop-backend and takes minutes.
- **The `sim` marker** goes in only after a fresh live build shows `drop.mocks.sim` absent. `flag.ts` is imported by `lib/mocks.ts` and `live-demo/panel.tsx` only.
- **`nginx -t`:**
  - It runs in `docker run --rm --pull never nginx:1.27-alpine`, so nothing is downloaded.
  - No Docker or no image → a SKIPPED line and exit 0, or exit 1 under `--require` (the predeploy step).
  - render.mjs is called only through its CLI (F42 owns `deploy/nginx/**`).

## Design
- `scripts/api-mode.mjs`:
  - `MOCK_MARKERS` gets `"drop.mocks.sim"`.
  - `resolveApiBase(value, { release })` is exported and called by `build("live")` before turbo. It throws on: not a URL, a scheme other than http/https, http off this machine, or, when `release`, unset or not https.
- `scripts/nginx-syntax.mjs`:
  - `test [conf]`: render (the four DROP_* values when all are set, else stated test origins) into a temp dir, then `nginx -t` with `out/` mounted at the template's root.
  - `serve <port>`: the same conf, served on 127.0.0.1:port in the foreground, for the budgets.
  - Pure helpers (the docker args, the test origins) are unit-tested; one real `nginx -t` test runs when Docker has the image.
- `package.json`:
  - `build:release`;
  - `predeploy`: `api-mode check apps/miniapp --expect live && nginx-syntax test --require`;
  - `budgets`.
- **Smoke journeys** (`e2e/live-backend.smoke.ts`), after `make seed-drop`:
  1. **The live join, in the app.** Detail of the LIVE drop → "Join live · {entry}" → the sheet shows the entry and "Most this drop can cost" = `formatEtb(maxSpendSantim)` → join → the room by its code (no bar: its socket needs `wss:`) → the first bid by API → 201. The replays are checked by API with the app's keys.
  2. F31b's rival outbids (as now).
  3. **New: the account bids back by API** at the ladder's next fee (201) and leads.
  4. **New: the cancel.** The scheduled drop joined in F27c (ETB 10) goes LIVE, one bid, then the two-admin cancel. Then:
     - the result screen: "This drop was cancelled", "Refunded" and the server's amount;
     - H1's balance back by the entry plus the bid;
     - an H2 row "cancelled · entry + 1 bid".
  5. **New: the win.** It waits for the live drop's server deadline (≤ 5:30), then:
     - the result screen: "You won the {product}!";
     - H4 with a typed name, Confirm, the 200;
     - H5 with the own number, H6 with the mask.
  - Each test that waits sets its own timeout. No fake data: every amount is the server's.
- **Budgets:**
  - `playwright.budgets.config.ts`: its webServer is `nginx-syntax serve`, on the smoke's port (CORS).
  - `e2e/pages.lowend.ts` (Home, Detail: a fresh account by API) and `e2e/room.lowend.ts` (the room on the mock build, then one throttled tap on Bid); three cold runs each per profile (median, and the worst tap).
  - `e2e/tti.ts` (+ `tti.test.ts`): the pure TTI function.

## Screens and states
No frames (`touches_ui: false`). The journeys assert the app's existing screens by their en copy: the join sheet (live), the room's loading state, the result (won, cancelled), H1, H2, H4, H5 and H6.

## Files
- `scripts/api-mode.mjs`, `scripts/api-mode.test.mjs`: the sim marker; the https base at build start.
- `scripts/nginx-syntax.mjs`, `scripts/nginx-syntax.test.mjs` (new): `nginx -t`, and `serve` for the budgets.
- `package.json`: `build:release`, `predeploy`, `budgets`, `budgets:pages`, `budgets:room` (scripts only, no dependency).
- `e2e/live-backend.smoke.ts`: the journeys.
- **Outside `owns`, all new or one line, no clash with F42:**
  - `e2e/tti.ts` and `e2e/tti.test.ts`: the pure TTI function (the root vitest's `e2e/**/*.test.ts`); `e2e/lowend.test.ts`
    pins the two profiles' figures (review Q3).
  - `e2e/lowend.ts`: the profile and the measuring.
  - `e2e/pages.lowend.ts` and `playwright.budgets.config.ts`: Home and Detail on the live build through nginx. Playwright's webServer is one per config, so this gets its own config.
  - `e2e/room.lowend.ts`, plus the `lowend` project in `playwright.config.ts` (one entry; `pnpm verify` names its projects, so it never runs there). The room runs on the mock build with the fake live server: a live build can't open the room's socket on drop-backend's `ws:` dev gateway.
  - `README.md` § Real-backend smoke: the new env and commands.
- `docs/tasks/F12b/spec.md` (its scope trimmed), `docs/tasks/F12e/**`.

**Changed while building** (both found on the real backend, 30 Nov, agreed with the PM):
- The room's bids in the smoke go through the API. A live build refuses `ws:` tickets (F12d SEC2, kept), and drop-backend's dev gateway hands them out.
- The room's budgets run on the mock build.
- The live room on the real backend moves to F12b's list until drop-backend's dev gateway serves `wss:` (the PM, 30 Nov):
  it needs no device, so F12e's smoke takes it back once that gateway exists.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | smoke "F12e: the new account joins the live drop in the app — the entry and the most it can cost… the first bid by API…" | the live join's amounts before the first bid; no bar without a socket; seen red with a wrong max spend expected |
| 1 | smoke "F12e: the account bids back at the server's next fee and leads" | the ladder's fee, the balance and spent, on the server; red with the fee off by 1 |
| 1 | smoke "F12e: a cancelled drop — the entry and the bid come back; the result, H1 and H2 say so" | the refunds; red with the amount off by one fee |
| 1 | smoke "F12e: the drop closes on the server's clock and the account won — the result, then H4 with a typed name, H5, H6" | the claim on a real award; red with a missing screen (expected H6 before H5) |
| 2 | `pnpm budgets` (e2e/pages.lowend.ts, e2e/room.lowend.ts) + `e2e/tti.test.ts`, `e2e/lowend.test.ts` | the numbers in report.md; TTI's maths red-proven in the unit test |
| 3 | `scripts/nginx-syntax.test.mjs` "a broken conf fails nginx -t" | red case: a bad conf |
| 3 | `scripts/api-mode.test.mjs` sim marker; `pnpm predeploy` on a mock build | red case: a build with the sim / mock code |
| 3 | `scripts/api-mode.test.mjs` "resolveApiBase"; `DROP_RELEASE=1 NEXT_PUBLIC_API_BASE_URL=http://… pnpm build:release` | red case: an http base |
| 4 | F12b's spec diff; `pnpm verify` | the trimmed scope; the gate |

## Risks
- **Money:** every amount comes from the server (`/drops/{id}` maxSpendSantim and ladder, the 201s, `/wallet`, the ledger). The smoke checks the refund equals the entry plus the bid, both read from the server. Keys: one per tap, checked by replay.
- **Live/clock:**
  - The waits poll the server's deadline and status, never a fixed sleep.
  - A late run (the live drop closed before the join) skips with "seed again", as today.
  - The room under throttling: the input-to-spinner measure taps once, and the server answers.
- **Security:**
  - The https base fails closed.
  - Admin tokens come only from env and are never logged.
  - nginx runs `--pull never`, with read-only mounts.
  - No trace or video in the budgets (the session is in sessionStorage).
- **Bundle:** no app change, so no size change.
- **Flake:** the budgets' numbers vary run to run, so they report medians. The 5-minute close wait makes the smoke about 10 min.

## Out of scope
Real devices, telebirr, the screen-reader pass and the device notes (F12b). `deploy/nginx/**` and F42's files. Bundle splitting if the budget misses (a follow-up). `apps/admin`, `packages/core-ts`, contract syncs.

## Sub-tasks
None (see the first decision).
