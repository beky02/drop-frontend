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
| `pnpm check` | (filled at the end) | `pnpm check` |
| build | PASS | `pnpm build` |
| size-limit | PASS: `/` **284.58** (main 288.83), `/drop` 289.56 (289.60), `/drop/live` 289.79 (289.82); `/drop/wait` 285.17 (+0.69), `/drop/result` 282.66 (+0.67), `/drop/bids` 278.81 (+0.65): they carry the whole `home` namespace | `pnpm size` |
| area e2e | (filled below) | `playwright test --project=static e2e/home.spec.ts …` |
| final `pnpm verify` | (at the end) | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | (screens below) | `e2e/home.spec.ts` `home-*-{en,am}` with `checkScreen()` |
| 2 | PASS | `CounterBoxes.test.tsx` (7); `home-screen.test.tsx` "Home cards" (8), "Home, guest" (7); `small-card.test.tsx`; `guest-header.test.tsx` |
| 3 | (e2e) | `e2e/api-calls.spec.ts` (a) signed in / signed out: F75's per-endpoint budgets, unchanged |
| 4 | (e2e) | `e2e/home.spec.ts` "F77 AC4: a guest's Join → sign-in → back to that drop's join sheet" |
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
(filled after `pnpm screens --grep home`)

## Review findings
(after the review pass)

## Gaps
- A guest's counters run on the phone's clock (plan D10's open point): contract 0.13.38 forbids an offset from a shared
  anonymous answer. 0.13.41 allows the token-less `/drops` or `/winners` answer's X-Server-Time: F83, once it syncs.
- The ended state ("Drop ended · result coming") and the turn to live at 0 are unit-tested; no screenshot (the mock's
  clock doesn't reach a deadline during a screens run).
- A guest's language choice is local (no session): it isn't saved anywhere but the device (as A1's toggle).

## Follow-ups
- F79 switches `home/sign-in-href.ts` to the sign-in sheet (`?sheet=signin&reason=…&next=…`): one place.
- `/drop/wait`, `/drop/result` and `/drop/bids` load the whole `home` namespace for one or two keys: `only(home, […])` in
  `lib/page-messages.ts` would take back about 0.7 kB each (F73's pattern).
- The final card's sub-line and "One tap · telebirr or Telegram" wait for the owner's Telegram call (D7).

## Contract requests
None (no new reads; the missing parts wait for drop-backend's Q1–Q8, `docs/tasks/F77/v3-map.md`).
