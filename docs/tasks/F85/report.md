# F85 report — the guest hero as four poster slides

## Review brief
- **What changed:** the guest Home's hero is now four poster slides in the owner's order — poster → live → winner → kit
  (`pick-slides.ts`: no `mix`, 4 at most) — all on one frame (`slides.tsx`: two-line headline with the mint band, a
  176 px stage with the 280 px glow, one picture, one chip, the shadow line and the white pill, one centred line).
  Each slide is at least 338 px and all share the tallest's height (`hero.tsx`).
- **Live:** the red LIVE chip (blinking dot, pulse; `hero.lvChip` LIVE / ቀጥታ), never a time; pill "LIVE · {product} ·
  {count} bidding" (`pLiveN` without the count in launch mode); `cSub` + the drop's own fee.
- **Winner:** "Won for {spent}" (`hero.wnH1`, one rich message: the amount is on line 2 in en, line 1 in am); chip
  "Winner · {handle}"; pill "{product} · worth {worth}"; line "{entry} entry + {bids}. Most players don't win, and no one
  spends over {max}." with F83's `receiptEntry` and `/config` `defaultDrop`'s max.
- **Kit:** chip `kits.maxSpend` from the kit's own `maxSpendSantim`; pill briefcase + "{name} · {when}"; line "{items}
  ({worth}) {phrase}." with one ICU `select` phrase per category (owner, 6 Dec) and the fallback.
- **Copy:** `packages/i18n/src/messages/home/{en,am}.json` — the hero block, plus the kits block's six hero-only keys
  removed (check-i18n fails unused keys). Amharic pasted from the design's `t` objects by script.
- **Risk:** money lines (every amount from its API field), the layout height in Amharic, the e2e's button y.
- **Owner's calls (given up front):** "Red LIVE chip"; "One phrase per category". Pending: AC5 copy approval (below).
- **Not done:** desktop Home, signed-in Home, the vote (F81), any new read; `guest-home.tsx` spacing under the hero.

## Automated gate
| Check | Result | Command |
|---|---|---|
| unit (hero) | PASS 48/48 + pick-slides 11/11 | `pnpm vitest run src/features/home/` (196/196 for home) |
| hero e2e + screens | PASS 16/16, `checkScreen()` green | `playwright test --project=static e2e/home-hero.spec.ts` |
| check | PASS (root 431; typecheck, lint, unit, golden, i18n keys, contract types, format, static export) | `pnpm check` |
| build (live) | PASS: static export OK, no MSW in out/ | `pnpm build` |
| size | PASS: `/` 288.23 kB, `/drop` 289.68 — the same as main after F76 (the hero is a lazy chunk); every route under 290 | `pnpm size` |
| Home e2e | PASS 102/102, 0 flaky: home, home-hero, home-signed-in, shell, api-calls | `playwright test --project=static …` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 order poster → live → winner → kit | PASS | pick-slides.test "the order: poster, live, winner, kit (four at most)" |
| 1 nothing live: poster → winner → kit | PASS | pick-slides.test "nothing live: poster, winner, kit"; e2e home-hero-nolive |
| 1 each slide skipped without its data, never a mix | PASS | pick-slides.test "each slide only with its data, never faked, and never a mix slide" |
| 1 LIVE chip never a time | PASS | hero.test "live: the LIVE chip, never a time…", "live in Amharic: the chip reads ቀጥታ…" |
| 1 kit phrase per category + fallback | PASS | hero.test "kit: one phrase per category, the fallback for any other…, en and am" |
| 1 winner line adds up, max from `/config` | PASS | hero.test "winner: spent in the headline, … the max from /config", "winner without a paid entry…" |
| 1 kit chip from `maxSpendSantim` | PASS | hero.test "kit: … the chip from the kit's own maxSpendSantim…", "kit without maxSpendSantim…" |
| 1 launch mode hides the live count | PASS | hero.test "launch mode: the live pill without a small count…" |
| 2 screens en + am, `checkScreen()` | PASS | `home-hero-{poster,live,winner,kit,nolive,one}-{en,am}.png` |
| 2 Sign up free at one y | PASS | e2e "AC3: Sign up free never moves" (en, am) and "AC3 with a kit…" (en, am; also ≥ 338 px) |
| 3 request count not higher | PASS | e2e api-calls "(a) cold start → Home, signed out": `{"total":4,"GET /config":1,"GET /drops":2,"GET /winners":1}`, main's budget; `HeroData`'s reads unchanged in the diff, `slides.tsx` calls no query |
| 4 `pnpm verify` | pending | |
| 5 owner's copy approval | waiting | "Copy for the owner" below, sent to the PM |

## Tests proven
Each broken once in `slides.tsx` / `pick-slides.ts`, run, restored (script in the session's scratchpad):
| Test | What was broken | Result |
|---|---|---|
| live: the LIVE chip, never a time… · live in Amharic… | the chip reads `0:47` | 2 failed |
| kit: one phrase per category… · kit: the headline… · kit in Amharic… | the phrase always `OTHER` | 3 failed |
| winner: … the max from /config | the max a literal 16,800 | 1 failed |
| kit: … the chip from the kit's own maxSpendSantim | the chip a literal 16,800 | 1 failed |
| launch mode: the live pill without a small count… | `shows()` ignored | 1 failed |
| the order: poster, live, winner, kit | winner pushed before live | 1 failed |
| each slide only with its data… never a mix slide (+7 others) | a `mix` slide put back first | 8 failed |
| winner without a paid entry it can show… | `receiptEntry` bypassed | 1 failed |

## Screens
All at 360 × 800, `e2e/screenshots/` (not committed):
| Frame | State | am | en | Matches |
|---|---|---|---|---|
| Guest home (poster hero slides) | poster | home-hero-poster-am | home-hero-poster-en | yes |
| 〃 | live | home-hero-live-am | home-hero-live-en | yes (LIVE chip per the owner) |
| 〃 | winner | home-hero-winner-am | home-hero-winner-en | yes |
| 〃 | kit | home-hero-kit-am | home-hero-kit-en | yes |
| 〃 | nothing live (poster naming the next drop; winner, kit after) | home-hero-nolive-am | home-hero-nolive-en | yes |
| 〃 | one slide (no dots) | home-hero-one-am | home-hero-one-en | yes |
The mock's product pictures are its placeholder squares; real drops show their photos in the same 184 × 128 box.

## Copy for the owner (AC5)
Drafted, for approval through the PM before the merge (en | am):
| Key | en | am |
|---|---|---|
| LIVE chip (`hero.lvChip`) | LIVE | ቀጥታ |
| GAMING (design's) | to open your own game zone | የራስዎን ጌም ዞን ይክፈቱ |
| BARBER | to open your own barber shop | የራስዎን ፀጉር ቤት ይክፈቱ |
| CAFE | to open your own café | የራስዎን ካፌ ይክፈቱ |
| JUICE | to open your own juice bar | የራስዎን ጭማቂ ቤት ይክፈቱ |
| TAILORING | to open your own tailor shop | የራስዎን የልብስ ስፌት ቤት ይክፈቱ |
| any other | to start your own business | የራስዎን ንግድ ይጀምሩ |
The line around them (the design's): "2 × Smart TV, 2 × PS5 and 4 × Controller (ETB 230,000) to open your own game zone." /
"2 × Smart TV፣ 2 × PS5 እና 4 × Controller (ETB 230,000)፤ የራስዎን ጌም ዞን ይክፈቱ።"
Amharic built from the design's and the app's own words (የራስዎን … ይክፈቱ, የፀጉር ቤት, የጭማቂ ቤት, የልብስ ስፌት, ንግድ, ይጀምሩ);
only ካፌ was typed. "ቡና ቤት" was avoided for café: in everyday Amharic it often means a bar.

Money lines (plan D13), the design's wording, with no row in `docs/v2/money-copy.md`:
- `hero.wMax` "Most players don’t win, and no one spends over {max}." / "አብዛኞቹ ተጫዋቾች አያሸንፉም፤ ማንም ከ{max} በላይ አያወጣም።"
  (replaces F78's `hero.wHonest` "…nobody ever spends more than {max} on a drop.");
- `kits.maxSpend` "Max spend {max}" / "ቢበዛ ወጪ {max}" (F83's, unchanged, as the kit chip).

## Review findings
(after the panel)

## Gaps
- The phase-1 project-lead scope step was skipped: the PM scoped F85 the same day (spec, size M, reviewers named).

## What changed
(at the end)

## Deviations from the design
- Amharic headline 36/54, not 36/46 (F78 D24: CLAUDE.md rule 8, `checkScreen()`); the 14 px line is 21 px in Amharic.
- The live chip reads LIVE / ቀጥታ with no time (the owner, 6 Dec 2026, Q1); its clock label (`lvClockL`) is gone.
- The glow uses the app's `--glow-mint` token (0.28 alpha) for the design's 0.30.
- The dots row and its gap to Sign up free stay as F78 built them (48 px tap targets; `guest-home.tsx` out of scope).
- The design's winner headline keys (`wnH1a`/`wnH1b`) are one message, `hero.wnH1` (placeholders must match per key).

## Contract requests
None.

## Follow-ups
(at the end)
