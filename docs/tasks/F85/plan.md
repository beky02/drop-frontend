# F85 plan — the guest hero as four poster slides

**auto-approved** (chain mode, lane B; the owner's answers given up front on 6 Dec 2026: "Red LIVE chip" and "One phrase
per category"). Branch `task/F85-poster-hero` from main 6db6ec96.

## Understanding
The owner redrew the guest Home's hero (6 Dec 2026). Every slide is now a poster built like "Last tap wins": a two-line
headline with the mint band on line 2, one picture on the mint glow with one floating chip and the soft shadow line, one
white pill, one centred line. Four slides in a fixed order — poster (always), live (something is live), winner (V3-3),
kit (the next kit) — replace F78/F83's five (mix, boxed winner, poster, kit card, boxed live card). The carousel itself
(autoplay, dots, swipe, pauses, one height, a11y) stays as F78 built it; Sign up free, the links and the ticks stay
still below. No new read and no clock for guests: every number is one Home already reads.

## Doc conflicts and decisions
None needs the owner beyond AC5's copy approval. Decisions and assumptions:

- **D1 Order** poster → live → winner → kit (spec scope 1). `pickSlides` loses `mix`; `MAX_SLIDES` 4. The poster's pill
  still names another drop than the live slide's (F78 D4, unchanged).
- **D2 One frame** for all four (`PosterFrame`): headline, a 176 px stage (280 px glow, shadow line at 136 px, the
  picture, one chip, the pill at 146 px), the line. Each slide is at least the design's 338 px tall, content centred;
  the grid row still makes every slide the tallest's height (F78 D10), so the button never moves.
- **D3 Amharic headline 36/54**, not the design's 36/46: F78 D24 (CLAUDE.md rule 8 and `checkScreen()` hold Amharic to
  line-height 1.5). The same for the 14 px line (`text-body-s` gives am 21 px). Listed under Deviations.
- **D4 Glow 280 px** as the spec says (F78 review D2 had shrunk the poster's to 220 px because the old slide cut it);
  if the screenshot shows it cut by the slide's edge, it is listed as a deviation with the size used.
- **D5 LIVE chip** (the owner, 6 Dec: "Red LIVE chip"): the design's red chip with the blinking white dot and the
  pulse, reading `hero.lvChip` "LIVE" / "ቀጥታ", never a time (Q1). `aria-hidden`: the pill already says LIVE, and the
  design's `lvClockL` label (a clock) goes.
- **D6 Taps**: on the live, winner and kit slides the stage (picture, chip, pill: 328 × 176) is the link — the drop's
  detail, the result, the kit's detail — named by its chip and pill; the headline and the line stay outside it. The
  poster has no link (F78). A swipe's click is still swallowed by the carousel (use-carousel `onClickCapture`).
- **D7 Pictures**: the API's image (`imageMedium ?? image`, through `safePhoto`), `object-contain` in the board's box: 150 × 120
  at 6 px for the live and winner pictures, 184 × 125 at 4 px for the kit's (design review D1); none (an unsafe host) → the stage without a picture, never another drop's. The poster keeps its
  phone drawing. The winner's tilt (6°) sits on an inner element so the float (transform) never undoes it.
- **D8 Motion** (spec scope 8), Web Animations as today (`loop.ts`, CSP): `bob` the poster phone (−8° → −6°, up 6 px,
  3.2 s), `float` every other picture (6 px, 3.6 s), `pulse` the 0:03 and LIVE chips (1 s), `blink` the live dots
  (1.2 s). Names now follow the design's classes (today's `float`/`bob` were swapped). Reduced motion: none.
- **D9 Winner** (scope 5): headline `hero.wnH1` as one rich message, "Won for <hl>{total}.</hl>" / "በ{total}
  <hl>አሸነፉ።</hl>" — the design's `wnH1a`/`wnH1b` put the amount on line 2 in en and line 1 in am, and
  `check-i18n` needs one key's placeholders in both languages. The total is `winnerSpentSantim`. Chip `hero.wChip`
  (yellow `--c-yellow-strong`, trophy). Pill `hero.pWin` "{product} · worth {worth}", the name alone without a worth.
  Line: `hero.wMath` "{entry} entry + {bids}." (F83's receipt rule `receiptEntry`: no paid entry it can show → `hero.wBids`
  "{bids}.") then `hero.wMax` "Most players don’t win, and no one spends over {max}." with `/config` `defaultDrop`'s
  max, left out without one — and, after money review M1, left out unless the winner's drop looks like it ran on those
  terms (its entry is `defaultDrop`'s and its spent ≤ the default max): `Winner` has no max of its own, and a drop's own
  terms win where one drop is shown (F25 review M1). The players count and the date go (not on the design). The product-name headline rule
  (F78 D7, "A new phone" only for a phone) goes: the new headline names no product.
- **D10 Live** (scope 4): headline `lvH1a`/`lvH1b`; pill `hero.pLive` "LIVE · {product} · {count} bidding" with the
  blinking dot, `hero.pLiveN` "LIVE · {product}" when launch mode hides the count (`useShowsCount`, F83 D4); line
  `hero.cSub` + `hero.fee` (the drop's own fee; a free drop says none, F78 D8).
- **D11 Kit** (scope 6): headline `ktH1a`/`ktH1b`; chip `kits.maxSpend` "Max spend {max}" (the design's `kbChip`, word for
  word in both languages, already F83's) from the kit's `maxSpendSantim`, none without one (0.13.40); pill: the
  briefcase and `hero.tNext` "{name} · {when}" (the design's `pKit` has the poster pill's form), `when` = F83's "Live
  now" or the date line. Line `hero.kSub` "{items} ({worth}) {phrase}." (`hero.kSubN` without a worth): items are F83's
  "{qty} × {name}" (`useItemLabel`, no plurals of API names) joined by `hero.kSep` "{a}, {b}" and, for the last,
  `hero.kList` "{rest} and {last}"; no items → the kit's name. `{phrase}` is `hero.kPhrase`, one ICU `select` on
  `product.category` (the owner, 6 Dec): GAMING, BARBER, CAFE, JUICE, TAILORING, other.
- **D12 Copy**: en and am pasted from the design's `t` objects by a script (no retyping; placeholders swapped for the
  design's sample values). Drafted (owner approval, AC5): the five other phrases and the fallback (en + am), the LIVE
  word, plus `kSep`/`kList`/`kSubN`/`wBids`/`pLiveN` (forms of design strings). Removed (unused, `check-i18n` fails
  unused keys): `hero.mH1a mH1b mSub mWin1 mWin2 wH1a wH1b wWhen wTag wHonest cEyebrow cH1 wWhenN worth` (`pWin` carries the
  worth now) and the kits block's
  hero-only `kits.sH1a sH1b maxL strip1 strip2 players` (only the old kit slide and mix strip read them).
- **D13 Money lines vs money-copy.md**: neither `wMax` ("no one spends over {max}") nor `kits.maxSpend` has a row in
  `docs/v2/money-copy.md`. `wMax` replaces F78's `hero.wHonest` ("nobody ever spends more than {max} on a drop") with the
  design's wording; `kits.maxSpend` is F83's unchanged. Both go to the owner with AC5's lines.
- **D14 Placeholder** height: the new board's 338 px + the viewport's 12 px + the 48 px dot row.
- Assumption: a kit's `product.category` carries its kind (contract: "GAMING … for business kits"); an unknown value
  takes the fallback phrase.

## Design
No contract operation, query, MSW handler or fixture changes. Data path unchanged: `HeroData` (hero.tsx) reads the
lists Home passes down, `useWinners`, `useDefaultDrop` (`/config`), and the server minute → `pickSlides` → `HeroSlides`
→ `SlideContent`. No idempotency key, no error code (a failed read only removes its slide, FRONTEND §9).

ETB amounts, all integer santim from the API, formatted with `useFormatEtb()` at render:
| Where | Value | Source |
|---|---|---|
| winner headline | spent | `Winner.winnerSpentSantim` |
| winner line | entry | `Winner.entryFeeSantim` via `receiptEntry` (F83 D5) |
| winner line | max | `/config` `defaultDrop.maxSpendSantim` (owner: "Keep it, default terms") |
| winner pill | worth | `Winner.referencePriceSantim` |
| live line | fee | the live drop's `entryFeeSantim` |
| kit chip | max | the kit's `maxSpendSantim` |
| kit line | worth | the kit's `product.referencePriceSantim` |

i18n (`home`, hero block): add `lvH1a lvH1b lvChip pLive pLiveN wnH1 wChip pWin wBids wMax ktH1a ktH1b kSub kSubN kSep
kList kPhrase`; change `wMath` (a full stop, as the design's line); keep `carL of fee cSub tH1a tH1b tNext tSub`.

## Screens and states
| Frame | Route | State | How the test reaches it | Screenshot |
|---|---|---|---|---|
| Guest home (poster hero slides) | `/` signed out | poster | mock db, dot 1 | `home-hero-poster-{en,am}` |
| 〃 | 〃 | live | mock db (a live drop), dot 2 | `home-hero-live-{en,am}` |
| 〃 | 〃 | winner | mock db (a winner), dot 3 | `home-hero-winner-{en,am}` |
| 〃 | 〃 | kit | mock db + `addKits(1)`, dot 4 | `home-hero-kit-{en,am}` |
| 〃 | 〃 | nothing live | live drops removed: poster, winner, kit | `home-hero-nolive-{en,am}` |
| 〃 | 〃 | one slide | no live, no winners, no kit | `home-hero-one-{en,am}` |
Sign up free at one y on every slide, en and am (F78 AC3), with and without a kit.

## Files
- `apps/miniapp/src/features/home/hero/pick-slides.ts` — order, no mix, 4 at most.
- `apps/miniapp/src/features/home/hero/pick-slides.test.ts` — AC1 order rules.
- `apps/miniapp/src/features/home/hero/slides.tsx` — the four poster slides on one frame.
- `apps/miniapp/src/features/home/hero/hero.test.tsx` — AC1 content rules; motion and a11y tests updated to the new slides.
- `apps/miniapp/src/features/home/hero/loop.ts` — loop names as the design's (`bob`, `float`).
- `apps/miniapp/src/features/home/hero/placeholder.tsx` — the new height.
- `apps/miniapp/src/features/home/hero/hero.tsx` — header comment only (reads unchanged).
- `packages/i18n/src/messages/home/{en,am}.json` — the hero block, and the kits block's hero-only keys removed (D12).
- `e2e/home-hero.spec.ts` — the new order and states, AC2 screens and AC3 (button y).
- `docs/tasks/F85/{plan,report}.md`, `spec.md` status.

## Acceptance criteria → tests
| AC | Test | Proves |
|---|---|---|
| 1 order | pick-slides.test `the order: poster, live, winner, kit` | the four in order |
| 1 nothing live | pick-slides.test `nothing live: poster, winner, kit` | no live slide |
| 1 skipped / no mix | pick-slides.test `each slide only with its data; never a mix` + existing V3-3 / kit tests | missing data drops a slide; no `mix` kind |
| 1 LIVE chip | hero.test `live: the LIVE chip, never a time` | chip text LIVE / ቀጥታ, no `\d:\d\d` |
| 1 kit phrase | hero.test `kit: one phrase per category, the fallback for any other` | 6 categories + OTHER, en and am |
| 1 winner line | hero.test `winner: spent in the headline, entry + bids, the max from /config` | numbers and `defaultDrop` max; none without it |
| 1 kit chip | hero.test `kit: the chip from the kit's own maxSpendSantim` | its own max, none without one |
| 1 launch | hero.test `launch mode: the live pill without a small count` | `pLiveN` under the threshold |
| 2 screens | e2e home-hero.spec `home-hero-{poster,live,winner,kit,nolive,one}-{en,am}` | `checkScreen()` green |
| 2 button y | e2e home-hero.spec `AC3: Sign up free never moves` (with and without a kit) | one y, one height |
| 3 reads | read log `?readlog=1` on `/` + hero.tsx's reads unchanged in the diff | no new read |
| 4 | `pnpm verify` | green |
| 5 | report.md "Copy for the owner" | PM approval before the merge |

## Risks
- **Money**: amounts only from the API and `/config`; `receiptEntry` keeps a line that can't add up from showing; tests
  pin each amount to its source (money-reviewer).
- **Live/clock**: none — no clock for guests; LIVE comes from the list's status.
- **Privacy**: the winner's handle only (never a phone), as today.
- **a11y**: the stage link is named by its chip and pill; decorative chips/glows `aria-hidden`; the carousel region,
  groups and dots unchanged; Amharic line-heights per D3; touch targets: the stage is 176 px tall.
- **Bundle**: the hero is its own lazy chunk; the slides get smaller (no cards, strips, avatars, item chips). Home's
  first load must not grow (size-limit).
- **Height**: a long Amharic kit line could make the tallest slide taller in am; all slides follow it, the button stays.

## Out of scope
The desktop Home, the bottom-nav styles, the signed-in Home, the vote (F81), any new read; `guest-home.tsx` spacing
below the hero (unchanged); `kit-parts.tsx` (used, not edited).

## Sub-tasks
None (M, one area, well under 1,500 lines).
