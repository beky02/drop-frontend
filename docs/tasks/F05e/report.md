# F05e — report

**DO NOT MERGE `1d875a9` (22 Nov 2026): a money blocker, reproduced by the author.** G1 ("reset after sign-in"), SEC4
and C4 each let a cancelled top-up's order be released where main keeps it: a second payable order (G1 and SEC4 on
four paths, C4 on one). G1 also opens telebirr's pay sheet during a sign-in. Going back to main's timing for those
three matched main on every money probe run (12 cases) and passed 275 money tests, in a throwaway copy.
Review of `1d875a9`: contract, perf and security passed; money, live-clock, quality and spec failed. Also open: L1
(work under 1 s) and a regression in its timer after a freeze (LC2). Nothing is fixed yet; the scope is the user's
call.

## Review brief

- **Diff:** `git diff main...HEAD`. The finding ids (C1, L1, SEC4…) are those of `docs/tasks/F05d/report.md`; plan.md
  has every one's triage.
- **The user's decisions (plan gate):** a spent token's sign-in hands over when telebirr has answered (G1 A), 3
  automatic sign-ins in 15 minutes and then the sign-in error (G2), 20 s idle in all for a ticket (X2), contract 0.5.0.
- **Session (`apps/miniapp/src/lib/session.ts`):** one guard for a session (C1), "not used" by status, code and media
  type with no resend before `Retry-After` (SEC6, C4), no sign-in for a 401 already on its way (SEC4), G1 and G2.
- **Live (`packages/live/src/client.ts`):** the ticket's timeout steps each second, skipping session work (L1, L2).
- **Money:** no money file changed. `features/topup/refresh-handover.test.tsx` covers one order and one charge.
- **Risk:** the identity now changes later, so a tap, a create or a 401 can land during the sign-in while the old
  identity is still current; a token replayed or stored; a socket or cache that outlives the hand-over; timers.
- **Not done:** the same-person "no reset", token reuse, a sync, F04e, F06's screens, SEC5 (F12).

## Self-review

- **Server is right:** nothing optimistic. During the deferred sign-in the screen shows what the server last said,
  requests wait, and the hand-over removes the user's queries rather than patching them.
- **Money:** no amount, fee or money file touched. Test amounts are integer santim.
- **Clock:** no countdown or clock maths. The limit and `Retry-After` use `performance.now()`, the ticket counts steps.
- **Idempotency:** no key is created. The money tests assert one key per join through the hand-over.
- **New values:** `refreshNotBefore` is read only in `renew`, `failedRenewals` only in `fetch`, `autoSignIns` only in
  `mayAutoSignIn`. Every reader of `status` was grepped: none needs `signing-in` to see a hand-over.
- **Async tests:** they wait for the request, the code's ask or the identity they assert on; timeouts are literals.
- **Static export and boundaries:** client-only. No import, dependency, route or config changed.
- **Privacy:** no token or code is logged. A bad 2xx is never stored.
- **Copy and screens:** none added. The limit shows the existing sign-in error.
- **Docs:** the four lists of hand-over triggers, the live README, the plan's files and test names match the code.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| Gate before the review (`13dc5dc`) | PASS, two flaky e2e tests (Gaps) | `pnpm verify`, exit 0 |
| Unit tests | 2,036 passed: miniapp 591, ui 427, api 425, live 159, core-ts 140 (the golden CSVs), root 113, config 47, i18n 19, telebirr 15 | `pnpm check` |
| Static export, live build | OK: no MSW code, no worker file, no live dev tools in `out/` | `pnpm build` |
| Playwright | 404 passed: live 14, static 170 (2 of them on retry), dev 2, stories 220 | `playwright test` |
| Static e2e on a fresh fake server, in a copy of the same commit | PASS, 170 of 170, three runs, `--retries=0` | `playwright test --project=static` |
| size-limit (gzip first load) | `/drop` 262.69 kB (main 262.37), `/` 255.87 (255.55), `/welcome` 246.83 (246.50), every other route 242.96–243.13 (242.64–242.80): about +0.32 kB each, of 300 kB | `pnpm size`, main built from `git archive` |
| stderr | five "not wrapped in act" warnings, as many as in F05d's run | |

## Gaps

- **Two flaky e2e tests, older than this task (test infrastructure):** `live-socket.spec.ts` › "the mock build's live
  client connects …" (first error: two connections for one scope, `closed` and `open`) and "a dropped socket shows
  stale …" (`8530538` ms, so a connection from 19:19). `scopeFor()` repeats between runs, and a long-lived fake live
  server (`pnpm dev`'s) never forgets a scope. Shown: that server holds 18:51–20:07's connections in the same scopes.
  In a copy, one server run twice fails exactly these two, and a fresh server passes. Not fixed here (`e2e/` is
  outside the plan): a follow-up.
- Nothing ran on a device, in a frozen WebView or against a real telebirr prompt (F12).
