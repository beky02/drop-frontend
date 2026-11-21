# F04b — plan

Branch `task/F04b-detail-join`, cut from `main` (F04a merged). Contract **0.4.0** (Phase 0: drop-backend is at 0.5.0 —
two-admin pause/resume/cancel, WS `postponed`/`paused`, POSTPONED documented as final; none of F04b's operations
change shape; the user chose to start on 0.4.0 and sync in its own PR later).

**Plan gate (21 Nov 2026): approved** as written — G1: design-spec's product facts only (specs + store line; PRD
extras a design follow-up); G2: "Postponed" badge + quiet "See details" card action, Detail's postponed note, no refund
wording; G3: the top-up stub as proposed (G4 on FAILED or EXPIRED) and the drafted money copy; G4: one PR, no split.

## Understanding

Detail (`/drop?id=`) explains one drop from `GET /drops/{dropId}`: the product, three stats, the fee table built from
`entryFeeSantim` + `ladderSantim` (last total = `maxSpendSantim`), the four phases, the six rules, and a pinned bar
whose one button names the price. Tapping it opens A4, which pays the entry fee with **one Idempotency-Key created at
the tap** and kept in `sessionStorage` by drop id; a double tap is one request, a lost answer is resent with the same
key, and the button stays locked until the server answers. `INSUFFICIENT_FUNDS` opens A4b with the server's
`shortfallSantim` rounded up to a preset; its button tops up through a stub (`POST /wallet/topups` → telebirr bridge →
poll) and joins again with the **same** key. Success shows the Joined sheet (reminders, SMS switch). A drop that is
live, or a join answered `JOIN_CLOSED`, shows G5 "Watch live". Nothing is optimistic: balance, "Joined" and the
registered count come from refetched queries.

## Doc conflicts and decisions

**Questions for the plan gate (sources disagree or a product rule is open):**

- **G1 — A3's product facts.** design-spec A3 lists specs and "Sold in Addis at [STORE]"; PRD S2 also wants condition,
  warranty, delivery terms and the reference price with its source and date (all in the contract's `Product`).
  Proposed: **design-spec only** (specs as label/value rows, the store line from `retailerReference`); the PRD extras
  go to design as a follow-up (a reference price next to "max ETB 168" reads as a bargain claim — principle 5 —
  and needs copy). Alternative: add condition, warranty and delivery terms as more spec rows (new labels), still no
  reference price.
- **G2 — POSTPONED** (F04a C5; 0.5.0 makes it final: entry fees refunded, a new date is a new drop). Joining is open
  only while SCHEDULED, so Detail shows **no priced button** for it. Proposed: Detail's bar reads "This drop has
  been postponed." with "See upcoming drops"; Home's card gets a "Postponed" badge (no clock icon) and a quiet
  "See details" action (new `DropCard` action `details` → `/drop/?id=`) instead of "Join · ETB 10"; no refund
  wording until 0.5.0 is synced and design/copy confirm it. Alternatives: (b) the same plus "Every entry fee is back
  in its owner's balance" (0.5.0's wording); (c) Home hides POSTPONED cards altogether.
- **G3 — the top-up stub's outcomes and money copy.** F07 owns B2–B4, G4's flow and the return path; F04b needs a
  working A4b. Proposed stub: one action = create the order (its own new key), `bridge.pay(telebirrPayload)`, poll
  `GET /wallet/topups/{id}` every 1 s for at most 60 s (F07's numbers). `PAID` → join with the original key.
  `FAILED` **or `EXPIRED`** → G4 (both final and unpaid, so G4's "You weren't charged" holds; F03c M1 said `FAILED`
  only — EXPIRED is my addition). Sheet **cancelled** → one poll, then back to A4b, no note. Still `PENDING` after
  60 s → back to A4b with a note. The join key is kept throughout; before a new top-up the wallet is refetched, and
  if the balance now covers the fee A4 returns (same key), so a late `PAID` never leads to a second order. Drafted
  money lines (en; Amharic drafted, listed for the copywriter):
  - `join.topupPending` "telebirr hasn't confirmed your top-up yet. It will show in your balance as soon as it does."
  - `join.errorBody` (unknown outcome, 5xx or a final 429) "We couldn't confirm that you joined. Try again — you
    can't be charged twice."
  - `join.noteFree` "Joining is free. With bids, the most this drop can cost is {max}."
  - `join.monthlyStatus` "You've reached your monthly limit ({limit})" (mirrors `live.dailyStatus`).
- **G4 — size.** This task is one money flow (A4 → A4b → top-up → re-join with the same key) plus a new screen; with
  tests, stories, e2e states and Amharic it will land around 2,500–3,000 lines (F04a was 2,638). Proposed: **one PR**,
  because the key's life across A4, A4b, the top-up and the re-join must be reviewed together. Alternative: split
  **F04c** = A4b + top-up stub + re-join (AC 3); F04b would then answer `INSUFFICIENT_FUNDS` with A4's note
  "You need {amount} more" and a link to the wallet until F04c lands.

**Corrections and rules that apply (design-spec §8, CLAUDE.md, F04a review):**

- **§8.5**: entry fee and max spend from the API; at 0 Detail hides the entry stat and the fee table's entry row,
  rule 1 reads "Joining is free", the bar reads "Join drop · Free" / "Joining closes at …" (no "non-refundable"),
  and A4 has no entry or balance row ("Join this drop", "Join drop · Free", `join.noteFree`).
- **Rule 2**: the button locks from the tap to the 201/409; the Joined sheet, "Joined" CTA, balance and count come
  from the answer and refetched queries; a join's success (201 or 200 `ALREADY_JOINED`) invalidates
  `queryKeys.wallet`, `queryKeys.allDrops` and the drop (F04a money note).
- **Rule 5 / F04a money notes**: the join mutation, its busy lock and its key belong to the page, not the sheet
  (`useJoin` in the screen), so a sheet reopened during a 429's wait shows the same busy button; a final
  `RATE_LIMITED` keeps the key (`isOutcomeUnknown`); the test asserts the resend waited `Retry-After` (M3).
- **F04 plan Q1**: no countdown; the top bar reads "Starts Nov 21, 8:00 PM" (`home.startsAt`, Addis time).
- **C6**: before `registrationOpensAt` the bar reads "Joining opens Nov 19, 8:00 PM" and sends nothing — compared with
  the phone's clock (contract request 010); the shared ticker (`useNow(10_000)`, bar only) flips it when the time
  comes; a `JOIN_CLOSED` answer still wins.
- **C7 (503 `INTERNAL` with `Retry-After`)**: **left to "Try again"** — `toProblem` maps it to UNKNOWN, which keeps the
  key, so "Try again · ETB 10" resends the same key (safe: nothing was changed). No auto-resend; recorded with
  contract request 010's `Retry-After` CORS note.
- **P3 (image sizes)**: no variant in the contract → contract request **012** (a width-limited/WebP variant or
  `srcset` sizes for `product.image`).
- **A7 copy keys**: the balance row is one key with the arrow hidden from screen readers and a spoken word in its place
  (`join.balanceAfter`: "{before} <arrow>→</arrow><sr>then</sr> {after}" → "ETB 85 → ETB 75", read "ETB 85 then
  ETB 75"); every two-amount range is `join.range` "{from} to {to}" → "ETB 2 to ETB 40" (design shows "ETB 2–40";
  "–" isn't read reliably and messages never write "ETB" — Deviation).

**Decisions (mine; say if you disagree):**

1. **CTA by state** (`cta.ts`, a pure function of the drop, the session, the phone's time and the last join answer):
   SCHEDULED + not registered + open → "Join drop · {fee}" / "· Free"; before `registrationOpensAt` → "Joining opens
   …"; `isRegistered` → "Go to waiting room" (a link); POSTPONED → G2; LIVE / PAUSED or a `JOIN_CLOSED` answer → G5
   (the screen body becomes `States joinClosed`: "Watch live" → `/drop/live/?id=`, "See upcoming drops" →
   `/?tab=upcoming`); ended (CLOSED, AWARDED, NO_WINNER, FULFILLED, FORFEITED, CANCELLED) → `router.replace` to
   `/drop/result/?id=`; outside telebirr (`anonymous`) → the bar says "Open DROP in telebirr to join." instead of a
   button (no session, so no join, wallet or share). G5 is never decided by the phone's clock — only by status or
   the server's answer (F04b spec).
2. **A4 rows**: Entry fee `{fee}` · From your balance `{before} → {after}` (wallet balance − entry fee, integer santim
   from the API — a preview of the charge, labelled as such; shown only when the balance covers the fee, else just
   the balance) · Each bid during the drop `{first} to {last}` (`ladderSantim[0]`, `ladderSantim.at(-1)`); note
   `join.note` with `maxSpendSantim`. A4 always comes first; A4b only after the server's `INSUFFICIENT_FUNDS`, so its
   numbers are the server's.
3. **A4b**: rows Entry fee · Your balance · You need `{shortfall} more` (`shortfallSantim`; when absent the row is
   left out); chips 50/100/200 (`AmountChips`, locked while the action runs), preselected to the smallest preset ≥
   the shortfall (200 if none is), so ETB 4 → **ETB 50** (spec: "rounded up to the next preset"; the design's
   example button says ETB 100 — Deviation); button "Top up {amount} & join"; note `join.lowNote`.
4. **The join key** (`join-key.ts`): `sessionStorage["drop.join.<dropId>"]`, read back with `isIdempotencyKey()`.
   Created at the tap on "Pay … & join" when none is stored; kept through `INSUFFICIENT_FUNDS`, the top-up, NETWORK,
   UNKNOWN and RATE_LIMITED; cleared on 200/201 and on any other coded answer. A page reload during telebirr keeps it,
   so the next tap reuses it (resuming the top-up order itself after a reload is F07's return path).
5. **Join mutation** (`use-join.ts`): `POST /drops/{dropId}/registrations` with the key header;
   `retry: shouldRetryMutation || shouldRetryRateLimited` (one NETWORK resend, one ≤ 10 s 429 resend, same
   variables), `retryDelay: rateLimitDelayMs ?? 0`; `onSettled` invalidates wallet, all drops and the drop (also on an
   unknown outcome: the server may have charged). Outcomes: 2xx → Joined sheet; `INSUFFICIENT_FUNDS` → A4b;
   `JOIN_CLOSED` → G5; `ON_BREAK` / `EXCLUDED` → G6 without a countdown (`breakUntil: null` — no server offset;
   "See my limits" → `/settings/limits/`); `LIMIT_REACHED_DAILY` / `_MONTHLY` → a note in A4 with the limit from
   `/me.limits` and "See my limits" as the primary; `FLAG_OFF`, `VALIDATION`, `NOT_FOUND`, `FORBIDDEN` → `join.failed`
   note in A4; NETWORK → G3 page with "Try again · {fee}" (or "Try again" when free); UNKNOWN / final RATE_LIMITED →
   the generic error page with "Try again · {fee}" and `join.errorBody`; both retries resend `mutation.variables`.
   `CONSENT_REQUIRED` → A1 (the app QueryClient).
6. **Top-up stub** (`features/topup/use-topup.ts`, F07 builds B2–B4 on it): one mutation per top-up action with its
   own new key; G3's outcomes above. A failure before the sheet opens (NETWORK, UNKNOWN, `BALANCE_CAP` on create) →
   `join.topupError` note in A4b, nothing charged (an unpaid order expires); the next tap is a new top-up with a new
   key. G4's "Try again · {amount}" is a new top-up (new key), "Change amount" returns to A4b. No auto-retry of the
   create (no replay we rely on).
7. **Joined sheet**: "You're in!" / "The drop starts {when}." + "We'll remind you…" only when `/me`'s
   `remindersEnabled` (else `join.inBodyNoReminders` and no reminder rows); rows "15 min before · In the app", "1 min
   before · In the app"; the SMS `Switch` shows `/me`'s `smsReminders` (or the PATCH answer once it lands) and asks
   through `PATCH /me/preferences {smsReminders}` — one new key per tap, busy until answered, a 429 resent once with
   the same key, `/me` invalidated (Home's `useDropAlerts` pattern). "Go to waiting room" → `/drop/wait/?id=`, "See
   other drops" → `/?tab=upcoming`.
8. **Share**: `GET /drops/{id}/share` (signed in only), fetched when Detail has loaded so a tap can share at once
   (the Web Share API needs the tap's activation); `navigator.share({ text, url })`, else
   `navigator.clipboard.writeText("text url")` and a "Link copied" toast; a cancelled share does nothing; any other
   failure → "We couldn't share this drop" toast. The `url` is never rendered as a link. Keyed by locale (the text is).
9. **Top bar**: back (a link to `/?tab=upcoming`, or `/?tab=live` for a live drop; Home's tab is in the URL) · the
   badge ("Starts …", "Live", "Paused" — Home's `DropBadge`, moved to `src/components/`) · share. The `h1` is the
   product name; while loading and in error states an sr-only `h1` "Drop details" (`detail.title`) — the exported HTML
   and the route loops (e2e opens `?id=demo-drop` → not found) see that heading.
10. **Detail's read states**: G1 (`States loading`, one card) while the session or the first answer loads; NETWORK →
    G3 (refetch); `NOT_FOUND`, `VALIDATION` or an id that isn't a UUID (not fetched) → "This drop isn't available"
    with "See upcoming drops"; anything else → the generic error (moved from Home to `src/components/`, now with an
    optional price on its button).
11. **Phases**: `PhaseBadge` per phase ("Warm-up · 5:00" … "Final · 0:30") under "After each bid the clock resets to";
    `detail.rules.4` now takes `{first}` and `{last}` from `phases` (it said "5:00 → 0:30" literally) — "The clock
    shrinks from 5:00 to 0:30".
12. **Fee table** (`FeeTable` in `@drop/ui`): rows Entry fee · non-refundable | fee | total, then Bid 1–10 | fee |
    running total (`cumulativeSpend` from core-ts), the last total red; title "What it can cost (max {max})" from
    `maxSpendSantim`. Free: no entry row, totals of bids only.

## Design

- **API → hooks** (`packages/api/src/queries.ts`): `queryKeys.drop(id, signedIn)` = `["drop", id, signedIn]`,
  `queryKeys.dropAll(id)` = `["drop", id]` (what a join invalidates), `dropQuery(api, id, signedIn)`;
  `queryKeys.share(id, locale)`, `shareQuery(api, id, locale)`. Existing `walletQuery`, `meQuery`. Feature hooks:
  the drop query (enabled once the session settles and `id` is a UUID), `useShareDrop`, `useJoin(dropId)`,
  `useTopup()`, `useSmsReminders()`.
- **MSW**: the shared mock as synced — LG 55" TV (SCHEDULED, ETB 10, 2,140 joined, ladder ETB 2…40, max ETB 168),
  Galaxy A17 (LIVE), balance ETB 85. Tests set state on `mock.db` (balance ETB 6, `entryFeeSantim: 0`, status
  POSTPONED, `registrationOpensAt` ahead, `myDrops`, `topupOutcome`, `topupPendingPolls`) and use `join:*` (every
  declared code, `NETWORK`, `LOST`), `drop:NETWORK`, `drop:FORBIDDEN`, `preferences:RATE_LIMITED`, `share:NETWORK`.
  No new handler or fixture field.
- **Features**: `drop/` — `detail-screen.tsx` (route body, top bar, read states, G5/G6/G3 pages, the pinned bar, the
  join flow's state), `detail-content.tsx` (photo, specs, store, stats, fee table, phases, rules), `cta.ts`,
  `use-share.ts`; `join/` — `join-sheets.tsx` (A4, A4b and Joined as steps of one `Sheet`; G4 is `States`' own sheet),
  `join-view.ts`, `preset.ts`, `join-key.ts`, `use-join.ts`, `use-sms-reminders.ts`; `topup/use-topup.ts` (create → pay →
  poll). The drop query lives in `detail-screen.tsx` (no separate `use-drop.ts`).
- **`packages/ui`**: `FeeTable` (santim in, `formatEtb` at render), `ActionBar` (the pinned white bottom bar, 24 px top
  radius, sheet shadow, safe-area padding; B1/F07 reuse it), `ProductPhoto` (image well with the yellow tag, https/data
  only, no referrer, eager), `ShareIcon`, `ChevronLeftIcon`; `DropCard` action `details` (G2). Stories + tests +
  `COVERAGE`.
- **`packages/i18n`**: `useFormatNumber()` (the joined stat; F03b A7 follow-up). New keys below.
- **Route**: `app/drop/page.tsx` → `<Suspense fallback={G1 + sr-only h1}>` around the screen, which reads `?id=` with
  `useSearchParams`; `routes.ts` `/drop` gets `headingKey: "detail.title"`.
- **Idempotency**: join — one key per tap on "Pay … & join", in the mutation variables and `sessionStorage`, reused by
  the NETWORK/429 resends, "Try again" and the re-join after a top-up; top-up — a new key per top-up action (G4's
  retry is a new action); SMS switch — a new key per tap, reused by its 429 resend.
- **ETB amounts shown** (all santim from the API, formatted by `useFormatEtb()` at render): entry fee
  (`entryFeeSantim`) on the stat, the fee table, A4, the CTA, rule 1, G3's retry; each bid range (`ladderSantim`
  first/last); fee table rows and totals (`ladderSantim`, core-ts `cumulativeSpend`); max (`maxSpendSantim`) on the
  table title and A4's note; balance (`GET /wallet` `balanceSantim`) and balance after (balance − entry fee) in A4;
  shortfall (`shortfallSantim`) and the chosen preset in A4b; the top-up amount on G4.
- **i18n keys added** (en + am; Amharic drafted, never `TODO(am)` on screen, listed for the copywriter):
  `detail.title`, `detail.notFound`, `detail.ctaFree`, `detail.closesFree`, `detail.opensAt`, `detail.rulesFree`,
  `detail.feeBid`, `detail.feeCol`, `detail.totalCol`, `detail.postponed`, `detail.copied`, `detail.shareFailed`,
  `detail.openInTelebirr`, `detail.specsTitle`; `join.freeTitle`, `join.noteFree`, `join.range`, `join.balanceAfter`,
  `join.inBodyNoReminders`, `join.monthlyStatus`, `join.limitFallback`, `join.failed`, `join.errorBody`,
  `join.topupPending`, `join.topupError`; `home.postponed`, `home.details` (G2). Changed: `detail.rules.4`
  (`{first}`, `{last}`).

## Screens and states

Screenshots `e2e/screenshots/<name>-{am,en}.png` at 360 × 800 (`e2e/detail.ts` reaches each state).

| Frame | Route / sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| A3 | `/drop?id=lgTv` | priced, top | mock as is | `detail-default` |
| A3 | `/drop?id=lgTv` | scrolled: fee table, phases, rules | scroll to "How this drop works" | `detail-rules` |
| A3 | `/drop?id=lgTv` | free entry | `entryFeeSantim = 0` | `detail-free` |
| A3 | `/drop?id=lgTv` | joining opens later | `registrationOpensAt` +1 day | `detail-opens` |
| A3 | `/drop?id=lgTv` | already joined | `myDrops[lgTv]` set | `detail-joined` |
| A3 | `/drop?id=lgTv` | postponed (G2) | `status = "POSTPONED"` | `detail-postponed` |
| A3 | `/drop?id=lgTv` | share copied (toast) | no `navigator.share`; tap Share | `detail-shared` |
| G1 | `/drop?id=lgTv` | loading | `GET /drops/{id}` held | `detail-loading` |
| G3 | `/drop?id=lgTv` | offline | `drop:NETWORK` | `detail-offline` |
| — | `/drop?id=demo-drop` | not found | id not a UUID | `detail-notfound` |
| — | `/drop?id=lgTv` | generic error | `drop:FORBIDDEN` | `detail-error` |
| G5 | `/drop?id=galaxy` | joining closed (live) | the live fixture | `detail-closed` |
| A4 | sheet | pay | tap "Join drop · ETB 10" | `join-pay` |
| A4 | sheet | sending | `POST …/registrations` held | `join-sending` |
| A4 | sheet | free | `entryFeeSantim = 0`, tap the CTA | `join-free` |
| A4 | sheet | daily limit | `join:LIMIT_REACHED_DAILY` | `join-limit` |
| A4b | sheet | low balance | `wallet.balanceSantim = 600`, tap Pay | `join-low` |
| A4b | sheet | topping up (busy) | `GET /wallet/topups/{id}` held | `join-low-busy` |
| G4 | sheet | payment failed | `topupOutcome = "FAILED"` | `join-payment-failed` |
| Joined | sheet | you're in | tap Pay | `join-joined` |
| Joined | sheet | SMS on | tap "Also remind me by SMS" | `join-joined-sms` |
| G3 | page | join answer lost | `join:NETWORK` | `join-offline` |
| — | page | join outcome unknown | `join:RATE_LIMITED` with `Retry-After: 30` | `join-error` |
| G6 | page | on a break (from join) | `join:ON_BREAK` | `join-break` |
| A2 | `/?tab=upcoming` | postponed card (G2) | `status = "POSTPONED"` | `home-postponed` |

Unit tests only (no screenshot): outside telebirr (the mock build always signs in), A4b's pending note (a 60 s poll),
G5 after a `JOIN_CLOSED` answer (same screen as `detail-closed`).

## Files

- `packages/api/src/queries.ts`, `queries.test.ts`, `index.ts` — drop and share keys and options.
- `packages/ui/src/fee-table/FeeTable.tsx`, `.stories.tsx`, `.test.tsx` — A3's fee table (amount cells never wrap).
- `packages/ui/src/action-bar/ActionBar.tsx`, `.stories.tsx`, `.test.tsx` — the pinned bottom bar.
- `packages/ui/src/product-photo/ProductPhoto.tsx`, `.stories.tsx`, `.test.tsx` — the image well with the tag.
- `packages/ui/src/icons.tsx` — `ShareIcon`, `ChevronLeftIcon`.
- `packages/ui/src/drop-card/DropCard.tsx`, `.stories.tsx`, `.test.tsx` — the `details` action (G2).
- `packages/ui/src/sheet/Sheet.tsx`, `Sheet.test.tsx` — *added in step 5*: `step` (A4 → A4b → Joined are one dialog, focus
  moves to each new title, so it never falls to the page between them); *added in step 8*: the title is focused with
  `preventScroll` (the screenshots showed A4 opening with its title scrolled away while the panel slid in).
- `packages/ui/src/index.ts`, `stories.test.tsx`, `README.md` — exports (also `buttonClass` for the bar's link buttons
  and `noBreak` for amounts in wrapping text), coverage, rows.
- `packages/i18n/src/messages/en.json`, `am.json`, `src/format.ts`, `src/index.ts`, `src/messages.test.tsx`, `README.md` —
  keys, `useFormatNumber`, the A7 keys' test, the copywriter list.
- `apps/miniapp/src/features/drop/` — `detail-screen.tsx` (route, read states, bar, join flow state, sheets, share
  toast), `detail-content.tsx`, `cta.ts` (+ test), `use-share.ts`, `detail.test.tsx`.
- `apps/miniapp/src/features/join/` — *the features README's own folder for the join (was `drop/` in the plan)*:
  `join-sheets.tsx` (one `JoinSheet`), `join-view.ts` (`viewAfterJoinError`), `use-join.ts`, `join-key.ts` (+ test),
  `preset.ts` (+ test), `use-sms-reminders.ts`, `join.test.tsx`.
- `apps/miniapp/src/features/topup/use-topup.ts`, `use-topup.test.ts` — the top-up stub.
- `apps/miniapp/src/components/generic-error.tsx`, `drop-badge.tsx` — moved from `features/home/` (shared by Home and
  Detail; the generic error takes a body and a price for "Try again · ETB 10"; the badge reads "Postponed");
  `apps/miniapp/src/lib/use-settled-session.ts` — Home's `useHomeSession`, moved and renamed for both screens;
  `features/home/home-screen.tsx`, `use-home.ts`, `card-action.ts`, `home.test.tsx` — the moves and the POSTPONED card.
- `apps/miniapp/src/test/detail.tsx` (Detail as the app mounts it), `src/test/setup.ts` + `vitest.config.ts` (jsdom's
  missing `<dialog>` methods, as `packages/ui` has) — *added in step 5*.
- `apps/miniapp/package.json`, `pnpm-lock.yaml` — `@drop/core-ts` as a direct dependency (`formatCountdown` for rule 4's
  phase times; already in the bundle through `@drop/ui`) — *added in step 5*.
- `apps/miniapp/app/drop/page.tsx` — Detail instead of the placeholder; `apps/miniapp/src/routes.ts` — `headingKey`.
- `apps/miniapp/src/features/README.md` — `drop/`, `join/`, `topup/` rows.
- `e2e/detail.ts`, `e2e/screens.spec.ts`, `e2e/a11y.spec.ts` — the states above, axe over each; `e2e/home.ts` — the
  postponed card; `e2e/smoke.spec.ts` — the placeholder's `route-id` check only for routes without a built screen.
- `.claude/skills/frontend-patterns/SKILL.md` — the join as the worked chargeable action.
- `docs/contract-requests/012-product-image-sizes.md` — P3.
- `docs/tasks/F04b/*`, `docs/tasks/README.md`, `docs/tasks/F04/spec.md` (parent status at the end), `docs/tasks/F07/spec.md`
  (what the stub leaves to F07).

## Acceptance criteria → tests

`join.test.tsx` and `detail.test.tsx` run Detail through the app's real wiring (session, gate, app QueryClient) against
the shared mock, as F04a's `home.test.tsx` does. Test names are the code's (review S2).

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 A3, A4, A4b, Joined, G5 match in am/en | `e2e/screens.spec.ts` `detail-*`, `join-*`, `home-postponed` (27 × 2, incl. `detail-fees`, `detail-fees-free` after review D4); `e2e/a11y.spec.ts` | screenshots at 360 × 800 against design-spec §3/§4/§8; axe on each |
| 2 double tap sends one request, replays safely | `join.test.tsx` › "a double tap on Pay ETB 10 & join sends one request; the button stays busy until the 201"; "a lost answer is resent with the same key and gets the stored 201: charged once"; "after two lost answers G3 offers Try again · ETB 10 with the same key, and the replay joins once"; "a 429 waits Retry-After, busy, and resends the same key"; "a final 429 keeps the key: the error page's Try again · ETB 10, and the next tap after a reload, send it again"; "leaving and coming back during a 429's wait keeps the button's key: the in-flight join and the new tap are one" (the reachable form of "a reopened sheet": a busy sheet can't be closed); `join-key.test.ts` | `mock.log`: one POST for two taps; every resend carries the first key; `aria-busy` until the answer; ≥ 950 ms between the 429 and its resend; the wallet debited once (ETB 85 → ETB 75) |
| 3 A4b → top-up mock → joins with the same key | `join.test.tsx` › "ETB 6 tops up ETB 50 (the shortfall rounded up) and joins with the first Idempotency-Key"; "a reload during the top-up keeps the key in sessionStorage: back on Detail, the next join sends it"; "a FAILED top-up shows G4; Try again is a new top-up with a new key, and the join keeps its own"; "still PENDING after the last poll: the note, and the button only checks the order — never a second one (review M1)"; "the pending order turns PAID: Check again joins with the first key, no second order or telebirr sheet"; "a reload keeps the pending order: …"; "the balance covers the fee by the time of the tap (a late PAID): A4 again with the same key, no order"; `use-topup.test.ts`; `pending-topup.test.ts`; `preset.test.ts` | `mock.log`: the re-join's key equals the first; one `POST /wallet/topups` (`amountSantim: 5000`); telebirr's `pay` got that order's payload, once; Joined only after the server's 201 |
| 4 free entry: no entry rows | `detail.test.tsx` › "a free drop has no entry stat or entry row and reads Join drop · Free (design-spec §8.5)"; `join.test.tsx` › "A4 for a free drop has no entry or balance row and reads Join drop · Free (design-spec §8.5)"; `FeeTable.test.tsx` › "without an entry fee there is no entry row, and the totals are the bids alone (design-spec §8.5)" | `entryFeeSantim: 0` → no "Entry fee" text, no "ETB 0"; "Join drop · Free" on the bar and in A4 |
| scope: invalidation | `join.test.tsx` › "a join's 201 refetches the wallet, the drop and the lists; afterwards the bar reads Go to waiting room"; "200 ALREADY_JOINED (another device joined) is joined too: the same refetches, and nothing more is charged"; "the answer shows at once: the refetches after it never hold the button (review Q1)" | `invalidateQueries` with `["wallet"]`, `["drops"]`, `["drop", id]` for 201 and 200; the bar's link from the refetched `isRegistered` |
| scope: opens at / G5 / postponed / ended | `detail.test.tsx` › "before registrationOpensAt: when joining opens, and nothing to tap"; "a live drop shows G5: Watch live goes to the live room, See upcoming drops to Home"; "a JOIN_CLOSED answer (the drop started meanwhile) shows G5 instead of the sheet"; "postponed: no priced button — the note, See upcoming drops, and Postponed in the top bar (plan gate G2)"; "an ended drop goes to its result"; `cta.test.ts`; `home.test.tsx` › "a postponed drop reads Postponed and See details — …" | the bar's text, no POST in `mock.log`; hrefs |
| scope: share | `detail.test.tsx` › "uses the Web Share API with the server's text and url"; "without it (Android's WebView), copies the text and link and says Link copied"; "a cancelled share sheet says nothing; a share that can't happen says so"; "a link that isn't https is never shared or copied: the share failed (review SEC1)" | `navigator.share` / `clipboard.writeText` called with the share answer |
| scope: Joined + SMS | `join.test.tsx` › "says when it starts, lists the reminders from /me; the SMS switch PATCHes smsReminders with a key and shows the server's value"; "the switch shows the saved value until the server answers (busy meanwhile)"; "a failed SMS save says so under the switch, …"; "before /me answers, no promise to remind and no switch (review Q6)"; "with reminders off in /me, no reminder rows and no promise to remind" | `mock.log` PATCH body and key; `aria-checked` after the answer |
| scope: ON_BREAK / LIMIT | `join.test.tsx` › "ON_BREAK shows G6 without a countdown (no server clock here) and a way to the limits"; "LIMIT_REACHED_DAILY says the limit from /me and offers See my limits; MONTHLY says the monthly one" | text and links |
| scope: focus | `join.test.tsx` › "a join's answer that replaces the drop (G3) moves focus to that page, never to <body>"; "closing the Joined sheet lands on the bar's Go to waiting room …"; "closing G4 (opened after A4b's sheet went) lands on the bar's join, not <body>"; `Sheet.test.tsx` › step, `preventScroll`, `returnFocus` | `document.activeElement` |

## Risks

- **Money**: santim end to end, `formatEtb` at render only; the balance-after preview is API balance − API fee
  (shown before paying, never after); max spend from `maxSpendSantim`, running totals from core-ts; one key per join,
  kept across resends, reloads and the top-up; nothing optimistic; G3 never says "you weren't charged".
  `money-reviewer`.
- **Live/clock**: no countdown (Q1); the only time comparison is "opens at" on the phone's clock (contract request
  010), corrected by the server's answer; one shared ticker in the bar. No socket.
- **Privacy/security**: no phone numbers; `sessionStorage` holds only the join key (a UUID, not a token); the share URL
  is never an `href`; photos https/data only, no referrer. `security-reviewer` (the diff touches `sessionStorage`).
- **A11y**: sheets via `Sheet` (focus, Escape, busy lock), `busyLabel`s, the arrow hidden and spoken, a real
  `<table>` with headers, the toast in an always-mounted region, axe on every state.
- **Bundle**: Detail adds `Sheet`, `Switch`, `AmountChips`, `FeeTable`, `PhaseBadge`, `States` (already shared) and the
  top-up hook; target ≤ 15 kB over Home's 246 kB for `/drop`; figure in the report.
- **Contract**: share and top-up calls only as the contract has them; no fixture field added. `contract-keeper`.

## Out of scope

Countdowns (Q1, contract request 010); B2–B4 top-up sheets, custom amounts, the `BALANCE_CAP` message and resuming a
top-up after a WebView reload (F07); G6's countdown (needs a server offset); leaving a drop; a photo gallery; the PRD's
extra product facts (G1); an automatic resend after a 503 (C7); the 0.5.0 sync.

## Sub-tasks

None (plan gate G4: one PR).

## Steps

1. `packages/api` drop/share queries (+ test).
2. `packages/ui`: `FeeTable`, `ActionBar`, `ProductPhoto`, icons, `DropCard` `details` (stories, tests, README).
3. `packages/i18n`: keys (en, am), `useFormatNumber`.
4. Pure helpers test-first: `cta.ts`, `preset.ts`, `join-key.ts`.
5. Detail screen and read states, share (tests first for CTA states and free entry).
6. Join: `useJoin`, A4, Joined + SMS, G3/G5/G6, 429 (tests first: double tap, lost answer, 429, key).
7. Top-up stub and A4b, G4 (tests first: same key after top-up).
8. Home POSTPONED card; route, `routes.ts`; e2e states; look at every PNG.
9. Docs: features README, frontend-patterns, contract request 012, F07 spec note.
