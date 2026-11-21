# F04 — plan

Branch `task/F04-home-detail-join`, cut from `contracts/sync-0.4.0` (Phase 0: the contract was synced first, its own
commit `contracts: sync 0.4.0`, to merge before this branch). F04 is split (see **Sub-tasks**): this branch builds
**F04a** (Home); **F04b** (Detail, Join, G5) gets its own branch once F04a is merged.

**Plan gate (21 Nov 2026): approved** as written — Q1: clock times, not countdowns, until a server offset exists
(Detail's countdown is a follow-up on F05b's socket, plus a contract request for server time on REST); Q2: recent
winners derived from the Results tab, plus a contract request for consented delivery photos; the split F04a (this
branch) / F04b.

## Understanding

Home is where a user picks a drop: their balance and free bids, the three tabs (`GET /drops?status=live|upcoming|
results`), a card per drop with one button that names its price or where it goes, the recent winners and the bottom
nav, with G1 while loading, G2 when a tab is empty (with "Turn on drop alerts" → `PATCH /me/preferences`) and G3
offline. Detail (`/drop?id=`) explains one drop — product, the fee table and phases from the API, the rules — and
its sticky CTA opens the join sheets: A4 pays the entry fee with one Idempotency-Key per join, A4b tops up the
shortfall and joins again with the **same** key, the Joined sheet offers reminders and the SMS switch; G5 replaces
the CTA once joining has closed. Nothing is optimistic: the button locks until the server answers, and the balance,
"Joined" and the registered count come from refetched queries.

## Doc conflicts and decisions

**Sources that disagree — need your answer (asked at the plan gate):**

- **Q1 — No server clock outside the live socket.** CLAUDE.md rule 4 and TDD §6.3: countdowns use the server offset
  from `pong`. Home and Detail have no socket (F05b, which wires `LiveProvider` into the mini-app, is still `todo`),
  and the REST contract carries no server time (no `serverTime` field; `Date` isn't a CORS-readable header). Yet
  design-spec A3 shows "Starts in 5:14:30" and PRD S1 a live clock on Home's live cards. Proposed: **show clock
  times, not countdowns, until a server offset exists** — Home: "Starts Nov 21, 8:00 PM" on upcoming cards, a "Live"
  badge (red dot) on live ones; Detail (F04b): "Starts Nov 21, 8:00 PM" in the top bar, "Joining closes at 8:00 PM"
  as designed. Follow-up: switch Detail to a countdown on `useLiveDrop(id).serverOffsetMs` once F05b lands, or a
  contract request for a server time on REST. Alternatives: F04b waits for F05b; or a phone-clock countdown (breaks
  rule 4).
- **Q2 — Recent winners.** PRD S1 wants "real pseudonymous winners and delivery photos (consented)"; the contract has
  no winners endpoint and no delivery photo. Proposed: derive the strip from the Results tab's
  `GET /drops?status=results` (items with a `winnerHandle`: handle, product name, product photo; at most 5), and a
  contract request for consented delivery photos. Alternative: leave the strip out until the contract has it.

**Corrections and rules that apply (design-spec §8, CLAUDE.md):**

- §8.5 (F04a cards, F04b detail and sheets): the entry fee and max spend come from the API; at 0 the card reads
  "Join · Free" (`DropCard` already does) and Detail/A4 hide every entry row and say "Join drop · Free".
- Rule 9: Home shows no phone numbers; winners are handles only.
- F03c review notes: Home gets `BOTTOM_NAV_SPACE` (exported from `@drop/ui`, it isn't yet) and `next/link` as
  `BottomNav`'s `Link`; the first `DropCard` gets `priority`; a live card's badge is its own component (with Q1's
  answer it doesn't tick, so it reads no `useNow`); **a11y A6: card actions navigate, so they become links** —
  `DropCard` takes an optional `href` + `Link` and renders its action as a link styled as the button.

**Decisions (mine; say if you disagree):**

1. **Contract 0.4.0** (Phase 0 answer). Used here: `registrationOpensAt` (F04b: before it, the CTA reads "Joining
   opens at …" and nothing is sent), the optional bearer on `GET /drops` and `/drops/{id}` (with a session the items
   carry `isRegistered`; a 401 is refreshed once by the session's fetch, never shown as "no drops"), join's replay =
   the stored 201, 200 = `ALREADY_JOINED` (treated like 201), 429 `RATE_LIMITED` + `Retry-After` on join and `/me`
   writes.
2. **Home card actions** (all links): live tab → "Enter live" → `/drop/live?id=`; upcoming and `isRegistered` →
   "Joined" → `/drop/wait?id=`; upcoming otherwise → "Join · ETB 10" → `/drop?id=` (the fee is confirmed in A4 —
   nothing is charged from Home); results tab → a new `result` action "See result" → `/drop/result?id=`.
3. **Badges**: upcoming "Starts {date, time}" (Addis time zone, `use-intl` dateTime, always with the date — no
   device-clock "today" maths); live "Live" / paused "Paused"; results "Ended {date}", "Cancelled", "No winner".
4. **Tabs in the URL** (review Q1, Q2): the selected tab is `?tab=live|upcoming|results` (`router.replace`, so Back
   from a card's page or a reload after telebirr opens the same tab; read with `useSearchParams` inside a
   `<Suspense>` whose fallback is G1). Without `?tab=`: Live now, or Upcoming when Live now came back empty — decided
   once, on the first live answer, so a refetch never moves the panel. No paging on Home: the first page (20) of
   each tab; full history is the Results/Fairness pages' (F08/F10). Lists are fresh for 30 s (perf P1).
5. **Header chips** only with a session (`GET /wallet`: `balanceSantim`, `freeTokens`); outside telebirr
   (`anonymous`) Home shows the public lists only, no chips, no alerts button. The balance chip goes to `/wallet`.
   No free-bids chip at 0 (nothing to say; review S3). If `GET /wallet` fails the chips are simply absent — they are
   secondary, the lists' "Try again" doesn't retry them, and the next focus refetches them (review Q4).
6. **Query keys** in `packages/api/src/queries.ts` (shared with F04b, F07, F10): `["drops", tab, signedIn]`,
   `["wallet"]`, `["drop", id, signedIn]` (F04b); `signedIn` because a token changes the answer (`isRegistered`).
   Queries wait for the session to settle (`signed-in` or `anonymous`), so no anonymous answer is cached for a user.
7. **G2 "Turn on drop alerts"**: `PATCH /me/preferences {newDropAlerts: true}` with a new Idempotency-Key per tap
   (not chargeable; no auto-retry on NETWORK), the button busy until the answer, then `/me` is invalidated (never
   patched). The button goes once the server has alerts on — its PATCH answer (`isSuccess`) or `/me`'s
   `newDropAlerts` — and `States`' note in its place says "Drop alerts are on…" (an always-present status region that
   takes focus if the button had it; review A1, A2, D3); G2's body then stops asking for alerts
   (`states.emptyBodyNoAlerts`, D2). The action belongs to the page, so a tab switch while it runs shows it still busy
   (Q3). **429 rules** (0.4.0; review S2, also for F04b's join): resend once with the same key after `Retry-After`
   (whole seconds; 1 s when the header is missing or unreadable — it is not CORS-safelisted, contract request 010),
   only when the wait is ≤ 10 s (`RATE_LIMIT_MAX_WAIT_S`), otherwise the failure shows and the user decides; a final
   `RATE_LIMITED` keeps the action's key (`isOutcomeUnknown`, money M1). Any other failure: the note says saving
   failed. Hidden while `/me` hasn't loaded and for `anonymous`.
8. **Edge states**: G1 (`States loading`, `slow` after 3 s) while the session or the tab's first page is loading;
   G2 when a tab is empty; G3 when the tab's query failed with `NETWORK` ("Try again" refetches, busy while it
   does); any other failure → a generic error block ("Something went wrong…" + "Try again"). The recent-winners strip
   fails silently (secondary content).
9. **New copy** (en + am; Amharic drafted rather than `TODO(am)`, which would show on screen, and listed for the
   copywriter in `packages/i18n/README.md`): `home.title` "Drops", `home.startsAt`, `home.live`, `home.paused`,
   `home.endedOn`, `home.cancelled`, `home.noWinner`, `home.result`, `home.winnersTitle`, `home.alertsOn`,
   `home.alertsError`, `states.emptyBodyNoAlerts` (review D2), `common.errorTitle`, `common.errorBody`. No money copy
   is invented: prices come from existing keys.

## Design (F04a)

- **API → hooks**: `GET /drops?status=` → `dropsQuery(api, tab, signedIn)`; `GET /wallet` → `walletQuery(api)`;
  `GET /me` → the existing `meQuery`; `PATCH /me/preferences` → `useDropAlerts()` (feature hook). All through
  `unwrap()`; the app's `api` (session token, one refresh on 401).
- **MSW**: the shared mock as synced — fixtures already give a live drop (Galaxy A17), an upcoming one (LG 55" TV) and
  four results (two AWARDED with winners). Tests set state on `mock.db` (empty tabs, `entryFeeSantim: 0`,
  `isRegistered` by joining) and use `drops:NETWORK`, `preferences:RATE_LIMITED`, `preferences:NETWORK`. No new
  handler or fixture field.
- **Feature `apps/miniapp/src/features/home/`**: `home-screen.tsx` (header + chips, `HomeTabs` with the tab in the
  URL, `TabPanel` by state, `DropList`, `EmptyTab`, `GenericError`, recent winners, `BottomNav`), `use-home.ts`
  (`useHomeSession`, `useDrops`, `useWallet`, `useMe`, `useDropAlerts`), `use-slow.ts` (G1's slow note),
  `drop-badge.tsx`, `card-action.ts` (status + `isRegistered` → action + href), `recent-winners.tsx`.
- **`packages/ui`**: `DropCard` gains `href`/`Link` (link-styled action) and the `result` action; a `WinnerRow`
  (`<li>`: photo, handle, product) with story and test; `BOTTOM_NAV_SPACE` exported.
- **Route**: `app/page.tsx` renders `HomeScreen`; `?tab=` is read with `useSearchParams` inside a `<Suspense>`
  (fallback G1, which the exported HTML shows); `routes.ts` gets `headingKey: "home.title"`.
- **Error codes handled on Home**: `NETWORK` → G3; `UNKNOWN`, `FORBIDDEN`, `VALIDATION` → generic error;
  `CONSENT_REQUIRED` → A1 (the app QueryClient); `RATE_LIMITED` on the alerts PATCH → wait and resend the same key.
- **Idempotency**: only the alerts PATCH (one key per tap, reused for its 429 resend). No charge on Home.
- **ETB amounts shown**: the card's entry fee (`entryFeeSantim`, via `DropCard`), the balance chip
  (`wallet.balanceSantim`). Both formatted by `useFormatEtb()` in the components.

## Screens and states (F04a)

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| A2 | `/` | Live now tab (default) | mock as is | `home-live-{am,en}` |
| A2 | `/` | Upcoming tab | tap "Upcoming" | `home-upcoming-{am,en}` |
| A2 | `/` | Upcoming tab, the card joined | `mock.db.myDrops[lgTv]` set; tap "Upcoming" | `home-upcoming-joined-{am,en}` |
| A2 | `/` | Results tab | tap "Results" | `home-results-{am,en}` |
| A2 | `/` | Results, scrolled to the recent winners | tap "Results"; scroll to the strip | `home-results-winners-{am,en}` |
| A2 | `/` | Free-entry card ("Join · Free") | `mock.db.drops[lgTv].entryFeeSantim = 0` | `home-free-{am,en}` |
| G1 | `/` | loading | `GET /drops` held on its way out (`holdRequests`) | `home-loading-{am,en}` |
| G2 | `/` | empty, alerts off | every drop removed from `mock.db` | `home-empty-{am,en}` |
| G2 | `/` | empty, alerts on (after the PATCH) | tap "Turn on drop alerts" | `home-empty-alerts-on-{am,en}` |
| G3 | `/` | offline | `drops:NETWORK` | `home-offline-{am,en}` |
| — | `/` | generic error | `drops:FORBIDDEN` | `home-error-{am,en}` |

## Files (F04a)

- `packages/api/src/queries.ts` (+ test) — drops and wallet keys and options (`queryKeys.allDrops` for a join).
- `packages/api/src/problem.ts`, `retry.ts` (+ `retry.test.ts`) — `Retry-After` on `RATE_LIMITED` (`retryAfterS`),
  `rateLimitDelayMs` / `shouldRetryRateLimited` (added in step 4: the alerts PATCH needs the 0.4.0 429 resend, and
  F04b's join will too).
- `packages/api/src/index.ts` — export them.
- `packages/ui/src/drop-card/DropCard.tsx`, `.stories.tsx`, `.test.tsx` — `href`/`Link`, `result` action.
- `packages/ui/src/button/Button.tsx` — `buttonClass()`, the button's look for a link (added: the card link reuses it).
- `packages/ui/src/photo.ts` — `safePhoto`, shared by `DropCard` and `WinnerRow` (moved out of `DropCard`).
- `packages/ui/src/winner-row/WinnerRow.tsx`, `.stories.tsx`, `.test.tsx` — the recent-winners row.
- `packages/ui/src/index.ts` — `WinnerRow`, `CardLinkProps`, `BOTTOM_NAV_SPACE`.
- `packages/ui/src/stories.test.tsx` — the new stories in `COVERAGE`.
- `packages/ui/README.md` — DropCard and WinnerRow rows.
- `packages/i18n/src/messages/en.json`, `am.json` — the new keys (decision 9, plus `home.alertsError`); Amharic
  drafted (not `TODO(am)`, which would show on screen) and listed for the copywriter in `packages/i18n/README.md`.
- `packages/i18n/src/format.ts`, `index.ts`, `README.md` — `useFormatDate()` (dates in Addis time; added: the app
  has no direct `use-intl` dependency).
- `apps/miniapp/src/features/home/` — `home-screen.tsx` (screen, tab panel, list, empty tab, generic error),
  `use-home.ts` (`useHomeSession`, `useDrops`, `useWallet`, `useMe`, `useDropAlerts`), `card-action.ts`,
  `drop-badge.tsx`, `recent-winners.tsx`, `home.test.tsx`.
- `apps/miniapp/app/page.tsx` — Home instead of the placeholder.
- `apps/miniapp/src/routes.ts` — `headingKey` for `/` (task F04a), `/drop` is F04b.
- `apps/miniapp/src/features/README.md` — the `home/` row.
- `e2e/screens.spec.ts`, `e2e/home.ts` — the states above; `e2e/a11y.spec.ts` — axe over every Home state (review A7).
- `apps/miniapp/src/features/home/use-slow.ts` (+ test) — G1's slow note, unit-tested with fake timers (review Q10).
- `packages/ui/src/states/States.tsx` (+ test, stories) — G2's `note` slot and alerts-off body (review D2, D3, A1, A2).
- `e2e/live.spec.ts` — the live build's Home now reads `GET /drops` (public, anonymous); no backend runs in e2e, so
  the spec answers that one read as an empty backend would (added at the gate: the no-console-error check stays).
- `.claude/skills/frontend-patterns/SKILL.md` — Home as the worked query screen; 0.3.0/0.4.0 replay; 429; no
  countdown outside the live room.
- `docs/contract-requests/010-server-time-on-rest.md` (Q1), `011-recent-winners.md` (Q2).
- `docs/tasks/F04/*`, `docs/tasks/F04a/spec.md`, `docs/tasks/F04b/spec.md`, `docs/tasks/README.md`.

## Acceptance criteria → tests (F04a)

All in `apps/miniapp/src/features/home/home.test.tsx` unless named otherwise.

| AC | Test | How it proves it |
| --- | --- | --- |
| F04a-1 A2, G1, G2, G3 in am/en | `e2e/screens.spec.ts` `home-*-{am,en}` (20) | screenshots at 360 × 800, checked against design-spec §3/§4 |
| F04a-2 free entry reads "Join · Free" | "a drop with entryFeeSantim 0 reads Join · Free, never ETB 0"; `DropCard.test.tsx` "an entry of 0 is Join · Free" | `entryFeeSantim: 0` in the mock → the link's text; no "ETB 0" |
| F04a-3 each card links where its status says | "opens on Live now…", "Upcoming: Join · ETB 10 links to the drop's detail…", "a drop the user joined reads Joined and links to its waiting room", "Results: every ended drop links to its result…"; `DropCard.test.tsx` "as a link" | role `link`, the hrefs `/drop/live/?id=`, `/drop/?id=`, `/drop/wait/?id=`, `/drop/result/?id=` |
| F04a-4 alerts: one PATCH, busy until answered, gone after | "Turn on drop alerts sends one PATCH {newDropAlerts:true} with a key…", "a 429 waits Retry-After and sends the same key once more…", "a failure keeps the button and says so…", "no alerts button once alerts are on…", "outside telebirr there is no alerts button" | `mock.log`: one PATCH with the body and a UUID key, `aria-busy` until the answer, `/me` refetched after it; the 429 resend reuses the key |
| F04a-5 G3 offline and retry | "a network failure shows G3; Try again refetches the tab"; "any other failure shows the generic error with Try again" | `drops:NETWORK` → G3 → cards after "Try again"; `drops:FORBIDDEN` → generic error |
| F04a-6 chips from the server; none without a session | "show the server's balance and free bids…", "outside telebirr: the public lists only…", "signed in, the lists are fetched with the session…" | "Balance ETB 1,250.50" from `GET /wallet`; anonymous → no chips, no `/wallet` or `/me`; lists only after sign-in |
| F04a-7 recent winners | "lists the Results tab's drops that have a winner…", "is left out when no ended drop has a winner…"; `WinnerRow.test.tsx` | Abel_77 · LG 55" TV, Selam_42 · Galaxy A17 from the one results request |
| F04a-8 default tab | "an empty Live now tab opens Home on Upcoming (until the user picks a tab)" | live drops closed → Upcoming selected; a tap on Live now sticks |

## Risks

- **Money**: Home charges nothing; the only amounts are the API's entry fee and balance, formatted in components.
  `money-reviewer` still runs (spec flag).
- **Live/clock**: no countdown on Home (Q1); a stale "Live" badge is corrected by the next refetch (TanStack
  `refetchOnWindowFocus`); nothing compares times on the device.
- **Privacy/security**: handles only; photos through `DropCard`'s https-only rule; no token handling in the feature.
- **A11y**: actions as links (A6), tabs keyboard-complete (existing `Tabs`), alerts status in a polite region, G1/G3
  from `States`. axe in `pnpm verify`.
- **Bundle**: Home adds `States` (all seven, F03c note P3), `Tabs`, `DropCard`, `BottomNav`; if Home's first load
  page chunk grows past ~15 kB I split the `States` variants (it is 11.3 kB; perf P5). Figure recorded in the report.

## Out of scope

Detail, the join sheets and G5 (F04b); the waiting room, live room, results, wallet and settings screens (F06–F10:
Home links to their placeholders); paging; push/SMS delivery.

## Sub-tasks

F04 changes three surfaces with their own states (Home; Detail; the join money flow with top-up), > 1,500 lines with
tests and screens. Split at this gate:

- **F04a — Home** (this branch): A2, G1, G2, G3; F04 AC 1 for those frames, AC 4 for cards.
- **F04b — Detail, Join, G5** (next branch, after F04a): A3, A4, A4b, Joined, G5; F04 AC 1 for those, AC 2, AC 3,
  AC 4 for Detail/A4; the join's 429 resend; G3 with `retryAmountSantim` after a lost join answer; the A7 copy keys
  (balance arrow, two-amount range). Its plan settles the top-up stub against F07.

## Steps (F04a)

1. `packages/api` queries (+ test) and exports.
2. `packages/ui`: `DropCard` link + `result`, `WinnerRow`, `BOTTOM_NAV_SPACE` (stories, tests, README).
3. i18n keys (en, am).
4. Home feature: hooks, screen, tests (test first for the alerts PATCH and the card actions).
5. Route, `routes.ts`, e2e screens; look at every PNG.
6. Docs: features README, frontend-patterns, contract request.
