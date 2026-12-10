# F104 — Report

## Review brief
- **What:** My drops (`/me/drops`) and Me (`/me`) to the owner's row 11 (phone, 360 px) and row 5 (desktop, from 1024
  px), on contract 0.13.47 with no new read. Plan D1–D13 (auto-approved).
- **My drops, phone:** `features/my-drops/my-drops-screen.tsx` (one scroll, no tabs: Live now, Upcoming · entry paid,
  Finished; `?tab=finished` scrolls to Finished), `my-drops-data.ts` (both tabs' first pages, Show more per section, one
  error state), `parts.tsx` (every card's rules as hooks both layouts share: Bid back · fee / Back to the live drop /
  Enter live drop / See the result; the start line on the server's clock; the finished card's chip, line and action).
  Upcoming opens the drop page ("you're in"); Claim is the kit's dark `strong` button; Cancelled goes to
  `/me/transactions/?q=<code>`; Lost goes to `resultHref` (the Winner page).
- **My drops, desktop:** `my-drops/desktop/` — the lazy page (wide rows, actions on the right; the side column with the
  Telegram card from `/config` and the Daily limit card only with `flags.saferPlay`), its first-load skeleton.
- **Me:** `features/me/me-groups.tsx` (new: the groups for both layouts), `me-screen.tsx` (one `/me` read, the layout
  switch, the sheets over either), `components/smart-button-link.tsx` (mint at every step, `data-smart` = the step),
  `me/desktop/` (Your account: the profile strip with the smart button on the right, three columns). New rows: How it
  works' sub, "Wallet & top up" (only with `flags.topup`), Play safe's My limits (day's limit and today's spend from
  `Me.limits`) and Take a break (only with `flags.saferPlay`), Prize delivery (only with `Me.pendingClaim`).
- **Shell:** `DESKTOP_PAGES` += `/me/drops`, `/me`; `NAV_ONLY` += `/me/drops` → Me (the phone bar under My drops' own
  back bar); the top bar's avatar pill `aria-current="page"` + ink ring on `/me`.
- **Copy:** myDrops and me strings from the boards' tables, the am copied by script (no retyping); `backLive` reuses
  the approved `meSmartButton.outbid`. No new money copy beyond the boards' (Daily limit, My limits' sub).
- **Risk:** money lines (every figure the API's, `formatEtb` at render), the live card's clock and state (F30b/F30d's
  rules moved unchanged into `parts.tsx`), rule 9 on the strip (`phoneMaskedOwn` only), the 300 kB gate.
- **Not done:** Reality check (no page or setting in 0.13.47), the board's chevron rows for the switches (no settings
  pages: switches stay), an app version in the footer (none exists), the handover's "top up under ETB 10" step (phase 2).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task), final run on `5f5cd361` plus the e2e fix, after
`git merge main` (`d2659f89`, F105 merged):
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (10/10 tasks) | `pnpm check-changed --concurrency=2` |
| i18n key check | PASS (48 namespaces) | `node scripts/check-i18n.mjs` |
| Prettier | PASS | `pnpm run format:check` |
| the touched Vitest files | PASS: miniapp 247/247 (13 files: my-drops, my-drops/desktop, me, me/desktop, shell), i18n 37/37 | `pnpm exec vitest run src/features/my-drops src/features/me src/shell` |
| mock build | PASS | `pnpm build:mock` |
| the area e2e | PASS 327/327: my-drops, desktop-my-drops, me, desktop-me, desktop-off-phone, desktop-loading, desktop-drops, shell, back, api-calls (320 in the full run; the 7 `expectMeLinks` cases failed on the test's own wallet-link count, fixed, and passed on re-run) | `pnpm exec playwright test <files> --project=static --workers=2` |
| live build | PASS | `pnpm build` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; F103's final in brackets): `/` 298.16 (296.92) · `/drop` 296.38 (295.14) · `/drops` 295.33
(294.08) · **`/me` 294.34 (289.49)** · `/drop/live` 293.15 · `/drop/wait` 291.86 · `/drop/result` 289.22 ·
**`/me/drops` 288.56 (283.42)** · `/winner` 288.27 · `/practice/live` 287.48 · `/drop/joined` 287.07 · `/drop/bids` 285.83
· `/me/wallet` 285.51 · `/me/transactions` 284.85 · `/winners` 284.51 · `/legal/terms` 283.64 · `/claim/status` 282.12 ·
`/claim` 282.01 · `/how-it-works` 281.2 · `/legal/privacy` 281 · `/help` 280.79 · `/me/notifications` 279.4 ·
`/claim/called` 279.3 · `/me/limits` 277.97 · `/fairness` 277.89 · `/practice` 276.9 · `/practice/quiz` 276.88 ·
`/practice/done` 276.57 · `/story` 274.85 · `/welcome` 274.11 · `/drop/joining` 271.27 · `/login/code` 268.51 · `/signup`
268.5 · `/login` 268.49. `/me` +4.85 and `/me/drops` +5.14: their first-load skeletons, the shared groups and parts, and
the desktop switch (the desktop pages are lazy chunks). Every route also carries F105's ~+1.0 (its report). `/` is
298.16, under F105's own 298.23.

Not run here: the smoke (the PM runs it on main), `live-demo.spec.ts`, and `live-backend.smoke.ts` (only its Finished
step's locator changed).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Boards matched: 360; 1440/1280/1024; en + am; `checkScreen` | PASS | `e2e/my-drops.spec.ts` (every `MY_DROPS_STATES` state, en + am), `e2e/me.spec.ts` (`STATES` incl. the new `safe`), `e2e/desktop-my-drops.spec.ts` (active at 1440/1280/1024 + finished, limit, empty-live, loading, error at 1440), `e2e/desktop-me.spec.ts` (claim at 1440/1280/1024 + outbid, find, safe, language, loading, error at 1440), each ending in `checkScreen`; design-match: PASS, no BLOCKER or MAJOR (Screens below) |
| 2 Live first, hidden with none; clock from core-ts with the server offset | PASS | `my-drops.test.tsx` "Live now sits first; with no live drop the section isn't there (AC2)"; "an upcoming row's countdown is the server's even with no live card"; the live card's server-clock tests ("judged on the server's clock (2 min ahead)" and its mirror) unchanged and green |
| 3 Money from the API via `formatEtb`; nothing summed or float | PASS | "a live outbid card: … Bid back at the next fee", "the room's `you` wins over the row", "the amounts are the row's", "cancelled with bids: … the row's refundedSantim"; `me.test.tsx` "safer play on: My limits … (Me.limits)" (a worked-out figure fails); money review PASS with three worked checks |
| 4 Claim dark on My drops; the smart button mint on Me | PASS | `my-drops.test.tsx` "one strong button each: Claim is the dark ink button, Bid back the mint one (AC4)"; `me.test.tsx` "the smart button is mint at every step"; e2e: `expectMyDropsLinks` (Claim's computed background dark, text white; phone and desktop) and `reach` (the smart link has `bg-mint` in every Me state) |
| 5 Phase 1: no Daily limit / Play safe / My limits; no Reminder on, This month, telebirr | PASS | `me.test.tsx` "phase 1 (safer play off): … (AC5)"; `desktop-my-drops.test.tsx` "… no Daily limit in phase 1"; `desktop-me.test.tsx` columns `[Play, Money] [Help] [Account]`; "an upcoming row: … no Reminder on" |
| 6 Every link where Decided says (e2e from both pages) | PASS | e2e `expectMyDropsLinks` (Bid back → `/drop/live/?`, Upcoming → `/drop/?`, Claim → `/claim/?`, See the result → `/winner/?code=`, See it in transactions → `/me/transactions/?q=`) on the phone and desktop; `expectMeLinks` (every row, Prize delivery and the smart button) on the phone and desktop |
| 7 Every route < 300 kB | PASS | `pnpm size` on the live build: the largest is `/` at 298.16 |
| 8 The task gate is green | PASS | Automated gate above |

## Tests proven
Each new acceptance test was seen failing with the behaviour broken, then restored:
- `my-drops.test.tsx` "?tab=finished … scrolls to Finished …; a plain visit doesn't scroll": scroll on every visit → failed.
- "an upcoming row's start: a countdown under a day …": `COUNTDOWN_UNDER_MS` set to 0 → "Starts in 2:00:00" failed.
- "one tab's first read fails: one error state …": the error only when both tabs fail → the half list showed, failed.
- "Finished's Show more fetches Finished's next page …": Finished's button wired to Active's pages → failed.
- "Live now sits first; with no live drop the section isn't there (AC2)": the section never drawn → failed.
- "one strong button each: Claim is the dark ink button …(AC4)": Claim as `primary` (mint) → failed.
- `desktop-my-drops.test.tsx` "no Telegram card when the chat isn't a Telegram link …": any chat URL taken → failed.
- "the side column: … no Daily limit in phase 1": the card without `saferPlay` → failed.
- "a desktop chunk that fails: the phone page comes back …": the phone kept `lg:hidden` after the failure → failed (a
  null fallback alone stays green: the failure report switches the layout to the phone, by design).
- `me.test.tsx` "the smart button is mint at every step … claim": claim drawn yellow again → failed.
- "phase 1 (safer play off): no Play safe …(AC5)": Play safe's gate removed (both layouts) → failed.
- "the wallet row: … Wallet & top up only while top-ups are on": the label without the flag → failed.
- "Prize delivery while a claim is open …": its href to My drops → failed.
- "safer play on: My limits with the day's limit and today's spend …": "used" worked out as limit − spent → failed.
- `desktop-me.test.tsx` "safer play on: Play safe heads the middle column …": Play safe under Help → failed.
- "a desktop chunk that fails: the phone page comes back …": the phone kept hidden from 1024 px → failed.
- `top-bar.test.tsx` "on Your account (/me) the avatar pill is the current page …": no `aria-current` → failed.
- `app-shell.test.tsx` "My drops (F104, the owner's row 11): its own back bar …": the `NAV_ONLY` line removed → failed.
- `my-drops.test.tsx` "an upcoming row's countdown is the server's even with no live card (the phone 3 min slow)"
  (review L1): written first, failed on the old code ("Starts in 2:03:00"), green after the fix.
- "an upcoming row: Entry paid, to the drop page in its \"you're in\" state …" (review S1): changed first, failed on the
  old waiting-room link, green after.
- `desktop-my-drops.test.tsx` "the bar is full only at the limit: 99.5 % used draws 99 %" (review M1): `Math.round`
  back → failed.

## Self-review
- **Server is right:** no optimistic state added; Bid back's fee, bids used, spent and max spend are the row's or the
  followed room's `you` (F30b/F30d's rules, unchanged); the ended card marks My drops for its next read, never patches.
- **Money:** integer santim end to end; `formatEtb` at render only; no `/ 100`, `toFixed` or `parseFloat` in the diff;
  the Daily limit bar's width is a rounded share of two server figures (display only); "used today" is
  `Me.limits.todaySpentSantim` as served (test: a worked-out figure fails).
- **Clock:** the start line's countdown is core-ts `formatCountdown` on `serverNowMs` with the cards' pong offset and
  the shared `useNow` ticker; no new interval.
- **Idempotency:** no chargeable action added (links only).
- **New values:** `backLive` only on the leading card; `limitsUsed`'s `{used}` is today's spend, `{limit}` the daily
  limit (grep'd: both places, both layouts).
- **Async tests:** each new test waits for its data (`run(300)` after the reads, `findBy…` for `/config`-gated rows).
- **Static export:** no new route; `?tab=` read with `useSearchParams` inside `<Suspense>`; the build writes every HTML.
- **Boundaries and privacy:** the strip shows `phoneMaskedOwn` only (test: never `phoneMasked`); no practice import.
- **Copy:** every string through `packages/i18n`, en and am, from the boards' tables; i18n key check passes.
- **Docs:** plan.md's D4 and Files updated to what was built (outside-owns files listed).
- **Review fixes:** L1's clock is core-ts `remainingMs` on the pong offset, else the read's `X-Server-Time` (the overdue
  rule's own fallback); no countdown without a server clock.

## Screens
All at 360 × 800 (phone) or the desktop width, in en and am, from the gate's e2e (`e2e/screenshots/`, not committed),
each passing `checkScreen()` (overflow, 48 px targets, Amharic ≥ 13 px at 1.5, axe, only the user's own mask).
| Frame | State | Screenshots | Matches? |
|---|---|---|---|
| Final · My drops | active, leading, zero-bid, moved, result-coming, forfeited, finished, finished-more, finished-cancel-zero, loading, error, offline | `my-drops-<state>-{en,am}.png` | yes, but see D1, D2, D6 |
| Final · My drops · empty | empty, empty-live | `my-drops-empty{,-live}-{en,am}.png` | yes, but see D3, D4 |
| Final · Me | claim, outbid, demo-low, find, telebirr, safe, account, saving, save-failed, language, loading, error, offline, stats, the nickname sheet's states | `me-<state>-{en,am}.png` | yes, but see D8 and the deviations |
| Desktop · My drops | active at 1440/1280/1024; finished, limit, empty-live, loading, error at 1440 | `desk-my-drops-<state>-<width>-{en,am}.png` | yes, but see D5 |
| Desktop · Your account | claim at 1440/1280/1024; outbid, find, safe, language, loading, error at 1440 | `desk-me-<state>-<width>-{en,am}.png` | yes, but see D9, D13 |

**Deviations (recorded in plan.md):**
- Reality check is left out (0.13.47 has no page or setting for it).
- Account's switches stay switches; the boards' chevron rows would open settings pages that don't exist.
- No app version in the footer; none exists anywhere in the app.
- Prize delivery's sub is the prize's name, because Me has no delivery address.
- The kit's `RowGroup` keeps its 36 px icon tile, its row height and its 1 px outline (D8) against the boards' 40 px
  borderless shadowed cards.
- The phone header is the shell's AppHeader (a bell count, the wallet chip), unchanged (D12).
- Gregorian dates in Amharic (the app-wide date line), where the boards use the Ethiopian calendar.

## Review panel
Six reviewers ran: spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer, security-reviewer and
design-match. Five returned PASS. live-clock returned FAIL on L1, which is now fixed.

**Fixed in `5f5cd361`:**
- **L1 (BLOCKER), clock:** with no live card on the page, an upcoming row's countdown ran on the phone's own clock. It
  now uses the server's clock and has a red-then-green test (Tests proven).
- **L2 / Q1 (MINOR):** the start line now reads the shared 250 ms ticker through `useNowSelect`, so a row re-renders
  only when its text changes.
- **S1 (MINOR):** Upcoming now opens the drop page ("you're in"), as the spec's Scope says. Red-then-green test.
- **M1 (NIT):** the Daily limit bar rounds down. Red-then-green test.
- **SEC1 / Q2:** the Telegram card uses the shared `telegramHref` (`4380eef4`).
- **Q4 / S3:** the Lost link is pinned to `/winner`; plan D6 updated.
- **Q5:** the Daily limit test now asserts exactly one GET /me.
- **Q6:** the phase-1 absence checks wait for `/config`'s answer in the cache.
- **Q7:** the strip uses `avatarInitial`.
- **Q8:** the columns test selects `data-me-col`.
- **Design:** D2 (the upcoming thumbnail at 64 px), D7 (the tiles share the strip), D10 (the finished full-page shot
  from the top), D11 (the Telegram glyph in `currentColor`).

**Recorded, no code change:**
- **L3 (MINOR), accepted in plan D2:** a close re-reads both lists, every loaded page.
- **S2 (MINOR), plan D14:** My wins' count is the Wins tile; the row keeps F30e's claim badge.
- **S4:** this report.
- **S5:** README's row is the PM's file in lane mode.
- **D12:** the shell's header.

**Not re-reviewed:** the review-fix commit `5f5cd361` and the merge `d2659f89` (F105's lines kept beside F104's in
`desktop-pages.ts`, its test and `app-shell.tsx`).

## Gaps and follow-ups
- **Q3 (MINOR):** the lazy desktop My drops chunk imports eight runtime parts from `my-drops-screen.tsx` (the module
  that lazy-loads it). Move them, with `Section`/`FinishedSection`, into `parts.tsx` or a `shared.tsx`.
- **L3:** cap the close's re-read of My drops to each list's first page, with a test that counts `/me/drops` reads.
- **D1 (MINOR):** finished cards want a day-only date ("12 Nov", "Yesterday", "Mon"). With the time, the Cancelled
  card's date wraps under its long chip.
- **D3 (MINOR):** the empty state's icon wants the 64 px mint-soft circle with a mint ticket (kit `EmptyState`), and
  less bottom padding.
- **D4 (MINOR):** the empty screen with the owner's live Join row has two mint buttons. Should Find a drop go soft
  while the row shows? That's the PM's call.
- **D5 (MINOR):** the desktop empty and error cards are capped at 560 px. They should fill the main column, and the
  join row wants 16 px padding.
- **D6 (MINOR):** the phone loading skeleton still draws the old drop-card shape, not row 11's cards.
- **D8 (MINOR):** a borderless, shadowed `RowGroup` variant in the kit.
- **D9 (MINOR):** the desktop Me footer wants no underlines and a tighter gap under the lost-phone line.
- **D13 (NIT):** the desktop Me skeleton's blocks could draw row bars.
- **Money backlog (pre-existing):** a cancelled drop with no bids but a refunded entry shows "Cancelled · refunded"
  with no amount (the copy is pending the owner).
- **Owner (pre-existing):** Ethiopian-calendar dates in Amharic.
