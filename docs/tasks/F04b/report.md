# F04b — report

## Self-review

- **Server is right:** "Joined", the balance, the count and "Go to waiting room" come from the 201/200 and the refetched
  wallet and drop (`onSettled` invalidates wallet, all lists and the drop — also after an unknown outcome); the Pay and
  Top-up buttons stay busy from the tap to the answer (through a 429's wait and the whole top-up); the SMS switch shows
  `/me` or the PATCH answer, never the tap; G4 only on the server's `FAILED`/`EXPIRED`, PENDING is never shown as failed.
- **Money:** santim from the API to every amount, formatted at render (`useFormatEtb`, `noBreak` in wrapping text); no
  `/ 100`, `toFixed`, `parseFloat` or fee literal in app code (grep: only tests, comments and A4b's design presets
  50/100/200); max spend is `maxSpendSantim`, running totals core-ts `cumulativeSpend`; the balance-after preview is
  API balance − API fee, shown only before paying and only when it covers the fee.
- **Clock:** no countdown anywhere (plan Q1); the only time comparison is "opens at" on the phone's clock, through the
  shared `useNow(10_000)` ticker; no `Date.now()` in render (lint caught one; fixed), none in core-ts; no `setInterval`.
- **Idempotency:** one join key per join, made at the tap on "Pay … & join" and stored before it is sent; the same key on
  the NETWORK resend, the 429 resend, G3's and the generic error's "Try again", the re-join after a top-up and after a
  reload; a new key after any definitive answer; a new key per top-up (G4's retry too) and per SMS tap. Asserted in
  `mock.log` (`join.test.tsx`).
- **New values:** each amount reads its own field — entry `entryFeeSantim` (stat, table, A4, bar, rule 1, G3/error
  retry), range `ladderSantim[0]`/`.at(-1)`, max `maxSpendSantim` (caption, note), balance `wallet.balanceSantim` (A4,
  A4b), shortfall `problem.shortfallSantim` (A4b), top-up `view.amountSantim` (button, G4); checked by grep and exact
  values in the tests.
- **Async tests:** every assertion on money or state waits for the server's answer (`findBy`, `waitFor` on `mock.log`);
  held requests prove the busy states; one test waited too short for a 1 s Retry-After under load — widened (3 s).
- **Static export:** `?id=` via `useSearchParams` inside `<Suspense>`; the exported `/drop/index.html` carries the
  sr-only `h1` "የጨረታው ዝርዝር"; `pnpm check`'s static-export guard passes; no Server Actions, cookies or rewrites.
- **Boundaries and privacy:** no `packages/practice` change; no phone number shown; `sessionStorage` holds only the join
  key (a UUID); the share `url` goes only to `navigator.share`/the clipboard, never an `href`.
- **Copy:** every string via `@drop/i18n` in am and en (Amharic drafted, listed in `packages/i18n/README.md`); no banned
  words (grep).
- **Screens:** 25 states × am/en (`detail-*`, `join-*`, `home-postponed`), looked at; three fixes came from them (sheet
  title scrolled away, amounts split from "ETB", the closing time split).
- **Docs:** plan.md's Files and Design updated to the code (the `join/` folder, `Sheet`'s `step`, the test setup, the
  core-ts dependency).


## Tests proven

Each acceptance test was made to fail once by breaking what it guards, then restored (Phase 2, step 3).

| Test | What was broken |
| --- | --- |
| `queries.test.ts` › dropQuery … keyed by the id and whether a session sent it | the drop key without `signedIn` |
| `FeeTable.test.tsx` › without an entry fee there is no entry row … | the entry row kept at 0 (`entryFeeSantim >= 0`) |
| `FeeTable.test.tsx` › lists the entry fee, then every bid with the running total … | each total = its own fee (no `cumulativeSpend`) |
| `cta.test.ts` › a JOIN_CLOSED answer while joining was open: G5 | the `JOIN_CLOSED` answer ignored |
| `preset.test.ts` › picks the smallest preset that covers the shortfall | `>` for `>=` (ETB 50 short → ETB 100) |
| `join-key.test.ts` › a stored value that isn't a UUID v4 is never sent | the stored value returned unchecked |
| `Sheet.test.tsx` › a new step in the same open sheet … moves focus to its title | the step change's focus removed |
| `use-topup.test.ts` › creates the order … polls until PAID (and 4 more) | the polling stopped after the first answer |
| `use-topup.test.ts` › a cancelled sheet is polled once | a cancelled sheet polled to the limit |
| `join.test.tsx` › a double tap on Pay ETB 10 & join sends one request … | the button never busy (`payBusy={false}`): the third tap sent a second join. Removing only `useJoin`'s own `isPending` guard stays green — the button's lock still holds (a second layer) |
| `join.test.tsx` › a lost answer is resent with the same key … charged once | a new key on every send |
| `join.test.tsx` › after two lost answers G3 offers Try again · ETB 10 with the same key … | "Try again" with a new key |
| `join.test.tsx` › a 429 waits Retry-After, busy, and resends the same key | `retryDelay: 0` |
| `join.test.tsx` › a final 429 keeps the key … | `RATE_LIMITED` no longer keeps the key |
| `join.test.tsx` › ETB 6 tops up ETB 50 … joins with the first Idempotency-Key (AC 3) | every join with a new key |
| `join.test.tsx` › still PENDING after the last poll … a late PAID then joins with no second order | (1) no wallet check before a new order (a second top-up); (2) G4 on any status but PAID |
| `join.test.tsx` › a join's 201 refetches the wallet, the drop and the lists | nothing invalidated after the join |
| `join.test.tsx` › A4 for a free drop has no entry or balance row (AC 4) | `free` always false |
| `join.test.tsx` › the SMS switch PATCHes smsReminders … shows the server's value | neither the answer's value nor the `/me` refetch (dropping only one stays green: either shows the server's value) |
| `join.test.tsx` › the switch shows the saved value until the server answers | the switch flipped on the tap |
| `cta.test.ts`, `detail.test.tsx` › before registrationOpensAt the bar says when joining opens | the phone's clock never consulted (`nowMs` always ∞) |
| `detail.test.tsx` › a free drop has no entry stat or entry row … (AC 4) | the entry stat shown at 0 |
| `detail.test.tsx` › a JOIN_CLOSED answer … shows G5 | the `JOIN_CLOSED` answer not remembered |
| `detail.test.tsx` › outside telebirr: … no join and no share | the anonymous check removed from `detailCta` |
| `detail.test.tsx` › an ended drop goes to its result | the redirect effect removed |
| `detail.test.tsx` › an id that isn't a UUID is never fetched | any id fetched |
| `detail.test.tsx` › Share uses the Web Share API with the server's text and url | the share link fetched on the tap only (`enabled: false`) |
| `detail.test.tsx` › the phases and the rule about them come from the API | rule 4 with the design's literal "5:00" |
| `home.test.tsx` › a postponed drop reads Postponed and See details … | written failing before `cardAction`'s POSTPONED case (it read "Join · ETB 10") |
| `Sheet.test.tsx` › focuses its title without scrolling | written failing before `preventScroll` (found in the screenshots: A4 opened with its title scrolled away) |
