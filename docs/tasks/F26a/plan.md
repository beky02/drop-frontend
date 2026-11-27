# F26a — plan (Home)

**Auto-approved** (chain mode, lane A, 27 Nov 2026). Split from F26 (~5.5 h, past the 4 h line): F26a Home, F26b Drops.
Sources: F26 and F26a specs; `docs/design/design-spec.md` §2; 04-screens B1; 05-design-system; the boards V2Home /
V2HomeFirst (read into `scratchpad/f26-boards.md`, kept below where it matters); contract 0.13.4; money-copy.md.

**Waits on F25** (lane B, in its final verify): `/config` query, `GET /drops` read to the last page, list fixtures with
`code`, `joinOpen`, `product.category`, `phases[].kind`, `Me.onboarding` in the mock user, and `?code=` links.
Steps 1–3 run before it; steps 4–6 after `git merge main` once F25 is on main.

## Understanding
Home is the first V2 screen: what is live and what starts soon as DropCards with live lobby clocks, the player's own
drops one tap away, three story tiles and the latest winners, inside the F24 shell. A first-time player also sees a
Get started card they can fold or hide for good (a server write). Every amount on it comes from the API in santim;
nobody who hasn't paid sees a room, only the lobby view (clock, phase, counts). The live clocks are bounded: at most 10
subscriptions per connection, opened as cards come into view and closed when they leave or the page hides. V1 Home
and its tests go.

## Doc conflicts and decisions
Asked (PM message, 27 Nov) and **answered by the owner** (money-copy, main `eaefb77`, 27 Nov):
- **Q1 `home.mOut`** "Outbid · bid back ETB {fee}" **approved**: the outbid mini card says it with
  `mine.nextFeeSantim` (formatEtb); with no next fee (no bid left) "Outbid" alone (`home.mOutbid`).
- **Q2** "1 of 1 done" while practice is hidden: **kept** (F35 makes it 1 of 2).
- **Q3** `dropCard.phaseLast` "Last call · resets to {time}" **approved**: the kit's chip already words LAST that way.
  `dropCard.moved` / `movedOpen` **approved**: a postponed card (F25's `postponedFromStartAt`) says "Moved to {when}"
  (joined: `moved`, else `movedOpen`), added to `dropCard` after F25.
- **Q4 e2e list scenarios:** Home needs none (existing scenarios, `__dropMocks.db` edits, `holdRequests`).
- **Q5 owns additions** (PM, 27 Nov): page-messages `/` and `/drops` rows, `e2e/shell.spec.ts`, `v1-files.txt`'s
  features/home lines: OK (one-line conflicts with F27 resolved at merge). F26 may own a new
  `mocks/areas/drops/list-scenarios.ts` + its `scenarios.ts` lines after F25 merges (Home needs none; F26b may).
- **Q6 panel** (PM): spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer,
  contract-keeper; no security-reviewer (AC6 and checkScreen's phone rule cover the masks).
- **Q7 `defaultDrop`** — **the owner, 27 Nov:** F25 is right; the app never reads `defaultDrop`. Option (b): WalletChip's
  amber `low` = the balance can't cover the cheapest entry fee among the open drops the app has loaded, and F26b's
  `drops.sub` `{entry}` is that same fee; none loaded → no `low`, no `{entry}` line. One selector,
  `features/drops/cheapest-fee.ts` (open = scheduled or live, `joinOpen` not false, not joined already); the shell
  reads the lists from the cache (`enabled: false`), never fetching them.

Decided here (the order of truth: design-spec §2 > 05-design-system and the kit > boards; the contract for data):
- **D1 Lists on Home:** every live card (AC4's 14 live drops need them), the first **2** upcoming (as the board), the
  badges show the full counts, "See all N drops" with N = live + upcoming totals.
- **D2 No data, no line:** upcoming cards show players only. "Bids ETB 2–40" needs a ladder `DropSummary` doesn't
  have, and `dropCard.bidRange` isn't approved money copy. Live cards show players and bids (`bidCount`).
- **D3 Winner card:** no Delivered / Delivery booked pill (the contract's `Winner` has no delivery field). The
  spent pill keeps the board's crown + amount with a visible-to-readers "Won for" (`home.wonFor`, the wording of
  the existing `result.wonFor`); "Prize worth ETB …" only when `referencePriceSantim` is set.
- **D4 Kit wins on sizes** (reviewed in F24a): card radius 16 (board 24), the secondary button 48 px / r14 (board
  52 / 16), ChecklistCard without the icon tile and progress bar, kit avatar colours, the white sticky header.
- **D5 Kit changes F26a needs** (lane A's kit; F25 and F27 don't touch these):
  - `DropCard`: `cta` optional (a paused drop, `joinOpen` false, not joined: no CTA, the card still opens Detail);
    `prizeSantim` nullable (`referencePriceSantim` is nullable: the prize column goes).
  - `ClockPanel`: `phaseKind` optional (no phase chip): a live card with no lobby value yet (signed out: no ticket
    before B21; or before its first message) shows "Live clock –:––" without a chip.
  - `AppHeader`: the logo's mark (F24b D9): a 34 px indigo tile with the mint drop and clock hand, then the wordmark.
- **D6 Date words:** "Today, 8:00 PM" / "Tomorrow, …" / weekday from `useDateLine` and `useFormatDate` (Addis time).
  The board's "Tonight" (en) vs "ዛሬ" (am) has no rule: "Today" in both.
- **D7 Stories:** all three rings indigo (the board's grey third ring reads as "seen"; nothing tracks that yet).
- **D8 Home h1:** the AppHeader shows the wordmark (no h1) on Home, so Home has a visually hidden h1
  (`common.navHome` "Home"); `routes.ts` `/` row: task F26a, frames V2Home + V2HomeFirst, headingKey `common.navHome`
  (Home becomes a V2 route: checkScreen's best-practice rules apply).
- **D9 Offset for upcoming countdowns:** REST has no server time. Live cards use `LiveDrop.remainingMs` (the pong
  offset). Upcoming countdowns use the offset a followed drop last saw (kept in the screen's slots, review L3); phone
  time only before any drop is followed.
- **D10 "Leading"** (spec, not on the board): `home.mLead` "You're leading", from `mine.isLeader` (server data, not
  optimistic), green like "You're in"; am from `liveRoom`'s existing line.
- **D11 Errors:** the lists' first load failing: NETWORK → the offline G-state, else GenericError, with retry and a
  polite announcement (F04 A8); a failed winners or Your drops read hides only that section; `navigator.onLine`
  false → the kit's offline Banner above the content.
- **D12 Hide the checklist:** one key per "Don't show on Home" action, kept while the outcome is unknown (the
  rate-limit retry and the error line's Try again reuse it) and dropped after a definite refusal (review Q6); the card
  goes on the server's 200 (`/me` invalidated after, not awaited); a network failure keeps the card with an error
  line; a 403 CONSENT_REQUIRED asks for consent again (the app-wide rule, F02c → A1), nothing saved.
- **D13 Contract drift:** drop-backend is on 0.13.5 (B16a demo money); F25's branch carries that sync. F26a builds on
  whatever F25 merges.

## Design
**Data** (TanStack Query; nothing server-owned in zustand, ADR-F11):
- Lists: F25's `dropsQuery(api, "live"|"upcoming", signedIn)` read to the last page (after F25). Hooks in
  `features/home/use-home.ts`: `useHomeLists(deps)`.
- Me: `meQuery` (shared with the shell): `onboarding.{dropJoined, checklistHidden}`.
- Your drops: new `myDropsQuery(api, "active")` in `queries/me.ts`, key `["myDrops", tab]` (user-scoped), first page
  only (Home shows ≤ 20; "See all ›" → `/me/drops`). Only with a session.
- Winners: new `winnersQuery(api)` in `queries/winners.ts`, public: key `["winners", "", false]`, root in
  `spectatorRoots`, fetched as a spectator (`asSpectator`) so a hand-over keeps it; F31 adds `q` and paging.
- Hide the checklist: `preferencesMutation` options in `queries/me.ts` (PATCH `/me/preferences`
  `{homeChecklistHidden: true}`, `Idempotency-Key`), used by `useHideChecklist` (key in a ref until success).
- WalletChip low: `features/drops/cheapest-fee.ts` (the owner, Q7): the balance under the cheapest open drop the app
  has loaded, read from the cache; never `defaultDrop`; not while the balance is hidden.
- `queries.test.ts`: rows for `myDrops` and `winners`.

**Mocks** (`packages/api/src/mocks/areas/`):
- `winners/` (now): fixtures from the sample's AWARDED drops plus two more (one with `winnerPhoneMask`, one
  without), newest `closedAt` first; handler serves them.
- `me/` (after F25): `/me/drops?tab=active` built from `db.myDrops` × `db.drops` (live outbid with
  `nextFeeSantim`, leading, joined upcoming); `PATCH /me/preferences` copies `homeChecklistHidden` and sets
  `me.onboarding.checklistHidden`.

**Live cards** (`features/drops/live-slots.ts`, `live-card.tsx`):
- A slot store: cards in view ask for a slot by drop id (IntersectionObserver, rootMargin one screen); at most 10
  granted on the connection (Your drops' live row and the live cards share a drop's channel and slot); a card
  leaving view or `document.hidden` releases it. A granted card reads `useLiveDrop(dropId)`, else `useLiveDrop(null)`.
- The card's clock: `ClockPanel size="card"` with `live.remainingMs(now)` from the one shared ticker
  (`useNow()`), `phaseKind` from `lobby.phase.kind` (room: the snapshot's phase kind); red in FINAL and LAST only
  (the kit's `isFinalPhase`). Released: the last value, frozen. Never had one: "–:––", no chip.
- Upcoming: `CountdownBoxes` to `startAt` with D9's offset.

**Cards** (`features/drops/drop-card-action.ts`, AC3), from `isRegistered`, `joinOpen` and the status:
| drop | joined | CTA (key) | CTA → | card → |
|---|---|---|---|---|
| LIVE | yes | Enter live drop (`dropCard.enterLive`) | `/drop/live?code=` | `/drop?code=` |
| LIVE | no, `joinOpen` | Join live · fee (`dropCard.joinLive`) | `/drop?code=…&sheet=join` | `/drop?code=` |
| SCHEDULED | yes | You're in · waiting room (`dropCard.inSoon`) | `/drop/wait?code=` | `/drop?code=` |
| SCHEDULED | no, `joinOpen` | Join · fee (`dropCard.join`) | `/drop?code=…&sheet=join` | `/drop?code=` |
| any | no, `joinOpen` false | none | — | `/drop?code=` |
Fee = the drop's own `entryFeeSantim` through `formatEtb`. Links through F25's code-link helper.

**Home screen** (`features/home/home-screen.tsx`), top to bottom (board §2/§3; paper page, 16 px sides, 12 px top):
1. visually hidden h1 (D8);
2. first visit (`onboarding.dropJoined` false and `checklistHidden` false): `GetStarted` (kit ChecklistCard; step 1
   done with `home.gs1`/`gs1s`; `home.gsDone` "1 of 1 done"; fold in a zustand UI store `features/home/home-ui.ts`,
   not persisted; footer "Don't show on Home");
3. returning: "Your drops" (18/24) + "See all ›" → `/me/drops`; a sideways strip of MiniDropCards (badge: the live
   pill + clock or the day word + time; state line: outbid (amber) · leading (green) · in (green)); hidden when the
   list is empty or its read failed;
4. Stories row: 3 tiles (64 px ring, indigo-tint disc, 24 px icon, 12/13 px label) → `/story?id=how|prices|claim`;
5. "Live now" + red count badge + "See all ›" → `/drops`; every live DropCard;
6. "Starting soon" + indigo-tint count badge + "See all ›"; the first 2 upcoming cards; "See all N drops" (kit
   secondary Button) → `/drops`;
7. "Recent winners" + "See all ›" → `/winners`; a sideways strip of winner cards (256 px; image, product, prize
   worth, Avatar, handle, MaskedPhone, the Won-for pill) → `/drop/result?code=`; hidden on failure or empty.
States: loading (Skeleton cards + `useSlow` note), no drops (EmptyState with the end-card copy `drops.endTitle` /
`endSub`), error (D11), offline banner.

**Copy** (`home` additive; `drops` gets the end-card keys F26b reuses): `home.h1`? no: `common.navHome`.
`home.gsTitle gsDone gsFold gsHide gs1 gs1s yours seeAll mIn mOutbid mLead st1 st2 st3 liveNow soon allDrops winners
wonFor prizeWorthLine`; `drops.endTitle endSub`. en from the handoff (`docs/handoff/i18n/en.json`), am likewise;
`gs1`/`gs1s`/`gsDone` from money-copy §11 (am keeps `TODO(am-review)`). Money lines used: `dropCard.join`,
`joinLive` (existing, approved), `home.gsDone`/`gs1`/`gs1s` (approved), "Won for" (`result.wonFor`'s approved
wording), `home.mOut` only if Q1 is approved.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2HomeFirst | `/` | first visit (Get started open) | db `me.onboarding = {dropJoined: false, checklistHidden: false}` | home-first |
| V2HomeFirst | `/` | first visit, folded | click the fold | home-first-folded |
| V2Home | `/` | returning, Your drops: live outbid, leading, joined upcoming | default mock user (F25 fixtures + my drops) | home-returning |
| V2Home | `/` | no drops | db `drops = {}` | home-empty |
| V2Home | `/` | loading | `holdRequests(page, "/drops")` | home-loading |
| V2Home | `/` | the slow note | held past `SLOW_MS` | home-slow |
| V2Home | `/` | error | `drops:FORBIDDEN` | home-error |
| V2Home | `/` | offline | `drops:NETWORK` + `context.setOffline` | home-offline |
| V2Home | `/` | winners read failed (section hidden) | `winners:NETWORK` | home-winners-failed |
| V2Home | `/` | Your drops read failed (section hidden) | `myDrops:NETWORK` | home-mine-failed |
Each in en and am at 360×800, ending in `checkScreen()`; waits for product images and the WalletChip first (F20e's
load-race lesson).

## Files
- `apps/miniapp/app/page.tsx`: V2 Home + `LiveDemoSlot`.
- `apps/miniapp/src/features/home/`: `home-screen.tsx` (rewritten), `get-started.tsx`, `your-drops.tsx`,
  `stories-row.tsx`, `section-header.tsx`, `recent-winners.tsx` (rewritten), `winner-card.tsx`, `home-ui.ts`,
  `use-home.ts` (rewritten), tests (`home-screen.test.tsx`, `home-checklist.test.tsx`, `recent-winners.test.tsx`,
  `your-drops.test.tsx`); delete `card-action.ts`, `home.test.tsx`; keep `use-slow.ts` (+ test).
- `apps/miniapp/src/features/drops/`: `drop-card-action.ts` (+ test), `live-slots.ts`, `live-card.tsx`,
  `drop-card.tsx` (the wired kit DropCard), `live-cards.test.tsx`.
- `apps/miniapp/src/routes.ts` (`/` row), `src/lib/page-messages.ts` (`/` row: home, dropCard, drops),
  `src/shell/app-shell.tsx` (`balanceLow`).
- `packages/api/src/queries/winners.ts`, `queries/me.ts`, `queries.test.ts`; `mocks/areas/winners/*`;
  `mocks/areas/me/*` (after F25).
- `packages/ui/src/kit/drop-card/*`, `clock-panel/*`, `app-header/*` (D5) with their tests; `packages/ui/src/v1-files.txt`.
- `packages/i18n/src/messages/home/{en,am}.json`, `drops/{en,am}.json`.
- `e2e/home.spec.ts` (rewritten), `e2e/home.ts` (deleted), `e2e/shell.spec.ts` (settle helper inline).
- **Outside owns, needed by the V1 Home removal:** `e2e/live-demo.spec.ts` (its journey opens V1 Home's tabs and
  cards), `e2e/smoke.spec.ts:60` (the 404 page's way home lands on Home's new h1). Both one-place changes.
- `packages/ui/src/kit/clock-panel/*` is added to owns for D5.
- Built names (step 3): `features/home/home-data.ts` (the V2 hooks; V1's `use-home.ts` goes with V1 Home),
  `winners-strip.tsx` (V1's `recent-winners.tsx` goes), `home-ui.ts`, `section-header.tsx`, `stories-row.tsx`,
  `winner-card.tsx`, `get-started.tsx`, `your-drops.tsx`; `features/drops/live-slots.tsx`, `live-clock.tsx`.
- **V1 files that stay for now:** `features/home/card-action.ts` (the V1 result screen, F29's, imports it: it goes
  when F29 rewrites that screen; AC9 notes it) and `use-home.ts` (until `acting-as.test.tsx`'s "every write hook"
  row moves from V1's drop alerts to the hide-checklist write, after F25's `areas/me`). `home.test.tsx` and
  `recent-winners.tsx` are deleted.
- `apps/miniapp/src/test/live-room.tsx` (outside owns): the same opt-in `mocked` as `bootApp`.
- `packages/i18n/src/messages/dropCard/*`: the approved `moved` / `movedOpen` lines (Q3).
- `e2e/live-backend.smoke.ts`: F26a's real-backend flow (each screen task from F25 adds its own, README).
- `docs/contract-requests/021-my-drop-row-image.md`, `022-winner-delivery-status.md` (review C4, C7).
- **After F25's merge (e2e on its fixtures):** `packages/api/src/mocks/browser-support.ts` (+ test): the browser mock
  serves the card and row photo sizes (`imageMedium`, `imageSmall`) F25's fixtures carry, which the cards show (they
  failed to load: a console error in every checkScreen); `e2e/check-screen.spec.ts`: `/` is a V2 route now;
  `packages/ui/src/kit/mini-drop-card/**`: the state line wraps to two lines rather than cut its amount ("Outbid ·
  bid back E…" at 216 px).
- **Outside owns, found while building:** `apps/miniapp/src/test/app.ts` (an opt-in `mocked` boot: tests of what
  drop-backend hasn't built yet reach the mock instead of the live-mode gate; default unchanged) and
  `packages/ui/src/kit/index.ts` (exports the kit's `safePhoto` for the winner card's API photo).

## Acceptance criteria → tests
| AC | Test | How |
|---|---|---|
| 1 | `e2e/home.spec.ts` › each row of Screens and states, en + am, `checkScreen()` | real browser |
| 2 | `home-checklist.test.tsx`: one PATCH with `{homeChecklistHidden: true}` and one key; the key reused on the retry; the card stays until the 200, goes after; 429 retried with the same key; 403 CONSENT_REQUIRED / NETWORK keep it with the error line | MSW log |
| 3 | `drop-card-action.test.ts`: the table above, label + href per state; the fee from `entryFeeSantim` (a drop at ETB 20 says ETB 20) | unit |
| 4 | `live-cards.test.tsx` (fake live): 14 live drops → ≤ 10 subs on the connection (room subs counted); scroll one out → unsub; `visibilitychange` hidden → all unsub; the 11th never subs, no `TOO_MANY_SUBSCRIPTIONS`; the panel red only in FINAL and LAST | fake WS |
| 5 | `e2e/home.spec.ts` › the live card's clock matches `deadlineAt − serverNow` within 1 s with the fake live server's skewed offset | real browser |
| 6 | `recent-winners.test.tsx`: the mask only with `winnerPhoneMask`, else "Verified · number hidden"; checkScreen's full-number check on every Home screen | unit + e2e |
| 9 | `rg` over `apps/ e2e/` for the V1 Home files; `pnpm size` for `/` in report.md | command |

## Risks
- **Money:** every fee from the drop (`entryFeeSantim`) or config, through `formatEtb`; the outbid fee from
  `mine.nextFeeSantim` only if Q1 approves the line; WalletChip low compares with the cheapest open drop loaded (Q7).
- **Live:** the 10-per-connection cap is the app's only guard (`client.ts` only logs the refusal); slots release on
  unmount, view exit and page hide; no per-card timers (one `useNow`). Signed out: no lobby before B21 → "–:––".
- **Clock skew:** upcoming countdowns use phone time when nothing is followed (D9).
- **Privacy:** winners show `winnerPhoneMask` only; checkScreen's full-number check on every state.
- **Bundle:** `/` now loads the live client and more kit: budget < 290 KB (today `/` 259.39).
- **Cross-lane:** `page-messages.ts` and `v1-files.txt` are touched by F27 too (one-line conflicts); `home/*.json`
  is changed by adding only (F27–F29 read V1 keys from it).

## Out of scope
F26's Out list; the Drops tab (F26b); the Delivered pill; "Bids ETB 2–40"; a "seen" state for stories; the WalletChip "+" (topup
off); real-backend runs of Home's B21–B23 parts (only the drop list, once F25's `pnpm smoke` is on main).

## Sub-tasks
None further (F26b is the other half).

## Steps
1. Before F25: `winnersQuery` + mocks + `recent-winners` / winner card (AC6); `myDropsQuery` + `preferencesMutation`
   (types, `queries.test.ts`).
2. Before F25: kit D5 (DropCard, ClockPanel, AppHeader logo) with tests.
3. Before F25: `live-slots` + `live-card` (AC4) with fake live; Home's UI pieces (section header, stories, Get
   started, Your drops strip) with tests.
4. After F25 (merge main): `areas/me` handlers; `drop-card-action` with code links (AC3); `useHideChecklist` (AC2);
   the Home screen; WalletChip low; routes and page messages.
5. Delete V1 Home; `e2e/home.spec.ts` (AC1, AC5); fix `live-demo.spec.ts`, `smoke.spec.ts`, `shell.spec.ts`.
6. Gate, report, panel, fixes, merge main, final verify under the lock.
