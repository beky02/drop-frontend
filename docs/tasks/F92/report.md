# F92 — report

## Review brief
- **What changed:** `/drops` rebuilt as the owner's Version B (`docs/tasks/F92/design/V3DropsB.dc.html`, row 9).
  - **Page and sections:** `features/drops/drops-screen.tsx`, and `week.ts` (pure rules: sections, day 6 at Addis midnight, Tonight from 17:00, per-day split past 8, chips, trust line).
  - **Cards:** `big-card.tsx` (Live now and Today), `week-tile.tsx`, `just-ended.tsx`, `section-heading.tsx` (sticky, pinned shadow), `drops-header.tsx` (own header, LIVE pill, guest strip), `end-card.tsx`.
  - **Socket status:** `heard-status.ts` holds what each followed card heard from the socket.
  - **Removed:** V2's `drop-card.tsx` and `drops-ui.ts`.
- **Outside owns** (each listed in plan.md Files):
  - `home/home-card.tsx`: Home's live-card state moved into an exported `useLiveCard`, with no behaviour change, so the big card shares Home's clock and bars;
  - `drops/live-clock.tsx` (`follow`, `lifecycleOnly`);
  - `shell/app-shell.tsx` (no shell header on `/drops`);
  - `wallet` i18n (one dead key);
  - `money-copy.md` §15 (the trust line, from the owner's board);
  - `e2e/shell.spec.ts`.
- **Where the risk is:**
  - **Live:** cards move between sections on socket events with no `/drops` read. The store patches rows on `started`/`closed`/`cancelled`/`postponed`; the heard map covers a sub whose first answer already says LIVE or ended.
  - **Money:** the trust line shows only when every drop in view has `defaultDrop`'s figures. Each button shows that drop's own fee.
  - **Calls:** `/winners` only on All, `/me/drops` only signed in, no interval.
- **The owner's calls (7 Dec):** no reminder bell, no live clock for guests, the trust line only when true, the end card stays. **The PM's call:** no interval reads, socket events move cards.
- **Not done:** the bell; a guest clock; the `?type=` aggregate endpoint; analytics.

## Automated gate
Lean gate at `4938ee59` (before review):

| check | result | command |
|---|---|---|
| typecheck, lint, unit, golden, i18n, format, static-export source | PASS (miniapp 2,512 tests; golden 431; turbo 30/30) | `pnpm check` |
| live build | PASS | `pnpm build` |
| size | PASS, every route under 300 kB | `pnpm size` |
| area e2e (mock build) | PASS 355 (after the shell fix) | `playwright test --project=static` over drops, api-calls, api-calls-live, back, check-screen, detail, connection-screens, drop-code, home, mocks, me, phase-kind, socket-lifetime, shell and live-build |

Sizes: `/drops` **289.36 kB**, `/` 289.32, `/drop` 290.67, `/drop/live` 289.72, `/winners` 277.49. `/drop` is +0.6 on F91's
290.06, which is the usual turbopack chunk shift: F92 changes nothing it imports except `home-card.tsx`'s exports.

Final `pnpm verify`: (after the review fixes)

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 boards matched, every state, `checkScreen()` | PASS | `e2e/drops.spec.ts` "the Drops tab, Version B, in {en,am}": 12 states × 2 locales, each through `checkScreen()`, plus "the chips stay on one line…" and "the big cards' buttons stay on one line" (29 passed). Screens below. |
| 2 trust line only when true; mixed case hidden | PASS | `week.test.ts` "trustShown (AC2)" ×4 (mixed view, none, free default, per chip); `drops-screen.test.tsx` "every drop on /config's defaultDrop…", "one drop on other terms: hidden…", "per chip…" |
| 3 sections, Tonight at 17:00, day 6 at Addis midnight, per-day past 8 | PASS | `week.test.ts` "weekOf: the sections (AC3)" ×6, "tonight" ×2, "laterDays" ×2 (server time injected); e2e `drops-days-*` |
| 4 chips: counts, 0s left out, URL, Joined only with a session; Kits/Joined hide Just ended | PASS | `week.test.ts` "chips (AC4)" ×4; `drops-screen.test.tsx` "the chips…a tap replaces the URL's ?type=", "?type=kit…no Just ended…/winners isn't read", "All, then Kits: Just ended goes…"; e2e `drops-kits-*` (URL `?type=kit`) |
| 5 guests: no clock, ✓, Joined chip or bell; Join opens sign-in; nobody sees a bell | PASS | e2e "who sees what (AC5)": "signed in: Live now's Join strong and alone; every other Join soft; ✓ and You're in; no bell", "guest: no clock, no ✓, no Joined chip, no bell; Join opens the sign-in sheet over this page" |
| 6 `started` moves a Tonight card to Live now, no reload, no `/drops` read | PASS | e2e "a started event moves the Tonight card to Live now with no /drops read (AC6)" (fake live server); unit "started…", "a Tonight card whose socket first answers LIVE…", "closed: the live card leaves at once" |
| 7 call budgets | PASS | `e2e/api-calls.spec.ts` "the Drops tab's call budget (F92 AC7)": cold signed in (9: drops 2, me/drops 1, winners 1…), cold signed out (4: no me/drops), Kits in the URL (8: no winners); existing "(j) Drops left open 2 min while visible: no request" (0) |
| 8 `/drops` under 300 KB | PASS | `pnpm size`: `/drops` 289.36 kB gzipped |
| 9 smoke steps on local drop-backend | (step 5) | `pnpm smoke --grep "F92|F49|F54"` |
| 10 `pnpm verify` green | (final) | |

## Tests proven
Each one: broken once, seen red, then restored.
- `week.test.ts` "hides on a mixed view": the trust rule compared only the entry fee.
- `week.test.ts` "ends day 6 at Addis midnight": `LAST_DAY` 6 → 7.
- `week.test.ts` "says Tonight when every drop starts at 17:00 Addis or later": 17 → 18.
- `week.test.ts` "splits 9 drops by Addis day": the split threshold 8 → 9.
- `week.test.ts` "leaves out Joined without a session": the Joined chip added without a session.
  - First break stayed green: the test's week had no joined drop. The test was rewritten to use a week with joined rows, and now goes red.
- `week.test.ts` "takes a followed card's heard status over the row's, but never goes back": the rank guard removed.
- `week.test.ts` "puts live drops first by bidders": live sorted by start.
- `drops-screen.test.tsx` "All, then Kits: Just ended goes…": Just ended rendered on every chip.
  - This is a new test. The old "?type=kit" test stayed green under this break, because `/winners` had no answer there; with the cache filled from All, the new one goes red.
- `drops-screen.test.tsx` "per chip…" and the other trust tests: the trust line shown whenever `/config` answered.
- `drops-screen.test.tsx` "a Tonight card whose socket first answers LIVE moves to Live now": the heard map ignored.
  - This is a new test. "started" and "closed" stay green under this break, because the store's row patch moves those cards, so neither proves the heard map.
- e2e "guest: no clock…" (AC5): the guest big card drew the live clock.
- e2e "a started event moves the Tonight card…" (AC6): Today cards not followed.
- e2e "(o) cold start on Drops with the Kits chip in the URL: no /winners" (AC7): `/winners` enabled on every chip.
- e2e `drops-scrolled-{en,am}`: found red first. The heading didn't pin after a one-step scroll that carried its sentinel from below the screen past its top (no intersection change). The fix is the observer's `rootMargin` running far below the screen, and it is green since.

## Screens
Every state at 360×800 in `e2e/screenshots/drops-<state>-<en|am>.png`, all through `checkScreen()`.

| frame | state | am | en | matches? |
|---|---|---|---|---|
| Final · B · signed in | all | ✓ | ✓ | yes; am header deviates (below) |
| Final · B · guest | guest | ✓ | ✓ | yes |
| Final · B · Kits | kits | ✓ | ✓ | yes |
| Final · B · scrolled | scrolled (Later pinned) | ✓ | ✓ | yes |
| scope 9 | loading, error, offline, offline-banner, empty-chip, nothing | ✓ | ✓ | app's G-states |
| scope 6 | days (Tomorrow pinned, per-day sections) | ✓ | ✓ | yes; am day chips wrap |
| scope 5 | today (Today, Starting…) | ✓ | ✓ | yes |

## Deviations
- **The am header, signed in:** the ● 1 ቀጥታ pill wraps under the title instead of sitting beside it.
  - Amharic at its 13 px floor (rule 8; the board's pill is 11 px) and the app's Ethiopic title don't fit one row with the bell and the wallet at 360 px.
  - A wide balance in en would hit the same limit. Before this change the bell covered the pill.
  - en and the am guest header stay one row.
- **The am day chips on the longer weekdays** ("ሐሙስ · 7:00 ከሰዓት") wrap to two lines rather than being cut. The app's Amharic clock words are longer than the board's "PM", which the app doesn't use in am.
- **Kit lines and tile meta wrap** instead of `line-clamp`: nothing is cut (`checkScreen()`).
- **The tile's kit tag** reuses Home's `KitTag` (mint-soft) rather than the board's green tint: one tag style across the app.

## Self-review
- **Server is right:** no optimistic state. Cards move only on the server's socket words or rows, and the "You're in" chip and the ✓ come from `isRegistered`.
- **Money:** santim from the API. `formatEtb` (`useFormatEtb`) is used only at render, with no `/ 100`, `toFixed` or literal 10/168 (grep). The trust figures come from `/config` `defaultDrop`.
- **Clock:** countdowns via Home's `StartCounter` and `LiveBar` (core-ts, the shared ticker, `useHomeOffset`). No `Date.now()` and no `setInterval` in `features/drops`.
- **Idempotency:** no chargeable action on this page. Join links go to Detail and the room, where the key is made.
- **New values:**
  - the LIVE pill counts the live section (unfiltered);
  - the Today caption is the server's date;
  - the tile's day word comes from `useDayWord`;
  - the trust line takes `defaultDrop.entryFeeSantim` and `maxSpendSantim`.
- **Async tests:** each waits for the region or row it checks (`vi.waitFor`, Playwright `expect`); the e2e budgets `settle()` first.
- **Static export:** `useSearchParams` sits inside `<Suspense>` (`app/drops/page.tsx`). No inline style in the exported HTML: the pinned shadow and lazy tiles are set on the client only.
- **Boundaries and privacy:** Just ended shows handles only, with no phone mask. Nothing from `packages/practice`.
- **Copy:** all strings via `drops` en/am, with no banned words (grep). The trust line is in `money-copy.md` §15.
- **Screens:** all 12 states in en and am, through `checkScreen()`.
- **Docs:** plan.md's Files list and AC→tests names updated to the code.

## Review findings
(after the panel)

## Gaps
- The fake live server's pong uses the real clock, so the e2e computes drop times from now in Addis days. Within ~10 min of 20:00 or of Addis midnight, the "Tonight" and day sections can shift; this is commented in `e2e/drops.spec.ts`.
