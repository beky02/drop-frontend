# F95 report — the drop and business-kit page on desktop, and the join pop-up

## Review brief
- **What changed.** From 1024 px `/drop` renders a desktop body in its own lazy chunk
  (`apps/miniapp/src/features/drop/desktop/*`) from Detail's own values (plan D1–D2): breadcrumb; gallery with a
  full-screen `<dialog>` viewer (`gallery.tsx`); In the kit, About the prize (key facts as they come, highlights, specs),
  How to win and Fair play (`content.tsx`); the sticky decision panel (`panel.tsx`, `when-box.tsx`, `panel-action.ts`,
  `last-taps.ts`, `use-sticky-top.ts`); Coming up next (`desktop-detail.tsx`). Below 1024 px, or after a failed chunk,
  the phone page as before. The shell lists `/drop` (`shell/desktop-pages.ts`), marks Drops as its section
  (`top-bar.tsx`, `aria-current="true"`) and lets the page fill the height (`app-shell.tsx`).
- **Money.** Cost tiles from `entryFeeSantim`, the ladder's least/most and `maxSpendSantim`; the cover line from F90's
  `bidsCovered` (member) or the room's `you` (`maxBids − bidsUsed`, joined and running); the button's price from F27a's
  bar via `panelAction` (a guest sees the member's priced Join, which opens sign-in with `next` = this drop's join sheet).
  The join is Detail's `useJoin` (one key per tap), shown as a centred 480 px modal from 1024 px (kit `Sheet` `modal`).
- **Live/clock.** Starts-in boxes, the live clock and last taps' ages all on core-ts with the server offset and the
  shared ticker; a `started` event swaps upcoming → live without a reload (e2e).
- **Security/privacy.** Share menu (`share/share-menu.tsx`): Telegram/WhatsApp/Facebook links from F90's
  `shareTargets`, `target=_blank rel="noopener noreferrer"`; Copy link via `copyDropLink`. Last taps show handles only.
- **Owner's calls (8 Dec):** count only (no joiners' faces); no Condition/Warranty/Delivery. Standing: no Remind me, no
  guest clock, phase-1 copy, no Share on a live drop.
- **Outside `owns`:** `packages/ui/src/kit/sheet/Sheet.tsx` (+ test, D10), `packages/ui/src/kit/link.tsx`
  (`aria-current` may be `"true"`), `shell/desktop/top-bar.tsx`, `chrome.module.css` (+ test, D14),
  `shell/app-shell.tsx` (+ test, F94 D6).

## Automated gate
| Check | Command | Result |
|---|---|---|
| check | `pnpm check` | (below) |
| build | `pnpm build` | (below) |
| size | `pnpm size` | (below) |
| area e2e | `playwright test --project=static e2e/desktop-detail.spec.ts` | PASS, 40 passed |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 boards at 1440/1280/1024, en/am, no clipped Amharic | PASS | `e2e/desktop-detail.spec.ts` `desktop-detail-{guest,upcoming,kit,live}-{1440,1280,1024}-{en,am}` (24 tests, `checkScreen()` full page at each width); joined/ended/cancelled at 1440 in en and am |
| 2 768 centred, 360 unchanged | PASS | `desktop-detail-768-{en,am}` (480 px column at x 144); `detail-mix.spec.ts`, `detail.spec.ts` (area run) |
| 3 sticky panel stops before Coming up next | PASS | e2e "the panel sticks under the top bar and stops before Coming up next (AC3)" |
| 4 button per state; guest carries on | PASS | `panel-action.test.ts` (8); `desktop-detail.test.tsx` "a member who can join…", "a guest: the member's priced Join…", "the live clock, the last three taps…"; e2e "a guest's Join · ETB 10 opens sign-in, then this drop's join (AC4)", `desktop-detail-joined-1440-*` |
| 5 code chip, share menu, viewer | PASS | `desktop-detail.test.tsx` "the code chip copies…"; `share-menu.test.tsx` (4); e2e "the code chip copies and says so; the share menu and the viewer work from the keyboard (AC5)" |
| 6 no faces/CWD/Remind me/guest clock; last taps only joined | PASS | `desktop-detail.test.tsx` "no Remind me, no Condition…"; `last-taps.test.ts` (5); e2e "no joiners' avatars, no Condition/Warranty/Delivery, no Remind me, no guest clock (AC6)" |
| 7 `started` without a reload | PASS | e2e "the start reaches the page without a reload: LIVE, the clock and Join live (AC7)" |
| 8 modal at 1440, sheet at 360, focus kept, one key | PASS | `Sheet.test.tsx` "modal (F95)…"; `desktop-detail.test.tsx` "Join opens the join sheet as the centred pop-up"; e2e "the join pop-up: centred, focus kept inside, Esc closes, one key per Pay (AC8)", `desktop-join-1440-am`, `desktop-join-sheet-360-en` |
| 9 routes < 300 KB | (below) | `pnpm size` |
| 10 `pnpm verify` green | (below) | final run |

## Tests proven
| Test | What was broken to see it fail |
|---|---|
| `panel-action.test.ts` "gives a guest the member's priced Join…" | `signIn` forced false |
| `last-taps.test.ts` "marks the user's own taps" | `you` true for any handle |
| `top-bar.test.tsx` "on a drop's page: Drops is its section…" | `currentOf` gave nothing on `/drop` |
| `app-shell.test.tsx` "a drop's page, %s…" | the page box's `lg:flex-1` removed |
| `desktop-pages.test.ts` "/drop for everyone (F95)…" | the `/drop` entry removed |
| `Sheet.test.tsx` "modal (F95)…" | the modal classes not applied |
| `desktop-detail.test.tsx` "a desktop chunk that failed…" | the boundary's fallback the hold and no failure report (each alone still lands on the phone page by the other) |
| `desktop-detail.test.tsx` "Join opens the join sheet as the centred pop-up (AC8)" | `JoinSheet` `modal={false}` |
| `desktop-detail.test.tsx` "the code chip copies…" | the chip never marked copied |
| `desktop-detail.test.tsx` "the live clock, the last three taps…" | `ownHandle` null (no "(you)") |
| `desktop-detail.test.tsx` "a guest: the member's priced Join…" | sign-in's `next` the waiting room |
| `share-menu.test.tsx` "the keys…" | Esc kept focus in the menu; ↓/↑ clamped instead of wrapping |
| `share-menu.test.tsx` "Tab and a press outside close it" | any press closed it, inside too |
| `share-menu.test.tsx` "Copy link copies…" | the copy never counted as copied |

## Screens
All in `e2e/screenshots/` (not committed), full page at the width.

| Frame | State | en | am | Matches? |
|---|---|---|---|---|
| Desktop · Drop detail · guest | 1440 / 1280 / 1024 | `desktop-detail-guest-{w}-en` | `…-am` | yes, with the deviations below |
| Desktop · Drop detail · upcoming | 1440 / 1280 / 1024 | `desktop-detail-upcoming-{w}-en` | `…-am` | yes |
| Desktop · Business kit detail | 1440 / 1280 / 1024 | `desktop-detail-kit-{w}-en` | `…-am` | yes |
| Desktop · Drop detail · live (you're in) | 1440 / 1280 / 1024 | `desktop-detail-live-{w}-en` | `…-am` | yes |
| (state) joined upcoming, ended, cancelled | 1440 | `desktop-detail-{joined,ended,cancelled}-1440-en` | `…-am` | no board; panel per plan D3 |
| Desktop · Join · confirm | 1440 | `desktop-join-1440-en` | `desktop-join-1440-am` | today's sheet, centred (C10) |
| share menu, viewer | 1440 | `desktop-detail-share-1440-en`, `desktop-detail-viewer-1440-en` | — | yes |
| 768 | phone centred | `desktop-detail-768-en` | `…-am` | F93's rule |

### Deviations (all decided in plan.md)
- No joiners' avatars (C1, owner), no Condition/Warranty/Delivery tiles (C2, owner), no Remind me (C3), no Share on a live
  drop (C5), last taps without "· clock back to 1:00" (C11), "Back to the live drop" for the board's "Back to the live
  room" (C8), the not-refunded line is `join.sheet.consent` (C7), the join pop-up keeps today's approved copy (C10).
- At 1024 px the code chip goes under the price and the cost amounts are 15 px, so nothing leaves the 380 px panel.

## Review findings
(after the panel)

## Gaps
- Mock photos are placeholders; real product photos are checked only on the hosted build.
