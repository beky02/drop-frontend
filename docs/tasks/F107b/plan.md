# F107b plan — the desktop You're in pop-up, and "Connecting…" before the first pong

**Auto-approved** (chain mode, lane A; the PM's answers 1–5 in the spec are the gate answers). Lead's scope: L, ~3–3.5 h,
one task (clean cut if it runs long: Answered 5 as part 2).

## Understanding
From 1024 px a pay join of an upcoming drop no longer lands on the phone page `/drop/joined` in the 480 px column: the
pop-up that took the payment shows the boards' "You're in!" step over the drop page instead (check, title, "<name> ·
<when>", today's reminder line, the chip "Paid ETB X · balance ETB Y" with the join answer's numbers, Go to the waiting
room, Back to drops). It is a URL state of the drop page (`/drop?code=…&sheet=joined`), so a reload, Back/Forward and a
direct `/drop/joined` link at desktop width all land on the drop page with the pop-up, never the phone page. The money
rules of today's You're in page (the answer's numbers, a fresh balance read after a possibly replayed answer, nothing
before the 201) move into one hook both pages use. Separately, the waiting room's countdown, phone and desktop, shows a
quiet "Connecting…" in the clock's place until the socket's first pong gives the server offset, instead of "–:––" / "––".

## Doc conflicts and decisions
- **D1 URL state** `?sheet=joined` on `/drop` (a sheet like `join`, `prices`, `share`; lib/back's `pushSheet`): on the join
  sheet's entry the 201 *replaces* it (`pushSheet` switches sheets in place), else pushes it. ✕, Escape and the backdrop
  close it as today's sheets do (`closeSheet`: Back to the drop page). Below 1024 px (or after a desktop chunk failed)
  `?sheet=joined` draws nothing: the phone flow never makes it, and the phone keeps `/drop/joined`.
- **D2 `/drop/joined` at ≥ 1024 px** (Answered 4): `router.replace` to `/drop?code=…&sheet=joined` once the width is known
  (the desktop skeleton meanwhile, by CSS, as Detail's loading; the phone's markup never draws at desktop width). The
  route joins `DESKTOP_PAGES` so the chrome is there during the hand-off (the one-line overlap with lane B's F109,
  expected by the PM). The joined page's own error/not-found views centre at 480 px from 1024 (Detail's `Page` rule).
- **D3 The drop page's joined state behind the pop-up**: Detail's join runs with `leavesOnSuccess` (F57c D1: the answer
  stands in, nothing re-read; the wallet takes `balanceAfterSantim`). On desktop the page stays, so once the server said
  the user is in (the 201, or the re-read that confirms an unconfirmed join), Detail draws the drop as registered
  (`isRegistered: true`) without a read: the server's word, not a guess (rule 2). The "going on" hold ends when the URL
  shows `sheet=joined`, so the panel isn't left busy.
- **D4 Buttons** (Answered 1): primary "Go to the waiting room" (the board's words, new key `join.desk.toWaiting`; the
  phone keeps "Go to waiting room"), secondary "Back to drops" (new `join.desk.back`, am from the board). For every drop,
  kit included (the kit board's "See my drops" is the designer's variant). The waiting room link replaces the entry
  (today's `HandOverLink`), so Back from the waiting room lands on the drop page without the pop-up (F58 scope 6's rule).
  The double-tap hold after Pay (F66a) applies to it as on the phone.
- **D5 Reminder line** (Answered 2): today's SMS line `join.joined.doneSub` only while drop alerts are on and the join is
  > 15 min before the start (`remindsBeforeStart`, on the pong's clock); otherwise no line, since "<name> · <when>" above it
  already says when (today's `joined.sub` "The drop starts {when}." would repeat it). **Deviation:** the board's "10
  minutes before" is not used.
- **D6 Chip copy** — the spec's Goal names it: "Paid {entry} · balance {balance}" / "{entry} ተከፍሏል · ሂሳብ {balance}",
  copied from the board (as F106/F107 took their boards' money lines; F95 C10 had declined the board's *join sheet*
  wording before the owner's final boards). Two keys (`join.desk.paid`, `join.desk.balance`) so each half has its own
  states: a **free entry** reads today's approved "Entry · Free" (`joined.entryFreeL` · `sheet.free`); a **balance not yet
  read** (after a possibly replayed answer, or a reload) is a skeleton; a **failed read** is Try again (never the cached
  balance). For the PM: record the two lines in money-copy.md (outside owns).
- **D7 "<name> · <when>"**: `drop.product.name` · `useDateLine()` on the server's now (the phone's date line).
- **D8 Live joins unchanged** (Answered 3): a LIVE drop's join still goes to the room with the toast. While the pop-up
  is open, the phone page's routing rules hold: the drop starting sends to the room; the server not listing the user,
  an end, a cancel or signing out closes the pop-up onto the drop page.
- **D9 Where it lives**: its own lazy chunk (`features/join/desktop/`), mounted closed with the desktop page so it is in
  before any 201 (detail-sheets-lazy's way); a failed chunk calls `reportDesktopFailure` (the phone flow from then on).
  Its dialog is `SignInDialog` (features/auth/components: the kit Sheet's behaviour with a custom top, already used for
  sign-in's modal), since the kit Sheet's header can't draw the centred done step and `packages/ui` isn't owned.
- **D10 "Connecting…"** (Answered 5): while `serverOffsetMs` is null (or before the shared ticker's first tick) the
  desktop big clock shows "Connecting…" at a quiet size in the same box (no jump when digits come) and the phone's start
  boxes show it in the boxes' row height. Never device time. New key `wait.connecting` "Connecting…" / "በመገናኘት ላይ…" (am
  from the approved "እንደገና በመገናኘት ላይ…" without "again"; not money copy; native review row). `data-clock` /
  `data-start-boxes` keep the value `placeholder` so existing tests still read it. "Checking your balance…" stays: it is
  the user's numbers still loading (wait/cover.ts), not the clock.
- **Spec fixes made** (lead): `touches_live: true`; owns + `packages/i18n/src/messages/wait/**`, wait tests/e2e; ACs 6–7.
- **Files outside the original owns**: `features/auth/components/sign-in-dialog.tsx` is imported, not changed;
  `apps/miniapp/src/lib/page-messages.ts` (`/drop` gains `join.joined` + `join.desk`); `apps/miniapp/src/shell/desktop-pages.test.ts`
  (the `/drop/joined` cases beside the one line in `desktop-pages.ts`); `e2e/desktop-detail.spec.ts` (AC8's
  one line expected `/drop/joined/` after Pay; now `?sheet=joined`).

## Design
- **Money hook** `features/join/joined-facts.ts` `useJoinedFacts(id, { api, signedIn })` — moved from joined-screen.tsx:
  `useJoinAnswer` (latched at mount), `useAnsweredHere`, `GET /drops/{id}/me` (only without an answer), `GET /wallet`
  (unless a fresh answer's balance), the replay rule (`mayBeReplay` → read), the newer-wallet-wins rule. Returns
  `{ answer, joined, balanceSantim, balanceFailed, retryBalance, mine }`. Phone `JoinedScreen` and the pop-up both use it.
- **Pop-up** `features/join/desktop/joined-popup.tsx` (`JoinedPopupPart`, mounted only while open so the hook latches
  after the 201) + `joined-popup-lazy.tsx`. Props from Detail: `drop`, `status` (socket first), `serverOffsetMs`,
  `smsReminders`, `signedIn`, `api`, `onClose`. Loading (no answer, reads out): the dialog with an sr-only title
  (`detail.title`, never "You're in!" before the server) and skeleton lines; read failed: `GenericError` with Try again;
  404 → close.
- **Detail** (`drop-detail.tsx`): `Sheet` gains `"joined"`; `drawn` joined only on desktop; `goOn` desktop + not LIVE →
  `pushSheet("joined")` and `setInByServer(true)`; the drop drawn registered after that (D3); the going-on hold ends on
  `sheet=joined`; `<LazyJoinedPopup open={showing === "joined"} …>` on desktop.
- **`/drop/joined`** (`joined-screen.tsx`): desktop known → `router.replace(dropHref("/drop", …, { sheet: "joined" }))`;
  width unknown → `JoinedLoading` (phone skeleton `lg:hidden` + `DetailSkeleton` from 1024); phone → today's page.
- **Waiting room**: `start-boxes.tsx` (phone) and `desktop-wait.tsx` `BigClock` draw `wait.connecting` while
  `useToStart` is null; CSS `.connecting` in desktop.module.css.
- No API, contract, MSW or socket change. Query keys unchanged. Idempotency: untouched (Detail's `useJoin`, one key per
  tap). Every ETB amount: the answer's `entryFeeSantim` / `balanceAfterSantim`, or `GET /drops/{id}/me`'s
  `entryPaidSantim` / `GET /wallet`'s `balanceSantim`, through `formatEtb`.
- i18n (en + am): `join.desk.{toWaiting, back, paid, balance}`, `wait.connecting`.

## Screens and states
| frame | route / sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| Desktop · Join · you're in | `/drop?…&sheet=joined` | TV, after Pay | MSW upcoming TV, Pay in the pop-up | `desktop-joined-{1440,1280,1024}-{en,am}` |
| … (kit) | same | kit, after Pay | MSW kit drop, Pay | `desktop-joined-kit-{1440,1280,1024}-{en,am}` |
| … | same | reload / `/drop/joined` at 1440 | goto `/drop/joined/?code=` signed in, joined | `desktop-joined-reload-1440-en` |
| … | same | free entry | MSW entry 0 | `desktop-joined-free-1440-en` |
| … | same | balance read failed | reload path, `/wallet` 500 | `desktop-joined-balance-failed-1440-en` |
| Waiting room (desktop) | `/drop/wait` | before the first pong | fake WS holds pong (or no socket) | `desk-wait-connecting-1440-{en,am}` |
| Waiting room (phone) | `/drop/wait` | before the first pong | same at 360 | `wait-connecting-{en,am}` |
Balance pending after a replay is a unit state (the answer's `mayBeReplay`), not a screenshot.

## Files
- `features/join/joined-facts.ts` (new): the money hook. Its rules are tested through its two users: `joined-popup.test.tsx`
  (new) and `joined-screen.test.tsx` (existing, green), not a test file of its own.
- `features/join/joined-screen.tsx`: uses the hook; desktop hand-off; loading by width; `Page` centred from 1024.
- `features/join/joined-screen.test.tsx`: the hand-off; (backlog F12f) the refused-lookup test.
- `features/join/desktop/joined-popup.tsx`, `joined-popup-lazy.tsx`, `joined-popup.test.tsx` (new).
- `features/drop/drop-detail.tsx`: the sheet, goOn's desktop branch, D3. (Its desktop goOn is tested in `joined-popup.test.tsx`, which mounts Detail.)
- `shell/desktop-pages.ts` (+ its test): `/drop/joined`.
- `features/wait/components/start-boxes.tsx`, `features/wait/desktop/desktop-wait.tsx`, `desktop.module.css`; tests in
  `wait-room.test.tsx`, `desktop-wait.test.tsx`.
- `packages/i18n/src/messages/join/{en,am}.json`, `wait/{en,am}.json`.
- `apps/miniapp/src/lib/page-messages.ts`: `/drop` lists `joined` and `desk` of `join`.
- `e2e/desktop-join.spec.ts` (new): boards, reload, money, Esc/✕, one key. `e2e/desktop-detail.spec.ts`: AC8's URL.
  `e2e/desktop-wait.spec.ts`, `e2e/wait-room.spec.ts`: the Connecting… state.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 boards at 1440/1280/1024, en/am | `e2e/desktop-join.spec.ts` "desktop-joined-*" (checkScreen) | layout, copy, both boards |
| 2 money | `joined-popup.test.tsx`: Pay → the answer's numbers, no reads; replay → wallet read; reload → reads, pending chip; failed read → Try again; free entry; `joined-screen.test.tsx` (existing): the phone page on the same hook | the server's numbers only |
| 3 one key; Esc/✕ → joined page | `desktop-join.spec.ts` "one key per Pay, Esc and ✕ close onto the joined page"; `joined-popup.test.tsx` Pay → `?sheet=joined` in place | URL, joined panel, one POST key |
| 4 phone unchanged | `joined-screen.test.tsx` (existing, green), `join.test.tsx`, `e2e/detail.spec.ts` grep join, `desktop-detail.spec.ts` 360 sheet | phone flow |
| 5 < 300 kB | `pnpm size` | gate |
| 6 `/drop/joined` at desktop | `joined-screen.test.tsx` "hands over to the drop page at desktop width"; e2e reload case | Answered 4 |
| 7 Connecting… | `wait-room.test.tsx` + `desktop-wait.test.tsx` "Connecting… until the first pong"; e2e connecting screens | Answered 5 |

## Risks
- Money: the hook move could drop the replay rule → its unit tests are written first and proven red. Nothing before the
  201: the pop-up only opens from `goOn`, and its reads need "answered here".
- Live/clock: Connecting… must give way to digits on the first pong and never use device time → unit test with a null
  then a set offset; stale/offline keeps today's dimmed digits once known.
- Bundle: the pop-up in its own chunk; `/drop` gains only the lazy wrapper and messages; `/drop/joined` the skeleton.
  `/` must not move (nothing in Home's graph changes).
- A11y: dialog focus on the title, Tab trapped (SignInDialog), Escape closes; the chip's pending balance `aria-busy`.

## Out of scope
- The phone's You're in page design; the guest/drop page boxes before the pong (when-box, detail-facts: not owned);
  "Checking your balance…"; money-copy.md (the PM's); `writeJoinAnswer` rework.

## Sub-tasks
None (under the ~4 h line).
