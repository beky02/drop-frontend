# F41 — report (links by code only, and one busy-retry helper)

## Review brief
- **One resend rule** (`packages/api/src/retry.ts`): `resendKeyedWrite` (once, the same key, after no answer, a short
  429 or the busy 503 `INTERNAL` + `Retry-After`) and `resendAfterWait` (the 429 and busy 503 part only, for writes whose
  lost answer is the user's to resend), with `keyedWriteResendDelayMs`. Callers: the join and support cases
  (`resendKeyedWrite`), limits and breaks (`resendAfterWait`), the claim and Call me again (`resendKeyedWrite`: new, they
  didn't resend a busy answer), and — after F30e — preferences (`resendAfterWait`, new) and the rename
  (`resendKeyedWrite`). Their local copies go. Verify, sign-up, the bid and the consent keep their own rules.
- **Links by code only** (`apps/miniapp/src/lib/links.ts`): `dropHref` builds `?code=` only (`null` without one); the
  id-only callers pass the drop's code. `lib/use-drop-id.ts`: an old shared `?id=` link reads the drop and replaces the URL
  with the same page by its `?code=` (other params kept); no such drop is not found; offline is the lookup error.
- **e2e:** every URL by `?code=` (`e2e/codes.ts` reads the mock's own codes); a grep test; an old-link e2e.
- **Risk:** money (the claim's and the join's resends: one, the same key); security (the old-link redirect's URL is the
  path and the API's code only); lane B's `features/me` (three call sites, after F30e).

## Tests proven
| test | what was broken |
|---|---|
| `retry.test.ts` "resendKeyedWrite / keyedWriteResendDelayMs (F41)" | red before (not a function); red with the one-resend bound removed |
| `use-join.test.tsx` "a busy 503 is sent again once…", `limits.test.tsx` "PUT /me/limits / POST /me/break answered 503…", `help.test.tsx` "503 INTERNAL + Retry-After (the busy key, 0.13.22)…" | each red with the helper's busy check removed (they guard the shared rule) |
| `claim.test.tsx` "a busy 503 goes again once after its Retry-After, with the same key, and lands (F41)" | red before (one request) |
| `links.test.ts` "makes no link without a code, never one by id" | red before (an id link) |
| `use-drop-id.test.ts` "an old ?id= link: …the same page by its ?code=", "…to no drop: not found", "…while offline: the lookup's offline error" | red before (the id kind, no replace) |
| `links.test.ts` "no in-app link or e2e URL builds ?id=" | red with one e2e `?id=` URL put back |
| `me.test.tsx` "a busy 503 on a switch goes again once after its Retry-After, with the same key, and lands (F41)" | red before (one request); red with the helper's busy check removed |
| `handle-sheet.test.tsx` the rename's busy 503 test (F30e's) | red with the helper's busy check removed (it now guards the shared rule) |
| `smart-button.test.ts`, `me.test.tsx`, `outbid-button.test.tsx` the claim and outbid links | red before (the links were by `?id=`) |
| `room.test.tsx` "the drop's read failed: closed → still the result, by the page's code (F41 L1)" | red before the fix (no exit); red with the room's `?? code` undone |
| `joined-screen.test.tsx` "the drop's read fails and the server doesn't list the user: Detail by the page's code, never Home (F41 Q1)" | red with You're in's `?? code` undone (Home) |
| `wait-room.test.tsx` "the socket says LIVE before the drop's read answers: the room by the page's code once…" (L3 → F41 L2) | red with the waiting room's `?? code` undone (no room until the read) |
| `use-drop-id.test.ts` "an old ?id= link on a path that would leave the app (//host)…" | red before the guard (resolving, a read sent) |
| `use-drop-id.test.ts` the old link's "a render more replaces nothing again" | red before the once-per-target ref (replaced twice: a new router object) |
| `claim.test.tsx` "G7's Call me again answered busy (503 + Retry-After): sent again once after it, with the same key (F41)" | green on the shared rule; the claim's busy test shows it red without it |
| `links.test.ts` "no in-app link or e2e URL builds ?id=" (widened) | red with a `new URLSearchParams({ id: … })` line put in `lib/links.ts` |

## Automated gate (lean, before the panel; HEAD 0676818)
| check | result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` | PASS |
| `pnpm size` | PASS: 282.52 / 271.62 / 268.58 / 270.86 / 284.15 kB gzipped (limit 290) |
| `pnpm build:mock` + `npx playwright test --project=static` | 912 passed, 2 failed: `wallet.spec.ts` transactions-open (am, en), the midnight flake below; `back.spec.ts` Me → Claim → Back and `old-links.spec.ts` pass |
After the fixes: `pnpm check` PASS (miniapp 1,836 tests).

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock (quality Q1 the same cause) | MAJOR | Every exit took the code from the drop's read only: a read pending or failed left the room with no exit on `closed`, and You're in sent a failed read Home | fixed: `useDropId()`'s `id` carries the page's own code; the room, waiting room, You're in, bid log and claim link by `drop.data?.code ?? code` |
| Q1 | quality | MAJOR | You're in: a failed drop read → Home, never its read states | fixed with L1 (Detail by the page's code) |
| L2 | live-clock | MINOR | A LIVE start waited a REST round trip | fixed with L1; the L3 test is back to "the room once, at once" |
| L3 | live-clock | MINOR | Exit regexes accepted `(code\|id)=`; no failed-read exit test | fixed: `code=` only; the L1 test |
| SEC1 | security | MINOR | The old-link redirect trusted `usePathname()` (`//host`) | fixed: a path of the app's own or not available, nothing read |
| SEC2 | security | MINOR | `cardHref` built its own `?code=` | fixed: `dropHref` only |
| Q7 | quality | MINOR | The old-link test didn't pin one replace | fixed: it caught a real double replace (a new router object); once per target now |
| M1–M3, Q8 | money, quality | MINOR | Stale resend docstrings; the join's arrow unexplained | fixed |
| M4, C2 | money, contract | MINOR | No Call me again busy test | fixed (the test above) |
| C3, Q2 | contract, quality | MINOR | The grep test's dead exception, missed `app/`, narrow regex | fixed |
| C4 | contract | MINOR | Two AC 2 callers without a proven row | fixed (rows above) |
| Q3 | quality, contract | MINOR | Comments still said `?id=` | fixed |
| Q5 | quality | MINOR | Unused `NO_SUCH_CODE`; older `codeOf` copies in `e2e/share.ts`, `e2e/bid-log.ts` | the constant removed; the older copies predate F41: follow-up |
| Q6 | quality | MINOR | Me's busy test never showed "not before its Retry-After" | fixed (the suite's real timers kept: one count before the wait) |
| Q4 | quality | MINOR | `dropHref` still takes `id`; `dropFromParams` returns `id` for `?id=` | follow-up: V1's `useV1DropId` still reads `?id=` until the unrouted V1 Detail goes |
| Q9 | quality | MINOR | Home's "Don't show", the language change and SMS reminders (`PATCH /me/preferences`) resend a 429 only | follow-up: not among the five busy-503 copies the spec names |
| C1 | contract | MINOR | The join declares `Busy`, not `KeyBusy` | no change: the same 503 `INTERNAL` + `Retry-After`; a note for drop-backend |
Money and contract: PASS. Security: PASS. Notes: `live/use-bid.ts` keeps its own `busyDelayMs` (the bid is out of F41).

## Gaps and follow-ups
- `wallet.spec.ts` transactions-open fails in the first ~30 min after local midnight: the mock's bid rows are timed from
  the real clock and split across two days. Not F41 (no wallet file changed); a fixed clock or rows timed from noon.
- Q4, Q5's older copies, Q9 and C1 above.
- The live-build run (`[live]`, first final verify): `/drop`, `/drop/result`, `/drop/bids` sent `GET /drops/by-code/DR-ZZZZZ`
  with no backend to ask (a console error). Fixed in 1316b62: `e2e/routes.ts`'s `urlFor` opens drop routes with
  `?code=no-such-drop`, which can't be a code (not available, no request), as `?id=demo-drop` did before F41.
- The seed winner's claim step (F32b) skipped: no seeded award for that winner on drop-backend (and it signs in
  +251900000005, which this lane doesn't use).

## Final verify and smoke
- `pnpm verify` at 1316b62 (main c3b371f merged): check, build, size (every route under 290 kB; largest 284.41 kB),
  `[live]` 31/31, `[static]` 912 passed, 2 failed: the wallet midnight flake above (transactions-open am/en, run at
  00:27–00:33 EAT). The final run after 01:30 EAT is below.
- **Final `pnpm verify` at c227c11** (01:35 EAT, under the lock): exit 0. Check, build, size (31 routes under 290 kB;
  largest `/drop/live` 284.41, `/drop` 284.18, `/` 282.50 kB gzipped), `[live]` 31 passed, `[static]` 914 passed
  (the wallet transactions-open pair included), `[dev]` 2 passed.
- Real-backend smoke (`DROP_PORT_BASE=4173 pnpm smoke`, after `make seed-drop`, a fresh number): 19 passed, 1 skipped
  (F32b, above). AC 3's smoke: PASS.
