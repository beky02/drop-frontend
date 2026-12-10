# F104 — Report

## Review brief
- **What:** My drops (`/me/drops`) and Me (`/me`) to the owner's row 11 (phone, 360 px) and row 5 (desktop, from 1024
  px), on contract 0.13.47 with no new read. Plan D1–D13 (auto-approved).
- **My drops, phone:** `features/my-drops/my-drops-screen.tsx` (one scroll, no tabs: Live now, Upcoming · entry paid,
  Finished; `?tab=finished` scrolls to Finished), `my-drops-data.ts` (both tabs' first pages, Show more per section, one
  error state), `parts.tsx` (every card's rules as hooks both layouts share: Bid back · fee / Back to the live drop /
  Enter live drop / See the result; the start line; the finished card's chip, line and action). Claim is the kit's dark
  `strong` button; Cancelled goes to `/me/transactions/?q=<code>`; Lost goes to `resultHref` (the Winner page).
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
_(filled in below once the gate has run)_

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
