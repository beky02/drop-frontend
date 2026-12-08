# F97 report — the signed-in Home on desktop

## Review brief
- **What:** the signed-in Home at ≥ 1024 px, as the owner's board "Home · Next up: outbid" (`design/DkHome.dc.html`):
  greeting, one wide Next up card, Starting soon (three across), Start a business (two kits + the signed-in vote card),
  They tapped last, the footer. Its own lazy chunk (`desktop-signed-in.tsx`, `-lazy.tsx`), as F93's guest page.
- **Next up, wide** (`desktop/next-up-wide.tsx`): the phone card's step logic shared, not copied: `useLiveStep`,
  `useWhen`, `useJoinLabel` etc. now exported from `next-up/next-up-card.tsx`; `NextUp` takes a `Card` prop. "Bid back ·
  ETB N" and "Open the live room" are both links to the live room (no bid, no sheet: rule 7, O38).
- **Shell** (outside `owns`, plan D2): `desktop-pages.ts` `"/"` → `"everyone"`; `app-shell.tsx` hides the phone header at
  `lg` on a chrome page and draws the bar's hairline when signed in.
- **Shared cards:** `useAction(…, soft)` makes every desktop card button soft (one strong button per page, D6); a guest's
  live card follows nothing (F93 L4); kit cards' desktop prize style (F93 D3; its one-line cells dropped, see Screens).
- **Risk:** the Next up bar and spend line read the room's `you` (server numbers, never the row); the clock is the shared
  ticker with the server offset; size `/` 293.15 kB (+0.85).
- **Owner's answers used:** Bid back opens the room (O38); no bells on unjoined drops (7 Dec); masks only from the API.
- **Not done:** Get started and Your drops on desktop (D10), the voted vote card's screen, F94 D1's LiveBar wrap.
- **Copy:** one new key, `home.nuOpenRoom`, en and am copied from the board; everything else reuses the phone Home's.

## Self-review
- Server is right: outbid/leading, bids left and spent come from the live room's `you`/snapshot via `useLiveStep`; Home
  sends no write (unit test asserts no non-GET request; e2e asserts no `/bids` write after both clicks).
- Money: santim end to end, `formatEtb` at render only; the bar's width is a share of `spentSantim / maxSpendSantim` for
  drawing, never shown; no literal fee or cap (`168`, `10` appear only in fixtures).
- Clock: `useCardClock`/`useServerOffset` (one shared ticker, the server offset); no `Date.now()` or interval added.
- Idempotency: no chargeable action on Home; Join links go to the existing join flow (`pick.href`, the phone's).
- New values: `nuOpenRoom` shown only for outbid; Bid back's price is the next fee (`feeSantim`), not the balance.
- Async tests: each test waits for the room's `you` (the title) before asserting numbers; e2e waits for `settled()`.
- Static export: no new route, no server feature; `check-static` passes; the chunk is a client lazy import.
- Privacy: handles only; winners show `phoneMask` from the API or "Verified · number hidden".
- Copy: all via `packages/i18n`, am + en; Amharic sizes pass `checkScreen()` (≥ 13 px, line-height ≥ 1.5).
- Screens: every state in en and am (table below). Docs: plan Files and AC → tests match the code.

## Automated gate (lean, before review)
| Check | Result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` (live) | PASS |
| `pnpm size` | PASS: `/drops` 294.38, `/` 293.15 (was 292.30), `/drop/live` 290.56, `/drop` 290.56, `/drop/wait` 289.26; all < 300 |
| `playwright --project=live` (live-build.spec) | PASS, 106 |
| `playwright --project=static` area specs (desktop-home-signed-in, desktop-home, home-signed-in, home, home-hero, home-vote, desktop-drops, desktop-detail, shell) on `pnpm build:mock` | PASS, 245 |

## Tests proven
Each test was green, then went red when the behaviour it guards was broken once, then green again after the code was
restored.

| Test | What was broken |
|---|---|
| `app-shell.test.tsx` "Home signed in (F97): … the phone header hidden there" | `ShellHeader`'s `desktopHidden={false}` (the header kept at 1024 px) |
| `app-shell.test.tsx` "the signed-in Home (F97): the signed-in bar with its hairline, Home current, and the footer" | `lined={tab !== "home"}` (no hairline signed in) |
| `desktop-signed-in.test.tsx` "outbid, as the board: …" | Bid back's `href` given `&sheet=bid` (a bid sheet instead of the room) |
| ″ | the bar from `bidsUsed / maxBids` instead of the spend (40 % vs 16.7 %) |
| `desktop-signed-in.test.tsx` "leading: … no second link; the spend line from the room's you" | "Open the live room" shown while leading |
| ″ | the spend line from the row (`pick.row.mine.spentSantim`) instead of the room's `you` |
| `desktop-signed-in.test.tsx` "no bell; a joined drop's ✓ …; every card button soft, Next up's the one strong button" | `useAction(actionDrop, guest)` in the live card (strong at desktop size) |
| ″ | `useAction(drop, guest)` in the upcoming card (strong Join at desktop size). The first run stayed green: that test had no unjoined upcoming card, so it now adds one, and it went red. |
| `desktop-signed-in.test.tsx` "the kits signed in: soft Join, the vote card's signed-in state, and no Coming next line" | `useAction(drop, guest)` in `KitCard` (strong) |
| ″ | "Coming next…" shown signed in |
| ″ | `VoteSection guest` (the guest's vote card signed in) |
| `desktop-signed-in.test.tsx` "signed in at 1024 px and wider: the page, Home's h1, the greeting, and its sections in the board's order" | `HomeScreen`'s signed-in desktop branch off |
| ″ | Starting soon titled "Live & coming up" (`t("liveUp")` for everyone) |
| `desktop-signed-in.test.tsx` "its own chunk that throws: the phone signed-in Home in its place, and the chrome off for the visit" | `LazyBoundary` without `onFail={reportDesktopFailure}` |
| `desktop-home.test.tsx` "a guest's live card follows nothing: no live slot …" (F93 L4) | `useLiveCard(…, { follow: true })` for a guest. A first version, asserting no socket `sub`, stayed green: a guest has no ticket, so no `sub` is ever sent. It now spies on `useFollowedDrop`'s `follow` option and went red. |
| `desktop-home-signed-in.spec.ts` "the board's page, whole (1024, am)": no text runs past its card | the kit card's players and date cells on one line (`whitespace-nowrap`, F93 D3 as first built). A first version compared the elements' boxes and stayed green: a `min-w-0` flex item shrinks while its text runs on, so it now measures the text's own range, and it went red ("ዲሴም 10 1:53 ጥዋት" past the card). |

## Screens
All from `e2e/desktop-home-signed-in.spec.ts` (`pnpm build:mock`, `--project=static`), each ending in `checkScreen()` at
its width; the files are in `e2e/screenshots/` (not committed). The board is `docs/tasks/F97/design/DkHome.dc.html`
(`DeskHomeEN.png`, `DeskHome.png`).

| Board / state | Width | en | am | Matches the board? |
|---|---|---|---|---|
| The page, whole (outbid) | 1440 | `desktop-home-signed-1440-full-en.png` | `…-1440-full-am.png` | Yes; the differences are the plan's: Starting soon leads with the live drop (D7), no bells (D12), the vote card not yet voted, the mock's two winners |
| The page, whole | 1280 | `…-1280-full-en.png` | `…-1280-full-am.png` | Yes |
| The page, whole | 1024 | `…-1024-full-en.png` | `…-1024-full-am.png` | Yes; the stage and side column shrink (240 × 180, 220 px); Amharic's Bid back takes two lines |
| The first screen (outbid) | 1440 × 900 | `…-1440-en.png` | `…-1440-am.png` | Yes |
| Next up: leading | 1440 | `…-leading-en.png` | `…-leading-am.png` | Yes (green title, Back to the live drop, no second link) |
| Next up: claim | 1440 | `…-claim-en.png` | `…-claim-am.png` | Yes (trophy stage, Claim your prize) |
| Next up: waiting | 1440 | `…-waiting-en.png` | `…-waiting-am.png` | Yes (✓ You're in, Starts in, Go to waiting room) |
| Next up: join (live) | 1440 | `…-join-en.png` | `…-join-am.png` | Yes (Join live · ETB 10 on the button) |
| Next up: none | 1440 | `…-none-en.png` | `…-none-am.png` | Yes (nothing on sale: no Next up card, the lists' empty state, the vote card alone as F93's guest page has it, the winners) |
| The lists failed offline (G-state) | 1440 | `…-error-en.png` | `…-error-am.png` | Yes (Next up kept; the G-state in place of the lists) |
| 768: the phone signed-in Home in the 480 px column | 768 × 1024 | `…-768-en.png` | `…-768-am.png` | Yes (AC3) |

