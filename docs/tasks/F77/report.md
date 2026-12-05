# F77 report: V3 Home, part 1

## Review brief
- **Foundations (packages/ui):**
  - the V3 tokens: the soft guest button's tint and line, the one card style's radius and shadow, the mint glow;
  - kit `CounterBoxes` (3 boxes, §5.4);
  - kit `GuestActions` (the language chip and Sign in);
  - AppHeader's `actions` slot.
- **The cards (features/home):**
  - `home-card.tsx` and `card-parts.tsx`: the short and row cards in every state today's data gives (upcoming, joined,
    live, live joined, ended, guest), from `cardAction` and the live slots;
  - `drop-list.tsx`: live first, three cards, See all N;
  - `small-card.tsx`: built for F80, not placed.
- **The guest Home:** `guest-header.tsx`, `guest-home.tsx`, `final-card.tsx`, `home-footer.tsx`; the winners'
  first-winners card.
- **The shell:** no header and no bottom nav for a settled guest on Home; Home draws the guest header.
- **Where the risk is:**
  - money: every amount from the drop or `/config` `defaultDrop`;
  - live: the counter on the server offset, the turn to live at 0, the button following the socket's status;
  - the size gate: the lazy splits, plan D18.
- **Decisions:** plan D1–D18, auto-approved (chain mode). None needed the owner. D7 (the final card without the Telegram
  lines) and D17 (the live pill's plural) are flagged for the PM.
- **Not done:** the hero (F78), the signed-in top (F80), kits, polls, the bell, launch mode, a guest's clock (backend
  first), the sign-in sheet (F79).

## Automated gate
| check | result | command |
|---|---|---|
| unit (home, shell, ui, i18n) | PASS | `pnpm vitest run …` |
| `pnpm check` | PASS (run 4) | `pnpm check` |
| build | PASS | `pnpm build` |
| size-limit | PASS before F79: `/` **284.58** (main 288.83), `/drop` 289.56 (289.60), `/drop/live` 289.79 (289.82); `/drop/wait` 285.17 (+0.69), `/drop/result` 282.66 (+0.67), `/drop/bids` 278.81 (+0.65): they carry the whole `home` namespace. With F79 in (run 4): `/` **285.73** (F79's main 289.32), `/drop` 289.37, `/drop/live` 289.59, `/drop/wait` 284.97, `/me` 286.82 | `pnpm size` |
| area e2e | PASS (home, shell, acceptance, api-calls, back, connection-screens, auth) after the fixes in the table below | `playwright test --project=static …` |
| final `pnpm verify`, attempt 1 (21883e8b + docs, main 8884a914 in) | FAIL in `pnpm check`: 192 unit tests in 13 files outside F77's area (topup kept-order, room, drop-detail, room-bid, join, share, practice…), timeouts and screens not yet drawn. It ran beside lane B's F79 smoke (load average 25–28). drop-detail alone: 65/65. Re-run on the combined branch once F79 is in main | `pnpm verify` |
| final `pnpm verify`, run 2 (main 2f032193 with F79 merged in, e53f7315) | FAIL in `pnpm check`: one unit test, `me-refetch.test.tsx` "reads it again on a return…" (2 reads, not 1: timing under the full suite; it renders a probe, not Home). Alone: 3/3 passes | `pnpm verify` |
| final `pnpm verify`, run 3 | FAIL in `pnpm check`'s key check: `home.result` read by no code (with F79 in). Removed (05d3f5c1) | `pnpm verify` |
| final `pnpm verify`, run 4 (05d3f5c1) | check PASS (unit mini-app 2,269, api 1,759, ui 507, live 268…), build PASS, size PASS, e2e live **106 passed**, static **1,039 passed, 2 failed**: F79's `legal.spec.ts` "on the sign-in sheet" (en, am) found two "Terms" links, the sheet's and the guest Home's new footer (strict mode). Fixed by scoping the lookup to the sheet; `legal.spec.ts` alone: **18 passed**. The dev project (not reached by the chain) alone: **2 passed**. No fifth full run (the PM: the owner's "less testing") | `pnpm verify`; `playwright test --project=static e2e/legal.spec.ts`; `E2E_DEV=1 playwright test --project=dev` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | (screens below) | `e2e/home.spec.ts` `home-*-{en,am}` with `checkScreen()` |
| 2 | PASS | `CounterBoxes.test.tsx` (7); `home-screen.test.tsx` "Home cards" (8), "Home, guest" (7); `small-card.test.tsx`; `guest-header.test.tsx` |
| 3 | PASS | `e2e/api-calls.spec.ts` (a) signed in / signed out: F75's per-endpoint budgets, unchanged, green |
| 4 | PASS | `e2e/home.spec.ts` "F77 AC4: a guest's Join → sign-in → back to that drop's join sheet" (the tapped LG card's code in `next` and the final URL) |
| 5 | (at the end) | `pnpm verify` |

## Tests proven
- `CounterBoxes` "switches to hrs · min · sec under one day": the switch at `days > 1` → 2 failed.
- "the counter: hrs · min · sec on the server's clock": the offset replaced by 0 → failed.
- "at 0 a signed-in card follows its drop and shows LIVE once the socket says it runs": the turn's effect disabled →
  failed.
- "at 0 with the socket silent: no LIVE from the clock alone": `running` forced true → failed.
- "at 0 a guest's card stays upcoming until its row says LIVE": the guest allowed to turn at 0 → failed.
- "ended: … Drop ended · result coming": `resultComing` forced false → failed.
- "guest buttons are soft": the guest's Join given the strong look → failed.
- "a guest's live card: … no clock": the clock bar shown for a guest → failed.

## Screens
`e2e/screenshots/home-<state>-{en,am}.png`, 360 × 800, each through `checkScreen()` (the final verify re-shoots every one).

| frame | state | am | en | matches? |
|---|---|---|---|---|
| V3 Guest home | guest (header, Sign up free, links, ticks, live short card with no clock, rows) | ✓ | ✓ | yes; hero empty (F78); D1, D4, D9 |
| V3 Guest home | guest-lower (winners, final card, footer) | ✓ | ✓ | yes; D2, D7; design D5's drop mark and arrow, D8's header band: follow-ups |
| V3 Guest home | guest-nowinners ("Our first winners will show here") | ✓ | ✓ | yes |
| V3 Guest home | guest-empty (V2's empty state) | ✓ | ✓ | yes (FRONTEND §9) |
| V3 Home | returning, returning-leading (Starting soon: live joined short card) | ✓ | ✓ | yes; D3, D12; the greeting and Next up are F80's |
| V3 Home | returning-soon, returning-winners | ✓ | ✓ | yes |
| V3 Home | soon-joined (upcoming joined short card) | ✓ | ✓ | yes |
| V3 Home | first, first-folded (V2's Get started until F80) | ✓ | ✓ | the cards V3; Get started V2 by design |
| V3 Home | winner-delivered, moved | ✓ | ✓ | yes |
| V2 states kept | loading, slow, error, offline, winners-failed, mine-failed, empty | ✓ | ✓ | as main |

## Review findings
One pass: spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 / design D1 | spec, design | MAJOR / BLOCKER | home-guest-lower timed out on `getByRole("contentinfo")`: a `<footer>` in `<main>` has no landmark | fixed: the e2e and the unit test find `main footer`; both screens shot (fa4b634e…17031e43) |
| design D2 / S6 | design, spec | BLOCKER / MINOR | the upcoming joined short card had no screen | fixed: `home-soon-joined-{en,am}` (17031e43) |
| L1 | live-clock | MAJOR | a drop in a fresh live list and a cached upcoming one gave two cards and a count one too high | fixed: `merged()` (the live copy wins), count from it; test "a drop in both lists…", proven |
| L2 | live-clock | MAJOR | a silence after 0:00 turned "result coming" back into a live card with a priced Join | fixed: the passed deadline held, keyed by it (as use-overdue.ts); test "ended, then the socket goes silent…", proven |
| Q1 | quality | MAJOR | the lazy chunks had no error boundary: a failed chunk would take Home down | fixed: `LazyPart` (renders nothing on a failed chunk); `lazy-part.test.tsx` |
| S2 / L6 / Q4 | spec, live-clock, quality | MINOR | the "starting" card drew the live bar | fixed: the upcoming bar at 00·00·00 until the socket says it runs; asserted |
| L3 | live-clock | MINOR | the socket's status without the lobby's `joinOpen` (a pause) | fixed |
| L5 / Q2 | live-clock, quality | MINOR | the turn at 0 was latched from one clock reading | fixed: worked out from the ticker with `useNowSelect` (a postpone or a later offset moves it) |
| Q3 | quality | MINOR | every upcoming card re-rendered each tick | fixed for upcoming cards (`StartCounter` leaf); the live card's whole render stays (as V2's live card with its slot): follow-up |
| Q6, M2, M3 | quality, money | MINOR | loose counts and amounts in tests | fixed: exact "Join live · ETB 10", a guest's "Join · Free", "1,284 bidding", the pill's count, two cards |
| Q7 | quality | MINOR | the shell test didn't check the signed-in Home has no guest chip | fixed (the held-session no-flash case: follow-up) |
| Q8 | quality | MINOR | a re-export from the lazy module could pull it back into the first load | fixed: removed; tests import `shows-get-started` |
| Q9, L8 | quality, live-clock | MINOR | CounterBoxes vs CountdownBoxes; a wrong memo comment | fixed: doc notes, comment |
| design D3, D4, D5, D6, D7, D9 | design | MINOR | the live bar's layout, the headline break, the sparkle, the winner's spent chip on the person row, the ticks in one line, a filled play | fixed (the bar centred; English still wraps the phase chip at 360) |
| S8 | spec | MINOR | AC4 didn't prove the way back was to the tapped drop | fixed: the LG card's code in `next` and the final URL |
| S3 | spec | MINOR | the live joined row shows only the ✓ circle | recorded in plan D12 |
| S4 | spec | MINOR | e2e files outside `owns` | listed in the plan |
| S5 | spec | MINOR | README row still `todo` | rejected: lane mode, the PM owns the README table |
| S7, M1 | spec, money | MINOR | the "Max ETB 168" tick claims one cap for every drop | rejected: the owner's 5 Dec call (via the PM): lines about drops in general read `/config` `defaultDrop`; per-card max waits for `DropSummary.maxSpendSantim` |
| L4 | live-clock | MINOR | "result coming" can flash for a second before a last-second reset's tick | follow-up (as use-overdue.ts and the contract word it) |
| L7 | live-clock | MINOR | a guest's card at 00·00·00 waits for the lists' next read | follow-up (with F83's offset) |
| Q5 | quality | MINOR | the end rule copied from Drops' card | follow-up (a shared hook in features/drops, outside F77's `owns`) |
| design D8 | design | MINOR | the guest header's white band (the board: page colour) | follow-up |
| design D5 (drop mark, trailing arrow) | design | MINOR | the final card's drop mark and "Sign up free →" | follow-up (the kit Button's icon leads) |

Not re-reviewed: the fixes above (one pass, the owner's "less testing").

## Gaps
- A guest's counters run on the phone's clock (plan D10's open point): contract 0.13.38 forbids an offset from a shared
  anonymous answer. 0.13.41 allows the token-less `/drops` or `/winners` answer's X-Server-Time: F83, once it syncs.
- The ended state ("Drop ended · result coming") and the turn to live at 0 are unit-tested; no screenshot (the mock's
  clock doesn't reach a deadline during a screens run).
- A guest's language choice is local (no session): it isn't saved anywhere but the device (as A1's toggle).

## Follow-ups
- L4: hold "result coming" until the lobby's 0:00 `joinOpen: false` tick (or a grace past the tick cadence).
- L7: a guest's card at 0 waits for the lists' next read; with F83's offset, a spread re-read at 0.
- Q3: the live card's tick in a leaf (as V2's `LiveCardClock`).
- Q5: one shared "followed card" hook for Home's and Drops' end rule, with a Home test for a socket end (no `/drops`
  read).
- Q7: a shell test with a held session start (plain header and nav, then none for a settled guest).
- Design: the guest header on the page colour; the final card's drop mark and trailing arrow.
- F79 switches `home/sign-in-href.ts` to the sign-in sheet (`?sheet=signin&reason=…&next=…`): one place.
- `/drop/wait`, `/drop/result` and `/drop/bids` load the whole `home` namespace for one or two keys: `only(home, […])` in
  `lib/page-messages.ts` would take back about 0.7 kB each (F73's pattern).
- The final card's sub-line and "One tap · telebirr or Telegram" wait for the owner's Telegram call (D7).

## Contract requests
None (no new reads; the missing parts wait for drop-backend's Q1–Q8, `docs/tasks/F77/v3-map.md`).
