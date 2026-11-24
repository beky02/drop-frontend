# F10b — report

## Review brief
- **What:** F3 How it works (`/settings/how`, static copy, no amounts) and F4 Fairness (`/settings/fairness`): the
  pledge, how the winner is decided, how the log is kept, the recent drops; with `?id=` one drop's bid log, final
  hash, day hash (membership check), links to the log CSV / drop terms / day root, and the verifier commands with
  `--final`. D1–D4 get "See the bid log". Help (F6) moved to F10d at the gate.
- **Files:** `apps/miniapp/src/features/fairness/*` (screen, drop log, view), `features/how/*`, `lib/public-links.ts`,
  `lib/drop-id.ts`, `lib/api.ts` (`API_BASE_URL`), `components/back-header.tsx`, `features/result/result-screen.tsx`;
  `packages/api/src/queries.ts` (`bidLogQuery`, `dailyRootQuery`, keys, `DailyRoot`); mock fixtures/handler (D10);
  i18n `how.*`, `fairness.*`, `result.bidLog`, a `time` date format; `e2e/fairness.ts`, `e2e/screens.spec.ts`.
- **Risk:** hrefs built from data (D5: API base + contract path + UUID/date checked, from API answers only); rule 9
  in the bid rows (`shownMask` or "number hidden"); the D3 fixture change touches F08a's D3 (closedAt now null).
- **User's decisions (gate):** split to F10d; no hash recompute on the phone (membership only, D3); the English copy
  as drafted; contract request 017 for receipts and a cancelled drop's end.
- **Not done on purpose:** F6/Report a problem (F10d), SHA-256 on the phone, winners with delivery photos (request
  011), a public home for the verifier scripts (B11 follow-up 9), a cancelled drop's day hash (request 017).

## Automated gate
| Check | Commit | Result |
| --- | --- | --- |
| `pnpm check` | b9f8f2d | PASS: typecheck, lint (0 errors, 4 old warnings), unit, golden, i18n key check, contract types, Prettier, static export (source) |
| `pnpm verify` #1 | b9f8f2d | PASS, no retries: unit 3,330 (api 1,246, core-ts 164, ui 499, miniapp 990, live 222, others 209), live build 14, static 370 (e2e + axe), dev 2, stories 260 |

Size-limit, live build, gzipped first load (budget 300 kB; compare F10a's run #2): `/drop/live` 274.68 (F10a 271.22),
`/drop` 273.64, `/drop/wait` 265.71, `/drop/result` 265.7, `/` 265.37, `/claim` 265.32, `/settings/fairness` 264.75,
`/settings/limits` 264.29, `/settings` 263.61, `/settings/how` 258.12, `/welcome` 256.14, `/settings/help` 252.14,
`/practice` 252.12, `/wallet` 252.1. Every route +~3.4 kB: the new strings (both locales on every route, F10a P1).

Panel: spec-verifier, quality-reviewer, security-reviewer, design-match, a11y-i18n, perf-budget, contract-keeper.
Not run: money-reviewer (no amount added or changed: the result screen gains a link only, F3/F4 show none, a test
asserts it) and live-clock-reviewer (no live, clock or bid code touched).

## Self-review
- Server is right: no writes in F10b; every value shown is an API answer (result, root, log), nothing patched.
- Money: no amount anywhere on F3/F4 (a test asserts no "ETB" on F3); no santim maths, no literals.
- Clock: no countdown; bid times are absolute (`useFormatDate(…, "time")`, Addis); no timers, no `Date.now()`.
- Idempotency: none (no writes).
- New values: the links use `result.dropId` (or the running drop's `drop.id`) and `addisDay(result.closedAt)`; grep:
  the page's `?id=` reaches only the reads (`dropQuery`, `resultQuery`, `bidLogQuery`), never `publicLinks`.
- Async tests: each fairness test waits for its state's text (found / pending / unknown / rows) before asserting.
- Static export: `useSearchParams` inside `<Suspense>` (fallback = h1 + G1); no dynamic segments; `pnpm check`'s
  static-export source check passes.
- Boundaries and privacy: no new package imports; other bidders' numbers only as `shownMask(phoneMask)`, else
  "Verified telebirr user · number hidden"; a test asserts no full number in the rows.
- Copy: every string through `packages/i18n` (am + en); no banned word (grep); the shell commands are code, marked
  `lang="en" translate="no"`, not copy.
- Screens: every row of the plan's table in am and en (`pnpm screens --grep "how-|fairness-|result-"`, 58 passed).
- Docs: plan Files and AC → tests updated to the code (the `time` format, `DailyRoot`, the `recent`/`upcoming` rows;
  the uppercase-id test dropped: the mock can't serve a mismatched id).

## Tests proven
Each test below failed against the break named, then passed once restored.
| Test | What was broken |
| --- | --- |
| `store.test.ts` › "D1/D2's log has its total bids, ends with its winner and its final hash", "D3 … chain", "log.csv: the genesis row …" | run before the fixture change (no logs for ended drops, D3 per 0.11 fixture): 6 failed |
| `queries.test.ts` › "bidLogQuery pages … from the last seq (exclusive)", "a full last page asks once more" | next page param `seq + 1` |
| `queries.test.ts` › "dailyRootQuery … a day not published yet is null" | 404 no longer mapped to `null` |
| `public-links.test.ts` › "refuses an id or a date the contract wouldn't take" | the UUID check removed; then the day check removed |
| `fairness-view.test.ts` › "20:59:59.999Z is still that day; 21:00:00.000Z is the next" | `timeZone: "UTC"` |
| `fairness-view.test.ts` › "found only for the same dropId with the same final hash" | compare the hash only |
| `how.test.tsx` › "names no amount" | "ETB 168" added to the intro |
| `fairness.test.tsx` › "links the log CSV, the terms and the day hash … its Addis day (AC 2)" | the day from the phone's clock (`new Date()`) instead of `closedAt` |
| `fairness.test.tsx` › "an id that isn't a UUID reads nothing and links nothing" | `isDropId` check removed from `DropLog` |
| `fairness.test.tsx` › "phone numbers: the API's mask … else number hidden" | the mask dropped (always "number hidden") |
| `fairness.test.tsx` › "the bid log pages on from the last seq" | Show more never rendered |
| `result.test.tsx` › "D1–D4: See the bid log …" | run before the link existed: 4 failed |
| `result.test.tsx` › "a drop that never started has no chain, so no bid log link" | the `finalHash` condition removed |

## Contract requests
- [017 — the caller's bid receipts, and when a drop ended](../../contract-requests/017-my-bid-receipts-and-ended-at.md)
  (proposed): `MyDropState.bids` for F10d's receipts, `DropResult.endedAt` for a cancelled drop's day hash. Needs a
  drop-backend task; then `pnpm contract:sync` as its own PR.
