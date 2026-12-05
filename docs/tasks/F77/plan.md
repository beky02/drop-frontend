# F77 plan: V3 Home, part 1

auto-approved (chain mode, lane A; the PM's message of 5 Dec 2026: "less testing", one review pass, the full verify only
at the end).

## Understanding
Home takes V3's look everywhere except the hero (F78) and the signed-in top (F80). A guest gets V3's guest Home: the top
bar with a language chip and Sign in, a hero slot with nothing in it yet, Sign up free, the links and ticks rows, "Live &
coming up" (one short card, then row cards), the new winner cards, the final card and the footer. A signed-in player keeps
today's header, Get started and Your drops, and gets the same cards under "Starting soon" and the new winner cards. Every
part comes from the reads Home already makes (`/drops?status=live|upcoming`, `/winners`, `/me`, `/me/drops`, `/wallet`,
`/config` through the config gate, and the live slots). What the contract can't give yet (the bell, kits, polls, launch
mode, a guest's live clock, Telegram) is left out, never faked.

## Doc conflicts and decisions
Settled by a higher source (no question needed):
- **D1, price on the row card's Join** (CLAUDE.md rule 7 over the board): the board's row pill says "Join". Ours says
  "Join · ETB 10", or "Join · Free" for a free drop, as every chargeable button does. The pill grows to fit, and the
  counter wraps under it when needed.
- **D2, no "Delivery booked" pill** (contract 0.13.30, request 022 B, privacy): `Winner.deliveryStatus` is DELIVERED or
  null. We show "Delivered" or nothing.
- **D3, phase chip copy:** the board's "Hot · back to 1:00" is drawn copy. The kit's PhaseLabel says "Hot · resets to
  1:00" (V2, both languages). We keep V2's (FRONTEND §5.5: undrawn and V2 details follow V2's copy).
- **D4, day words:** the board's "Tonight" and "Tonight, 8:00 PM". The app's date line says "Today, 8:00 PM" (V2,
  05-design-system §7.8). The row tile's day tag uses the same word: Today, Tomorrow, or the short weekday.

Decisions inside V3's rules (`docs/v3/plan.md`; recorded for the PM):
- **D5, the hero slot:** F77 renders the guest Home as the handoff's "0 slides" case: the hero is hidden and the button
  row stays (FRONTEND §3.1). `HeroSlot` is the one place F78 fills. It sits between the header and Sign up free, so
  nothing below moves when the slides come.
- **D6, no bottom nav for a guest on Home, and Home draws the guest header:** the guest board has no nav (FRONTEND §2
  lists none; §4 lists it for signed in only). The footer and "See all" links lead on. The bottom nav stays on Home for a
  signed-in player, and on every other tab for everyone. While the session is still starting, the shell shows today's
  plain header and nav. The guest look comes only once the session is settled as anonymous (no flash for a signed-in
  player). Then the shell draws no header and Home draws the guest's own (the shell's AppHeader with the kit's
  GuestActions), so no other route's first load carries it (the 290 kB gate).
- **D7, the final card without the sign-in methods:** `finalSub` ("…with telebirr, Telegram or your number…") and the "One
  tap · telebirr or Telegram" feature promise sign-ins that phase 1 doesn't offer (`flags.telebirrLogin` off; Telegram is
  Q8, the owner's call). The card keeps the tag, the headline, "No password" and "Nothing hidden", the live pill and Sign
  up free. The PM can add the two lines back once the owner decides on Telegram (no code change but the two keys).
- **D8, "N bidding":** the live card's and the final pill's count is the drop's `registeredCount`, the players in the live
  drop (the lobby's once followed, else the list's). The board shows the same number for the same drop.
- **D9, a guest's live card:** no ticket for a guest (B21a), so no clock bar. The card shows the LIVE pill and "N bidding ·
  Live now" (Q1). It never shows "–:––" pretending to be a clock.
- **D10, the counter (§5.4):** 3 boxes, days·hrs·min from 1 day out, else hrs·min·sec, two digits each. Built from core-ts
  `remainingMs` and `countdownParts` with the live slots' server offset (the pong's) on the shared ticker, as V2's
  StartCountdown.
  - **Open point: guest offset, phone clock until drop-backend names an allowed source.** The PM's note (5 Dec) asked for
    X-Server-Time, but the contract forbids an offset from `/config` or a shared anonymous answer, which is every read a
    guest's Home makes. The PM chose the contract. drop-backend's answer: 0.13.41 rewords the rule (a token-less shared
    answer may be used, never `/config`); the switch to the `/drops` or `/winners` answer's X-Server-Time is F83, once
    0.13.41 syncs.
  - **No LIVE from a clock alone** (the PM, 5 Dec): at 0 a signed-in card follows its drop and shows LIVE (and its
    button the socket's status) once the socket says it runs ("starting", the upcoming pill and line, until then). A
    guest's card stays upcoming until its row's status says LIVE.
- **D11, ended (§5.5):** a live drop past its deadline before `closed` ("LIVE past deadlineAt = result coming", the
  contract's DropStatus) shows "Drop ended · result coming" (V2 `home.mEnded`) with no button. An end from the socket or
  the cache (AWARDED, NO_WINNER, CANCELLED) takes the card out, as today (F75b: settled and cancelled leave the list).
- **D12, live and joined:** "Back to the live drop" (V2 copy, `meSmartButton.outbid`, Amharic pasted from it) → the room.
  A row card has no room for that label beside its counter: a joined row (upcoming or live) shows the green ✓ circle,
  named by its action ("You're in · waiting room" or "Back to the live drop"), as the board's joined row (review S3).
- **D13, guest taps:**
  - Join → today's sign-in route `/welcome/?next=<the drop's join>` until F79's sheet merges. One helper,
    `home/sign-in-href.ts`, so F79's switch is one line.
  - Sign in → `/welcome/`.
  - Sign up free → `/welcome/`.
  - The card body → the drop detail. A winner card → its result.
- **D14, the list (§2.6 and §4.6):** live first, then soonest (the lists' own orders), 3 cards: a short card, then two row
  cards. Then "See all N drops", where N is every drop still to play in both lists. A signed-in player's "Starting soon"
  uses the same rule, so a live drop stays on the signed-in Home until F80's Next up.
- **D15, the "Max ETB 168" tick:** reads `/config` `defaultDrop.maxSpendSantim` (the config gate's query, so no new
  request). Without an answer the tick is left out, never a literal.
- **D16, removed:** the stories row, and V2's "Live now" section, which becomes the list's first card. Today's Get started
  and Your drops stay for the signed-in player until F80.
- **D17, "1 drop live now" with more drops:** the English plural ("2 drops live now") is the same line's ICU plural. Amharic
  keeps one form, as its noun does after a number. Flagged for the PM.

- **D18, the 290 kB gate** (measured against main e74d9f05: `/` 288.83, `/drop` 289.60, `/drop/live` 289.82 kB):
  - only Home loads Home's code: the guest header, the new icons (`home/icons.tsx`) and the day word (`home/day-word.ts`).
    The kit's shared icons module and kit Button are unchanged; the cards' buttons are Home's own links;
  - the glow and the headline marker are inline styles over the V3 tokens, not utilities in the stylesheet every route
    loads;
  - Get started (first visit only) and the guest's final card and footer (below the cards and winners) are their own
    chunks. A lazy chunk that shares a module with another route's first load splits that route's chunks (tried with the
    winners: the avatar and mask pushed the live room over), so only those two go lazy;
  - the winner card's photo is the kit's Photo: `next/image`, with the export's unoptimized images, only added code.

Files outside `owns:` (the e2e that walks the old Home; for the PM, lane B's F79 owns the sign-in e2e):
- `e2e/api-calls.spec.ts`: the signed-out cold start waits for Sign in (no guest nav, D6); budgets unchanged.
- `e2e/back.spec.ts`: Home → story → Close walks as a guest (the story's link is the guest's links row now).
- `e2e/live-demo.spec.ts`: the one list ("Starting soon") and "They tapped last".
- `e2e/live-backend.smoke.ts`: "They tapped last" and the first-winners card.
- `e2e/legal.spec.ts` (F79's): the sheet's Terms and Privacy looked up inside the sheet (the guest Home's footer has its
  own).

## Design
- **Data:**
  - the lists: `dropsQuery(api, "live" | "upcoming")` with `useSelectJoined` (unchanged);
  - the winners: `useWinners` (unchanged);
  - the defaults: `useDefaultDrop` (the `/config` query the config gate already holds);
  - the live view: `useFollowedDrop` (lobby `registeredCount` and `phase`, `remainingMs`, `status`, `end`) and
    `useEndedInCache`.
  - No new query keys, no new reads.
- **Cards** (`features/home/home-card.tsx`): `HomeCard({ drop, shape: "short" | "row", guest, priority, listSettled })`.
  - It resolves the state: upcoming, joined or not; live, joined or not; ended; guest.
  - It resolves the action: from `cardAction(drop)` for a signed-in player; for a guest, a soft link to sign-in with `next`
    = the join href.
  - The short and row layouts share the parts (stage, pills, counter, players line).
  - `SmallCard` (Your drops) is built for F80 and not placed yet.
- **packages/ui:**
  - tokens: `--c-mint-soft`, `--c-mint-soft-line`, `--ring-soft`, `--e-card-v3`, `--r-card-v3`, `--glow-mint` (utilities
    `bg-mint-soft`, `inset-shadow-ring-soft`, `shadow-card-v3`, `rounded-v3-card`);
  - kit `CounterBoxes` (the 3 boxes) and `GuestActions` (the language chip and the Sign in pill);
  - AppHeader's `actions` slot; `lineIcon` exported for a feature's own icons.
- **The shell:** for a settled guest on Home, no header and no bottom nav (D6); Home draws the guest header (language
  chip → `useChangeLocale`, local for a guest; Sign in → `/welcome/`).
- **Amounts:** each card's from its drop's `entryFeeSantim` (`formatEtb`), the tick's from `defaultDrop.maxSpendSantim`,
  the winner's from `winnerSpentSantim` and `referencePriceSantim`. No literal.
- **i18n (home namespace, both languages, Amharic pasted from `strings/am.json` by script):**
  - the header: `signIn`, `langL` (the chip's short name, "አማ" or "EN", is each language in its own script, a
    constant as A1's toggle's, not copy);
  - `cta`, `how`, `freePractice`, `tick1`, `tick2` (`{max}`), `tick3`, `liveUp`;
  - the winners: `noWinT`, `noWinB`;
  - the final card: `tag`, `finalA`, `finalB`, `f2`, `f2s`, `f3`, `f3s`, `livePill` (`{drops}`, `{count}`);
  - the footer: `howT`, `fair`, `help`, `terms`, `privacy`, `foot`;
  - the cards: `bidding` (`{count}`), `liveClock`, `youreIn`, `backLive`;
  - `winners` becomes "They tapped last" (`guestHome.winners`).

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V3 Guest home | `/` signed out | guest: short live card (no clock), rows, winners, final card, footer | `presetLocale(SIGNED_OUT)` | home-guest |
| V3 Guest home | `/` signed out | guest, lower half (winners, final card, footer) | the same, scrolled | home-guest-lower |
| V3 Guest home | `/` signed out | no winners: "Our first winners will show here" | db winners emptied | home-guest-nowinners |
| V3 Guest home | `/` signed out | no drops (V2 empty state) | db drops emptied | home-guest-empty |
| V3 Home | `/` signed in | Starting soon: short live card (clock, phase), rows (Join · fee, ✓ joined) | the mock user + the fake live lobby | home-returning-soon |
| V3 Home | `/` signed in | upcoming joined short card ("You're in · waiting room") | the live drop removed, LG TV joined | home-soon-joined (added after review D2/S6) |
| V3 Home | `/` signed in | first visit (today's Get started) and the cards | today's `first` | home-first |
| V3 Home | `/` signed in | winners with Delivered | today's `winner-delivered` | home-winner-delivered |
| V3 Home | `/` | loading, error, offline | today's states | home-loading / -error / -offline |

The ended and live-joined states are unit-tested (the mock's clock doesn't reach a deadline in a screenshot run).

## Files
- `packages/ui/tokens.css`, `styles.css`, `src/tokens.test.ts`, `src/contrast.test.ts`: the V3 tokens.
- `packages/ui/src/kit/counter-boxes/CounterBoxes.tsx` (+ test), `kit/index.ts`: the 3-box counter.
- `packages/ui/src/kit/app-header/AppHeader.tsx` (+ test), `GuestActions.tsx`: the `actions` slot, the guest's chip and
  Sign in pill.
- `packages/ui/src/kit/icons.tsx`: `lineIcon` exported (the helper, unchanged).
- `packages/i18n/src/messages/home/en.json`, `am.json`: the V3 keys.
- `apps/miniapp/src/shell/app-shell.tsx` (+ test): no header and no nav for a guest on Home (D6).
- `apps/miniapp/src/features/home/`:
  - `home-screen.tsx`: guest vs signed in; `signed-in-home.tsx`; `shows-get-started.ts` (Get started's lazy split);
  - `drop-list.tsx`: the list rules;
  - `home-card.tsx`, `card-parts.tsx`, `day-word.ts`, `icons.tsx`: the cards;
  - `small-card.tsx`: built for F80;
  - `guest-header.tsx`, `guest-home.tsx`, `guest-lower.tsx`, `guest-lower-lazy.tsx`, `final-card.tsx`,
    `home-footer.tsx`: the guest Home;
  - `sign-in-href.ts`;
  - `winner-card.tsx`, `winners-strip.tsx`: V3 look and the no-winners card;
  - the tests;
  - remove `stories-row.tsx`.
- `e2e/home.spec.ts`: the V3 states and AC4 (guest Join); `e2e/live-demo.spec.ts`, `e2e/live-backend.smoke.ts`: the one
  list and "They tapped last".

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `e2e/home.spec.ts` `home-*-{en,am}` with `checkScreen()` | the boards' parts at 360 × 800, no clipped Amharic |
| 2 | `CounterBoxes.test.tsx` "switches to hrs · min · sec under one day", "ticks", "days · hrs · min from one day out" | the §5.4 rule |
| 2 | `home-screen.test.tsx` "Home cards": "the counter … on the server's clock …, ticking each second", "at 0 an upcoming card turns into its live version" | tick and turn on the offset |
| 2 | `home-screen.test.tsx` "Home cards": live, live joined, upcoming, upcoming joined, ended; "Home, guest": the guest's live card | every §5.5 state the data gives |
| 2 | `home-screen.test.tsx` "guest buttons are soft: Sign up free is the only strong button" | soft guest buttons |
| 2 | `home-screen.test.tsx` "the Max tick reads /config's defaultDrop", "no /config answer: no Max tick" | D15 |
| 3 | `e2e/api-calls.spec.ts` "(a) cold start → Home, signed in" and "signed out" (F75's per-endpoint budgets, unchanged) | the same reads as main |
| 4 | `e2e/home.spec.ts` "AC4: guest Join → sign-in → that drop's join" | the way back |
| 5 | `pnpm verify` | the gate and the 290 kB route budget |

## Risks
- **Money:** every amount comes from the drop or `/config`; the soft guest buttons show the same price. The money-reviewer
  checks it.
- **Live and clock:** the counter and the turn at 0. Server offset from the slots; the button follows the socket's status
  only. The live-clock-reviewer checks it.
- **Privacy:** the winner's mask only from the API, else "Verified · number hidden" (MaskedPhone, unchanged).
- **Bundle:** Home's route under 290 kB; the cards replace V2's DropCard on Home (Drops keeps it), so the growth is small.
- **Accessibility:** buttons ≥ 48 px (the row pill 48 px tall, not the board's 42). The counter is a `timer`, never
  announced. Amharic ≥ 13 px.

## Out of scope
- The hero (F78).
- The greeting, Next up, Get started's V3 look and placing Your drops (F80).
- The sign-in sheet (F79).
- Kits, big cards, polls, the bell, launch mode, a guest's clock and Telegram (backend first).
- `/drops` and the V2 pages.
- Analytics.

## Sub-tasks
None (size L, one area).
