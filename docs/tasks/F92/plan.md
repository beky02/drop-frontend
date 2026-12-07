# F92 plan — the All drops page, Version B

**auto-approved** (chain mode, `/task F92 auto`, 8 Dec 2026). No conflict needs the owner: the money lines are the owner's
board's own (F90's precedent, below).

## Understanding
The Drops tab (`/drops`) becomes the owner's Version B (7 Dec): only what needs action now gets a big card (live drops,
then drops starting later today), and the rest of the week (tomorrow to day 6, Addis time) shows as two-per-row photo
tiles with no button. Just ended shows the first 3 winners, then the "New drops every Monday" end card. One strong
button on the page: the first live card's Join (a guest's is Sign up free). It is built on 0.13.45's reads only (the
two shared `/drops` lists, `/me/drops`, `/winners`, `/config` `defaultDrop`), with no interval read; socket lifecycle
events move cards between sections through the rows the live store already patches.

## Doc conflicts and decisions
Sources: the spec's "Decided" (wins over the handover), the boards in `docs/tasks/F92/design/`, CLAUDE.md, the lead's
scope brief (8 Dec). design-spec §2 corrections that apply: §2.2 (48 px targets inside drawn 40 px pills), §2.7
(lobby view only, no room for someone not joined), §2.12 (no phone mask unless opted in: Version B shows none).

- **D1 The page draws its own header.** The board's 64 px header ("Drops" 26 px, the ● N LIVE pill, bell + wallet or the
  dark Sign in pill) scrolls away; the shell's AppHeader is 56 px, sticky and has no pill. The shell draws no header on
  `/drops` (as Home's guest header, F77 D6), and the page's own header reuses the shell's account data
  (`useShellAccount`), the kit's `WalletChip` and the bell's look. `app-shell.tsx` (outside `owns`, one condition) and
  its test change. Before the session settles the header shows the title and the pill only.
- **D2 The reads are Home's.** `dropsQuery(api, "live" | "upcoming")` unchanged (it already follows `cursor` to the end,
  cap 200): one shared key each, so Home → Drops reads nothing while Home's are fresh (lead: a new paged or `kind=` key
  would add reads and break `b-tabs`). Day 6 is cut on the client at Addis midnight. "Refetch on return past ~60 s" is
  `DROPS_STALE_MS` (60 s) with the app's focus/remount rule: no new code, no interval.
- **D3 Sections (pure, `week.ts`).** Day index = Addis calendar days from the server's now (0 today). Live now:
  LIVE/PAUSED by the drop's effective status, most `registeredCount` first (the row's count, so cards don't reorder on
  every lobby tick). Today: SCHEDULED with day ≤ 0 (a past start not yet live is today's, "Starting…"), by start.
  Later: days 1–6, by start; past 8 drops, one section per day. Past day 6: not shown. "Tonight" when every Today drop
  starts at 17:00 Addis or later, else "Today".
- **D4 Following (signed in only).** Live and Today big cards follow their drop through the screen's live slots (near the
  screen, at most 10, Live first by order on screen). Following a Today drop before its start is what makes AC6 work
  without a read at the shared moment: `started` (joined, or the lobby sub of a SCHEDULED drop: ws-events' `lobby`
  description says lifecycle messages still reach a lobby sub, and an unasked `lobby` LIVE follows) reaches the live
  client, whose `onDropChanged` → `markDropChanged` → `patchRows` writes `status` into the cached rows; the page sections
  from the rows, so the card, the LIVE pill and the chip counts move together (lead risk). `closed`/`cancelled` write an
  ended status (the row leaves: `stillToPlay`), `postponed` writes `startAt`/`postponedFromStartAt` (re-sectioned).
  For the one gap the store can't see (a sub opened after the start: its first message isn't a change), each followed
  card reports the socket's status into a page-level "heard" map (`heard-status.ts`), which wins over the row's.
  Tiles never follow. Guests have no socket (tickets need a session): their Today card counts down on the shared lists'
  `X-Server-Time` offset and stays on "Starting…" until the row says LIVE (the next read on return) — the PM's call, not
  a bug (lead fix 2).
- **D5 Server time.** `useHomeOffset()` (the pong's, else the shared lists' `X-Server-Time`), and the page puts the list
  sampler on its API client (`watchListClock`) so a cold start on `/drops` has it too. Never `/config`.
- **D6 Chips (`week.ts`).** All · Kits · each product category present (PHONE, TV, APPLIANCE; by count, then that order)
  · Joined (signed in only). Counts over the week's loaded drops (live + days 0–6). A chip at 0 is left out. Kits'
  categories (GAMING, BARBER…) have no chip of their own (the board: kits under Kits), nor OTHER/AIRTIME. URL:
  `?type=kit|phone|tv|appliance|joined`, read with `useSearchParams` in `<Suspense>`; a tap `router.replace`s (no
  history entry). An unknown type is All; a known type with no drop in view is the empty-chip state.
- **D7 Trust line.** `useDefaultDrop` (the boot's `/config` read, shared). Shown only when the drops in view (every
  section, after the chip) are at least one and every one has `entryFeeSantim === defaultDrop.entryFeeSantim` and
  `maxSpendSantim === defaultDrop.maxSpendSantim`, the fee above 0 (as Home's kits sub-line). Otherwise hidden. Each
  card keeps its own price.
- **D8 Copy.** The board's lines, en and am copied by script from `V3DropsB.dc.html`. Money lines: the trust line is new
  — **approved as the owner's board** (F90's precedent: money-copy §14 "approved (the owner's board, 7 Dec 2026; copied by
  script)"); a §15 goes into `docs/v2/money-copy.md` (outside `owns`). The buttons reuse approved keys
  (`dropCard.join`, `joinLive`, `inSoon`, `home.backLive`, `home.joinFree`); Just ended's amount is the bare
  `winnerSpentSantim` with the existing `home.wonFor` read out (no new money line). Lines the board doesn't draw (empty
  states, Starting…, the per-day heading, Appliances) are written here and go to the native review.
- **D9 Guests.** Join, Sign in, Sign up free and the end card open the sign-in sheet over this page (`?sheet=signin`, F79's
  host on every route) with `reason=join` and `next` = the drop's join (cardAction's href, unchanged: the spec's
  "drop-card-action's routing stays") or `reason=general`. Every guest Join is soft; no clock, ✓, Joined chip or bell.
- **D10 Buttons.** Signed in: the first live card's Join strong (mint), every other Join soft (the board's SOFT); joined:
  Today "You're in · waiting room" (green), Live "Back to the live drop" (Home's). A free drop reads "Join · Free".
- **D11 Just ended.** `winnersQuery` (Home's key) enabled only on All; first 3 rows; avatar (kit `Avatar` with the
  trophy badge), product, "Won by {handle} · {n} players" (count by Home's launch-mode rule, hidden when it says so),
  the spent amount in green. Row → `/drop/result?code=`; "All winners ›" → `/winners/`. Empty or failed: no section.
- **D12 States.** Loading: 1 big card + 4 tile skeletons (`aria-busy`). Error: the app's G-state (`GenericError`, body
  "Couldn't load drops.", Try again) — the handover's one-line "Couldn't load drops · Try again" drawn as the app's
  error state (deviation, consistent with every tab). Offline: the offline G-state without data, today's banner over a
  loaded list. Empty chip: "No kits this week" (or Joined/type wording) + "See all drops". Nothing in the week:
  "No drops scheduled yet", then Just ended and the end card.
- **D13 Sticky headings.** CSS `position: sticky; top: 0` on each section heading (the header and chips scroll away); a
  1 px sentinel above it with an IntersectionObserver sets `data-pinned`, which adds the hairline and shadow.
- **D14 Lazy.** Photos `loading="lazy"` (the first live card's eager); tiles past the first 4 get `content-visibility:
  auto` with an intrinsic size (inline style, set after hydration: no inline style in the exported HTML, CSP).
- **D15 Postponed.** A moved drop's card says `dropCard.moved` / `movedOpen` (the owner, 27 Nov) in place of its time on
  a big card, and under the tile's prize; the smoke's postpone step reads it.
- **Assumptions:** live kits use the same live card (with the kit tag and items line); a LIVE drop past its deadline
  shows "Drop ended · result coming" with no button (Home's rule); the per-day heading is the day word (Tomorrow, Sat…:
  Home's `useDayWord`) with that day's count; the Today caption in am is the Ethiopian date alone (the board), in en both
  (`dateSub` + `dateBoth`, as `useAddisDate`'s days).

## Design
- **Reads → hooks:** `dropsQuery` live/upcoming with `useSelectJoined` (F64's "joined" from `/me/drops`, `useJoined`,
  never for guests) → `features/drops/drops-screen.tsx`. `winnersQuery` via `useWinners`-like hook (enabled on All).
  `useDefaultDrop` (config). No new query key, no MSW handler change; e2e sets the mock db.
- **Live:** `useFollowedDrop(id, { listSettled, ended })` and `useCardClock` (live-clock.tsx) for the live clock and
  phase (`cardPhase`), `live.status`, `live.end`, `live.lobby.registeredCount`; `useLiveSlots` for the 10 slots.
- **Pure (`week.ts`):** `addisDayIndex`, `weekOf` (merged, still to play, effective status, day ≤ 6), `sections`,
  `tonightWord`, `chipsOf`, `inView`, `trustShown`, `typeFrom`/`typeParam`.
- **Components (features/drops):** `drops-header.tsx` (title, LIVE pill → scroll to Live now, bell/wallet, Sign in, guest
  strip), `big-card.tsx` (Live and Today), `week-tile.tsx`, `just-ended.tsx`, `section-heading.tsx` (sticky),
  `end-card.tsx` (restyled, guest → sign-in), `heard-status.ts`, `drops-screen.tsx`.
- **Removed:** V2's `drop-card.tsx`, `drops-ui.ts`, `live-cards.test.tsx`, and `drops-filter.ts`'s filter functions
  (`isRunning` and `merged` stay: Home, Me, Wallet use them).
- **Money shown:** each card's `entryFeeSantim` on its button; the trust line's `defaultDrop` figures; prizes
  `referencePriceSantim`; Just ended's `winnerSpentSantim`. All `formatEtb` at render.
- **Error codes:** a list's NETWORK → offline G-state, anything else → `GenericError`; `/winners` failing hides Just ended.
- **i18n:** `drops` namespace rewritten (V2 keys no longer read removed, `endTitle`/`endSub` kept for Home);
  `PAGE_MESSAGES.drops` = `drops`, `dropCard`, and only the `home` keys read (`only()`).

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| Final · B · signed in | /drops | all (live, tonight joined, later 4 with kits, just ended) | mock db + fake live lobby; drop times from the real clock in Addis days (the fake live server's pong sets the app's server time, so the page clock can't be pinned) | drops-all-{en,am} |
| Final · B · guest | /drops | guest | signed out (outside telebirr) | drops-guest-{en,am} |
| Final · B · Kits | /drops?type=kit | kits | chip tap | drops-kits-{en,am} |
| Final · B · scrolled | /drops | scrolled (Later heading pinned) | scroll | drops-scrolled-{en,am} |
| scope 9 | /drops | loading | held `/drops` | drops-loading-{en,am} |
| scope 9 | /drops | error | `drops:FORBIDDEN` | drops-error-{en,am} |
| scope 9 | /drops | offline (no data), offline banner | `drops:NETWORK`; offline after load | drops-offline-…, drops-offline-banner-… |
| scope 9 | /drops?type=kit | empty chip | no kits in db | drops-empty-chip-{en,am} |
| scope 9 | /drops | nothing scheduled | no live/upcoming drops | drops-nothing-{en,am} |
| scope 6 | /drops | later split per day (> 8) | 10 later drops | drops-days-{en,am} |
| scope 5 | /drops | Today (not Tonight), Starting… | a drop at 0 | drops-today-{en,am} |

## Files
- `apps/miniapp/app/drops/page.tsx` — the screen in `<Suspense>` (useSearchParams).
- `apps/miniapp/src/features/drops/week.ts` + `week.test.ts` — the pure rules (AC2–AC4).
- `apps/miniapp/src/features/drops/drops-screen.tsx` + `drops-screen.test.tsx` — rewritten.
- `apps/miniapp/src/features/drops/drops-header.tsx`, `big-card.tsx`, `week-tile.tsx`, `just-ended.tsx`,
  `section-heading.tsx`, `heard-status.ts`, `end-card.tsx` (+ component tests).
- `apps/miniapp/src/features/drops/drop-card.tsx`, `drops-ui.ts`, `live-cards.test.tsx` — deleted;
  `drops-filter.ts` + test — trimmed to `isRunning`, `merged`.
- `packages/i18n/src/messages/drops/{en,am}.json` — Version B keys.
- `apps/miniapp/src/shell/app-shell.tsx` + `app-shell.test.tsx` — **outside owns**: no shell header on `/drops` (D1).
- `docs/v2/money-copy.md` — **outside owns**: §15, the board's trust line (D8).
- `apps/miniapp/src/features/home/home-card.tsx` — **outside owns**: Home's live-card state moved into an exported
  `useLiveCard` hook (no behaviour change), and `StartsBar`, `LiveBar`, `EndedLine`, `StartCounter`, `useStartReached`
  exported, so the Drops big card shares them instead of a copy.
- `apps/miniapp/src/features/drops/live-clock.tsx` — `useFollowedDrop` takes `follow` (guests: no slot) and
  `lifecycleOnly` (a Today card's SCHEDULED drop, `FollowOptions.lifecycleOnly`: no snapshot wait).
- `packages/i18n/src/messages/wallet/{en,am}.json` — **outside owns**: the dead V1 key `wallet.today` ("Spent today")
  removed; it passed the key check only through V2's Drops filter's `"today"` literal, which F92 deletes.
- `e2e/drops.spec.ts` — rewritten: every state, en/am, guest, AC5, AC6 (fake live `started`).
- `e2e/api-calls.spec.ts` — the Drops tab's journeys (AC7).
- `e2e/live-backend.smoke.ts` — the Drops tab's steps: F52's Starting soon step becomes F92's week step (Today and Later
  this week list the next seven Addis days' upcoming drops by start), and F54's postpone step finds the card page-wide.
- `e2e/shell.spec.ts` — **outside owns**: `shell-drops-*` finds the Drops tab's own header (in the page, so not a banner
  landmark: plan D1) instead of the shell's banner.
- `apps/miniapp/src/config/use-default-drop.ts` — **outside owns**, comment only (review): it names the Drops tab's
  trust line and Home among the places that read `defaultDrop`.
- `e2e/live-build.spec.ts` — only if a new read needs a stub (none expected: same reads as V2 + `/winners`, stubbed).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | e2e/drops.spec.ts "drops-<state>-<locale>" ×11 states × en/am, each `checkScreen()`; "the chips stay on one line…", "the big cards' buttons stay on one line…" | boards matched, every scope-9 state |
| 2 | week.test.ts "shows when every drop in view has the default figures", "hides on a mixed view: one drop's entry or max differs", "hides with no drop in view, no answer, or a free default", "judges only the drops the chip shows"; drops-screen.test.tsx "every drop on /config's defaultDrop…", "one drop on other terms…", "per chip…" | the hide rule, mixed case |
| 3 | week.test.ts "puts live drops first by bidders, then today and later by start", "ends day 6 at Addis midnight…", "keeps a start already passed but not live yet in today (Starting…)", "says Tonight…" / "says Today…", "keeps one section up to 8 drops", "splits 9 drops by Addis day, in day order" | pure rules with server time injected |
| 4 | week.test.ts "counts the loaded week…", "leaves out Joined without a session, and every chip at 0", "filters every section by the chip", "reads the URL's type…"; drops-screen.test.tsx "the chips: counts over the week, 0s left out; a tap replaces the URL's ?type=…", "?type=kit: the kits alone…", "All, then Kits: Just ended goes…", "an empty chip: in its own place…" | counts, zero chips, URL, session |
| 5 | e2e/drops.spec.ts "guest: no clock, no ✓, no Joined chip, no bell; Join opens the sign-in sheet over this page" + "signed in: Live now's Join strong and alone; every other Join soft; ✓ and You're in; no bell" | both views |
| 6 | e2e/drops.spec.ts "a started event moves the Tonight card to Live now with no /drops read (AC6)" (fake live server); drops-screen.test.tsx "started: …", "a Tonight card whose socket first answers LIVE…", "closed: …", "cancelled: …", "postponed: …" | no reload, no refetch |
| 7 | e2e/api-calls.spec.ts "(o) cold start on Drops, signed in / signed out / with the Kits chip in the URL" + the existing "(j) Drops left open 2 min while visible: no request" | one live + one upcoming read, /me/drops only signed in, /winners only on All, no interval |
| 8 | `pnpm size` | /drops < 300 KB |
| 9 | `pnpm smoke` Drops steps against local drop-backend | real backend |
| 10 | `pnpm verify` | the gate |

## Risks
- **Money:** the trust line hides on any mismatch in view (per chip too); buttons show each drop's own fee; spent is the
  server's (entry included); no arithmetic on money. money-reviewer.
- **Live/clock:** every countdown through core-ts with `useHomeOffset`; the one shared ticker; at most 10 slots; no read
  on a start or an end (rows patched by the store; lists only marked stale with `refetchType: "none"`). live-clock-reviewer.
- **Privacy:** no phone mask on Just ended; handles only.
- **A11y:** chips `aria-pressed` (kit); tile labels read name, prize, day and time; clocks `aria-live="off"`, phase changes
  announced by `PhaseLabel`'s own rule; the blinking dots `motion-safe:` only; 48 px targets.
- **Bundle:** V2's card code goes; the new sections reuse Home's card parts. Size checked at the lean gate (300 KB).
- **Shared cache:** no new key (D2), so Home's budgets hold; `e2e/live-build.spec.ts` already stubs `/drops` and `/winners`.

## Out of scope
The reminder bell; a guest live clock; analytics events; the `/drops?type=` aggregate, `drops_changed` topic and reminder
endpoint; Home's "See all" links (already `/drops/`); the shell's bottom-nav dot (a shell row); F43b's stale look.

## Sub-tasks
None up front (the lead: ~4 h, allowed). If it overruns: F92b takes the per-day split, the pinned shadow and lazy tiles.
