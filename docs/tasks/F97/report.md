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

## What changed
- The signed-in Home at ≥ 1024 px, as the owner's board: greeting, one wide Next up card (outbid, leading, claim,
  waiting, join, none), Starting soon three across, two kits + the signed-in vote card, winners, footer. Its own lazy
  chunk; a failure falls back to the phone signed-in Home and turns the chrome off for the visit.
- "Bid back · ETB N" and "Open the live room" are links to the live room: no bid and no sheet from Home (rule 7, O38).
- Shell: Home has the desktop chrome for everyone; the phone header hides at `lg` there, and the bar's hairline shows
  signed in.
- Shared code: the phone Next up's step logic is exported (`useLiveStep` etc.) and `NextUp` takes a `Card`; the greeting
  is `useGreeting`; every desktop card button is soft; a guest's live card follows nothing (F93 L4); the kit card's
  desktop prize (F93 D3).
- One new key, `home.nuOpenRoom` (en, am from the board).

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

## Automated gate
Final: `pnpm verify` at `43e2564c` exit 0 — check, build, size (`/drops` 294.38, `/` 293.14, `/drop/live` 290.56,
`/drop` 290.56; all < 300), Playwright live 106 passed, static 1,246 passed (11.0 min), lowend 2 passed. No flakes.

Lean, before review:
| Check | Result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` (live) | PASS |
| `pnpm size` | PASS: `/drops` 294.38, `/` 293.15 (was 292.30), `/drop/live` 290.56, `/drop` 290.56, `/drop/wait` 289.26; all < 300 |
| `playwright --project=live` (live-build.spec) | PASS, 106 |
| `playwright --project=static` area specs (desktop-home-signed-in, desktop-home, home-signed-in, home, home-hero, home-vote, desktop-drops, desktop-detail, shell) on `pnpm build:mock` | PASS, 245 |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Board at 1440/1280/1024, en + am, no Amharic clipping | PASS | e2e "the board's page, whole ({1440,1280,1024}, {en,am})": content box, section order, three a row, no text past its card, `checkScreen()`; screens `desktop-home-signed-{w}-full-{locale}.png` |
| 2 Next up's states; Bid back a link to the room, never a bid | PASS | unit `desktop-signed-in.test.tsx`: outbid (href `/drop/live/?code=…`, no `sheet=`, no non-GET request), leading, claim, waiting, join live, join upcoming, none; e2e "AC2: Next up {state}" ×5 ×2 and "AC2: outbid as the board; Bid back and Open the live room go to the live room, never a bid" (no `/bids` write, no dialog) |
| 3 768 centred at 480; 360 unchanged | PASS | e2e "the phone signed-in Home centred at 480 px…" (en, am); `home-signed-in.spec.ts` untouched, passing in the area run |
| 4 Guest desktop Home unchanged | PASS | `e2e/desktop-home.spec.ts` untouched, passing; `desktop-home.test.tsx`'s guest tests untouched (one signed-in test renamed, one L4 test added). The kit card's players/date now wrap rather than run past the card at 1024 (Screens) |
| 5 No bell on unjoined drops; joined ✓ and waiting-room button | PASS | unit "no bell; a joined drop's ✓ …"; e2e "AC5: no bell; … Bid back the one mint button in view" |
| 6 Every route under 300 kB | PASS | `pnpm size`: largest `/drops` 294.38, `/` 293.15 |
| 7 `pnpm verify` green | PASS | `pnpm verify` at `43e2564c` (main merged in, already up to date): exit 0; live 106, static 1,246, lowend 2 passed |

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
| `desktop-signed-in.test.tsx` "outbid, as the board …" (review D1): the digits not `data-final` in HOT | the digits red whenever outbid (`final = true`, the board's rule) |
| `desktop-signed-in.test.tsx` "the clock turns red in FINAL (design-spec §2.5) …" | red before the fix: the digits had no FINAL rule (`data-final` absent) |
| `desktop-signed-in.test.tsx` "outbid, as the board …" (review Q7): the room's own numbers (5 bids, ETB 38 of 168, Bid back ETB 15, bar 22.6 %) | `useLiveStep`'s `mine = row.mine` (the row's 6 of 10, ETB 28) |
| `desktop-signed-in.test.tsx` "outbid ⇄ leading in place …" (review Q6): the same element after the flip | `LiveStepCard` keyed by `pick.type + dropId` (a remount) |
| `desktop-signed-in.test.tsx` "the kits signed in …" (review M1): the prize reads "ETB 150,000" | red before the fix: `text.slice(0, cut)` dropped the space ("ETB150,000") |
| `desktop-signed-in.test.tsx` "the vote card once voted: You voted for the prize …" (review S3) | `VoteSection guest={true}` in `DesktopKits` (the guest's card signed in) |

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

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer. One MAJOR (design), the
rest MINOR. Fixed in the review-fix commit after `d80a0478`; not re-reviewed.

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| D1 | design-match | MAJOR | Next up's clock red while outbid in HOT (the board), against design-spec §2.5 (red in FINAL and LAST only) and the phone | Fixed: digits red in FINAL/LAST only (`data-final`); title stays red as the board (§2.5 covers the clock). Plan D11 updated. Tests proven both ways |
| D2 | design-match | MINOR | Amharic Bid back wraps at 1024 (side column 220 px) | Not fixed: `.nuSide` widened to 240 px under 75rem, but the final verify's 1024 am screen still wraps ("መልሰው ይጫረቱ ·" / "ETB 10"; the price stays on the button). Follow-up: 260 px, or a smaller label at 1024 |
| D3 | design-match | MINOR | "Open the live room" ~33 px under the button (gap + 48 px target) | Fixed: `.nuSide` gap 0 (~24 px; board 19) |
| M1 | money (and a11y note) | MINOR | `DesktopPrize` drops the space ("ETB230,000") and has no test | Fixed: the space kept; the kits test asserts "ETB 150,000" (proven) |
| Q5 | quality | MINOR | `queryByRole("banner")` can't fail in a test without the shell | Fixed: line removed (the shell test owns it) |
| Q6 | quality | MINOR | outbid ⇄ leading never checks the card stays in place | Fixed: same element asserted (proven) |
| Q7 | quality | MINOR | the outbid test's `you` equals the mock row's numbers | Fixed: the room's own numbers (proven) |
| Q8 | quality | MINOR | `void testInfo;` dead code ×3 | Fixed: removed |
| L4 | live-clock | MINOR | "no slot, no ticker" comment half wrong; phase line not dimmed when stale | Comment fixed; the dim is a follow-up (the phone's card has the same) |
| S2 | spec | MINOR | plan's L4 row names the wrong test file | Fixed |
| S3 | spec, design D6 | MINOR | the voted vote card untested | Fixed: unit test (proven); the screenshot is a follow-up |
| S1 | spec | MINOR | deviations not all listed | Fixed: Deviations below |
| S4 | spec | MINOR | README "Next" names F97 while it's in flight | At close-out (the lead names the next task) |
| Q1 / L3 | quality, live-clock | MINOR | `JoinLiveCard`'s end/skip and pause rules, the claim/waiting hrefs and the keyed switch copied from the phone card | Follow-up: export `useJoinLiveStep`, `claimHref`, `waitingHref` from next-up-card.tsx (both cards' tests cover the behaviour today) |
| Q2 | quality | MINOR | a failed `/me` leaves the greeting's 120 px hold forever | Follow-up: hold only while `/me` is pending; needs an MSW `/me` error in the unit test |
| Q3 | quality | MINOR | `"guests"` in `desktop-pages.ts` now unused (dead branch) | Follow-up (shell's desktop chrome, with F94 L4 / F95 D9) |
| Q4 | quality | MINOR | the signed-in fallback repeats the phone signed-in `<main>` inline | Follow-up: extract `phoneSignedIn` as `phoneGuest` |
| L1 | live-clock | MINOR | Next up's start countdowns use `useServerOffset` while the cards use `useHomeOffset` (pre-existing) | Follow-up: one offset for Home |
| L2 | live-clock | MINOR | the wide card's clock leaves lack exact-text, stale and unmount tests | Follow-up (FINAL/HOT colour now tested; the e2e reads live digits) |
| M2 | money | MINOR | one-render stale fee when `you` says no bid left but the pick is still outbid (pre-existing, phone too) | Follow-up (a link, nothing charged) |
| M3 | money | MINOR | kit cards don't wait for `joinedPending` (pre-existing, phone too) | Follow-up (the server refuses a second join) |
| D4 | design-match | MINOR | at 1024 the kit cards' heights differ once the cells wrap | Follow-up (guest page too) |
| D5 | design-match | MINOR | with no kits the vote card has no section head (F93's guest page too) | Follow-up |

Notes: the poll's option labels are English on the Amharic page (API data). Reused copy differs from the board in three
places (vote line "drops next", Amharic kits line, Amharic winners head); copy is the owner's, kept as the phone's.

## Deviations
From the board, each with its source:
- Starting soon leads with the live drop (the phone's order; plan D7).
- No bells on drops the player hasn't joined (the owner, 7 Dec; plan D12).
- The title reads "Outbid by Meron_19" (the phone's `nuOutbid`), not the board's "You were outbid by…" (the spec: reuse
  the phone Home's keys; plan D12).
- Next up's clock stays indigo while outbid in HOT; red in FINAL and LAST only (design-spec §2.5; review D1).
- The vote card has no "· results update live" (plan D8).
- The wallet pill has no "+" (rule 12: top-ups hidden while `flags.topup` is off).
- "NEXT UP" in `--c-text-3`, not the board's #8C8BA8 (the muted token isn't for text).
- The kit card's players/date cells wrap at 1024 rather than one line (no text past the card; this report's Screens).

## Contract requests
None.

## Follow-ups
- Q1 / L3: share `JoinLiveCard`'s end/skip and pause rules, the claim/waiting hrefs and the keyed switch with the
  phone card (`useJoinLiveStep`, `claimHref`, `waitingHref` from next-up-card.tsx).
- Q2: the greeting's hold only while `/me` is pending (a failed `/me` leaves a 120 px band).
- Q3: drop the unused `"guests"` branch in `shell/desktop-pages.ts` (with F94 L4 / F95 D9, the shell's chrome).
- Q4: extract `phoneSignedIn` in home-screen.tsx as `phoneGuest`.
- L1: one server offset for Home's countdowns (`useHomeOffset` in Next up too; pre-existing).
- L2: exact-value, stale and unmount tests for the wide card's clock leaves.
- L4: dim the phase line when the clock is stale (phone card too).
- M2: no stale fee for one render when `you` says no bid left (pre-existing, phone too).
- M3: kit cards wait for `joinedPending` (pre-existing, phone too).
- D2: Amharic Bid back on one line at 1024.
- D4: kit cards the same height at 1024 once their cells wrap (guest page too).
- D5: a section head for the vote card when there are no kits (guest page too).
- The voted vote card's desktop screenshot; Get started on a desktop first visit; F94 D1's LiveBar wrap in Starting
  soon at 1024 am.

## Gaps
- The voted vote card has a unit test but no desktop screenshot.
- The wide card's live digits are checked for format and colour, not exact values after silence (L2).

