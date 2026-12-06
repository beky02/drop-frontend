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
  could spend over {max} on this drop." (only on `/config` `defaultDrop`'s terms, review M1), with F83's `receiptEntry`.
- **Kit:** chip `kits.maxSpend` from the kit's own `maxSpendSantim`; pill briefcase + "{name} · {when}"; line "{items}
  ({worth}) {phrase}." with one ICU `select` phrase per category (owner, 6 Dec) and the fallback.
- **Copy:** `packages/i18n/src/messages/home/{en,am}.json` — the hero block, plus the kits block's six hero-only keys
  removed (check-i18n fails unused keys). Amharic pasted from the design's `t` objects by script.
- **Risk:** money lines (every amount from its API field), the layout height in Amharic, the e2e's button y.
- **Owner's calls (given up front):** "Red LIVE chip"; "One phrase per category". AC5: the owner approved all the copy (below).
- **Not done:** desktop Home, signed-in Home, the vote (F81), any new read; `guest-home.tsx` spacing under the hero.

## Automated gate
| Check | Result | Command |
|---|---|---|
| unit (hero) | PASS 48/48 in two files (hero.test 37 + pick-slides 11); after the review fixes 50/50 | `pnpm vitest run src/features/home/hero/` (196/196 for home before the fixes) |
| hero e2e + screens | PASS 16/16, `checkScreen()` green | `playwright test --project=static e2e/home-hero.spec.ts` |
| check | PASS (root 431; typecheck, lint, unit, golden, i18n keys, contract types, format, static export) | `pnpm check` |
| build (live) | PASS: static export OK, no MSW in out/ | `pnpm build` |
| size | PASS: `/` 288.23 kB, `/drop` 289.68 — the same as main after F76 (the hero is a lazy chunk); every route under 290 | `pnpm size` |
| Home e2e | PASS 102/102, 0 flaky: home, home-hero, home-signed-in, shell, api-calls | `playwright test --project=static …` |
| final verify, run 1 (6 Dec 20:28, under final-verify.lock, AC power; `git merge main`: already up to date at 711f8b5c) | FAIL in `pnpm check` only: `me-refetch.test.tsx` "reads it again on a return to the app once its copy is 10 s old…" expected 1 `/me` read, got 2 (2395/2396). Outside F85 (notifications; F85's diff is `home/hero`, the home messages, `e2e/home-hero.spec.ts`); green 3/3 alone | `pnpm verify` |
| that step re-run, then verify's remaining steps (20:31–20:44) | PASS: check (30/30 turbo tasks; root 431, miniapp 2396/2396); build; size, every route under 290 (`/` 288.24 kB, `/drop` 289.68, as main); e2e live 106 passed; build:mock; e2e static 1068 passed, 1 flaky (`live-room.spec.ts:142` live-joined-toast-am, outside F85, green on retry); e2e dev 2 passed; turbo cache pruned (2.5 GB freed, 3.0 GB kept) | verify's steps after its first clean: `pnpm run check && pnpm run build && pnpm run size && playwright test --project=live && pnpm run build:mock && playwright test --project=static && E2E_DEV=1 playwright test --project=dev && node scripts/clean-test-caches.mjs --after-verify` |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 order poster → live → winner → kit | PASS | pick-slides.test "the order: poster, live, winner, kit (four at most)" |
| 1 nothing live: poster → winner → kit | PASS | pick-slides.test "nothing live: poster, winner, kit"; e2e home-hero-nolive |
| 1 each slide skipped without its data, never a mix | PASS | pick-slides.test "each slide only with its data, never faked, and never a mix slide" |
| 1 LIVE chip never a time | PASS | hero.test "live: the LIVE chip, never a time…", "live in Amharic: the chip reads ቀጥታ…" |
| 1 kit phrase per category + fallback | PASS | hero.test "kit: one phrase per category, the fallback for any other…, en and am" |
| 1 winner line adds up, max from `/config` | PASS | hero.test "winner: spent in the headline, … the max from /config", "winner without a paid entry…", "winner on other terms than /config's (review M1)…" |
| 1 kit chip from `maxSpendSantim` | PASS | hero.test "kit: … the chip from the kit's own maxSpendSantim…", "kit without maxSpendSantim…" |
| 1 launch mode hides the live count | PASS | hero.test "launch mode: the live pill without a small count…" |
| 2 screens en + am, `checkScreen()` | PASS | `home-hero-{poster,live,winner,kit,nolive,one}-{en,am}.png` |
| 2 Sign up free at one y | PASS | e2e "AC3: Sign up free never moves" (en, am) and "AC3 with a kit…" (en, am; also ≥ 338 px) |
| 3 request count not higher | PASS | e2e api-calls "(a) cold start → Home, signed out": `{"total":4,"GET /config":1,"GET /drops":2,"GET /winners":1}`, main's budget; `HeroData`'s reads unchanged in the diff, `slides.tsx` calls no query |
| 4 `pnpm verify` | PASS | the final verify after the fixes: its one `pnpm check` failure is outside F85 and passed on the step's re-run (the gate rule); build, size, e2e live 106, static 1068 (1 flaky outside F85), dev 2 all green (Automated gate) |
| 5 owner's copy approval | PASS: "Approve all" (the LIVE word, the six kit endings, the line form) and "Approve as written" (the max line with "on this drop", 11413565), the owner via the PM, 6 Dec 2026 | "Copy for the owner" below |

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
**The owner's answer (via the PM, 6 Dec 2026):** "Approve all" — the LIVE chip (LIVE | ቀጥታ), the six kit endings in en
and am exactly as sent, and the line form "{items} ({worth}) {phrase}." / "{items} ({worth})፤ {phrase}።". On the max
line: "Add 'on this drop'", keeping M1's condition (shown only for a drop on the default terms). The new pair, drafted
from the design's line, approved by the owner as written (via the PM, 6 Dec 2026: "Approve as written", on 11413565):
- en `hero.wMax`: "Most players don’t win, and no one could spend over {max} on this drop."
- am `hero.wMax`: "አብዛኞቹ ተጫዋቾች አያሸንፉም፤ በዚህ ጨረታ ማንም ከ{max} በላይ አያወጣም።" ("በዚህ ጨረታ" taken from the app's own
  "በዚህ ጨረታ ማንም አልተጫረተም።"; the verb kept as the design's "አያወጣም")

Drafted, for approval through the PM before the merge (en | am). Forms of the design's strings (plan D12):
`hero.pLiveN` "LIVE · {product}" / "ቀጥታ · {product}" (launch mode's pill, without the count); `hero.wBids` "{bids}." /
"{bids}።" (a receipt without a paid entry); `hero.kSubN` "{items} {phrase}." / "{items}፤ {phrase}።" (no worth);
`hero.kList` "{rest} and {last}" / "{rest} እና {last}"; `hero.kSep` "{a}, {b}" / "{a}፣ {b}".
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
- `hero.wMax` — first the design's "…no one spends over {max}." / "…ማንም ከ{max} በላይ አያወጣም።", now with the owner's "on
  this drop" (above); it replaces F78's `hero.wHonest` "…nobody ever spends more than {max} on a drop.";
- `kits.maxSpend` "Max spend {max}" / "ቢበዛ ወጪ {max}" (F83's, unchanged, as the kit chip).

## Review findings
Panel on 77ae1065: spec-verifier PASS, quality-reviewer PASS, design-match PASS, money-reviewer FAIL (M1). Fixes in
87b164b4, not re-reviewed (one review pass: each fix proven by a test, below).
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| M1 | money | MAJOR | "no one spends over {max}" used `/config`'s max for any winner, false for a drop on other terms (the mock's ETB 20 entry winner, capped at ETB 178) | fixed in 87b164b4: the sentence only when the winner's entry is `defaultDrop`'s and its spent ≤ the default max, else the receipt alone (plan D9) |
| M2 | money | MINOR | the live fee test used the helper's ETB 10, the same as `/config`'s | fixed in 87b164b4: the live drop's fee is ETB 25 |
| Q1 | quality | MINOR | motion tests counted calls, not which element runs which loop | fixed in 87b164b4: the phone's bob keeps −8°; the winner's float is on the box, the 6° tilt inside |
| Q2 | quality | MINOR | lines checked by substring; the kit pill's day not pinned | fixed in 87b164b4: exact lines (`toBe`), the kit pill never Live now/Today/Tomorrow two days out |
| Q3 | quality | MINOR | `useItemsLine` in kit-parts.tsx is now dead | follow-up: kit-parts.tsx is outside F85's `owns` |
| Q4 | quality | MINOR | `ItemChips`' `onMint` is now always false | follow-up: kit-parts.tsx, outside `owns` |
| Q5 | quality | MINOR | `MAX_SLIDES` and its slice can't cut anything | fixed in 87b164b4: removed; the test checks two of each still give one slide each |
| Q6 | quality | MINOR | a second `isRunning` in slides.tsx | fixed in 87b164b4: drops-filter's |
| Q7 | quality | MINOR | no test of the pictures' sources | fixed in 87b164b4: imageMedium first, image else, none for an unsafe one (chip and pill stay) |
| D1 | design | MINOR | the winner's tilted picture in the 184 × 128 box touched the headline's band | fixed in 87b164b4: the board's 150 × 120 box at 6 px for the live and winner pictures, 184 × 125 for the kit |
| D2 | design | MINOR | chip and shadow rgba values inline | rejected: the board's own one-offs, kept inline so the shared stylesheet gets no utility (the 290 kB gate, as F77/F78); listed under Deviations |
| D3 | design | MINOR | the nothing-live screen showed slide 1, the same as the poster screen | fixed in 87b164b4: shown on its kit, third of three dots |
| S1 | spec | MINOR | README's F85 row says in_progress | rejected: lane mode, the PM owns docs/tasks/README.md |
| S2 | spec | MINOR | the unit count and the AC4 row | fixed in this report |
| S3 | spec | MINOR | plan.md kept `worth`, which was removed | fixed in plan.md (D12) |
| S4 | spec | MINOR | plan D12 promised `pLiveN`/`wBids` etc. to the owner | fixed: added to "Copy for the owner" |

Notes, no decision needed:
- S5: the six removed `kits.*` keys are a second block in the files F81 also edits (plan D12); the PM merges.
- money: the cross-slide case — "no one spends over ETB 168" beside a kit whose own max is higher — goes to the owner with AC5.
- quality: `receiptEntry` checks entry ≤ spent, not the ladder (F83 D5, unchanged).
- design/a11y: the headline is an `h2` (F78's; the page's heading order).

Fix proofs (each fix's test, run with the fix taken out, then restored):
| Fix | Test | Without the fix |
|---|---|---|
| M1 | "winner on other terms than /config's (review M1)…" | red: "…6 bids. Most players don’t win, and no one spends over ETB 168." ≠ "ETB 20 entry + 6 bids." (also red before the fix, in its own run) |
| M2 | "live: the LIVE chip, never a time…" | red with the fee a literal 1000 |
| Q1 | "with motion on, each slide's loops…" | red with the tilt moved onto the floating box |
| Q7 | "each slide's own picture (plan D7)…" | red with the live picture ignoring imageMedium |

## Gaps
- The phase-1 project-lead scope step was skipped: the PM scoped F85 the same day (spec, size M, reviewers named).
- The final verify's first run failed one unit test outside F85, `me-refetch.test.tsx` (F57's return read: 2 `/me` reads where
  1 is expected), green 3/3 alone and in the re-run; not investigated here (outside `owns`).
- One flaky e2e outside F85: `live-room.spec.ts:142` live-joined-toast-am (static), green on its retry.
- The review fixes (87b164b4) and the "on this drop" line (11413565) are not re-reviewed (one review pass); each is
  proven by a test that fails without it.

## What changed
- `apps/miniapp/src/features/home/hero/pick-slides.ts`: poster → live → winner → kit, one of each, each only with its
  data; no mix slide, no `MAX_SLIDES`.
- `slides.tsx` (rewritten): one poster frame for all four — the two-line headline with the mint band, the 176 px stage
  with the 280 px glow, one picture, one chip, the shadow line, the white pill, one centred line; the red LIVE chip;
  the winner's receipt, with "…on this drop" only on `/config`'s terms (M1); the kit's phrase per category and its own max.
- `hero.tsx`: passes `/config` `defaultDrop`'s fee and max to the slides; every slide ≥ 338 px, all at the tallest's height.
- `loop.ts`: the phone's bob and the 6 px float; `placeholder.tsx`: the board's height for 338 px slides.
- `packages/i18n/src/messages/home/{en,am}.json`: the hero's new keys; the mix, old winner and card keys and six hero-only
  `kits.*` keys removed.
- Tests: `hero.test.tsx` (the F85 block), `pick-slides.test.ts` (50 with it), `e2e/home-hero.spec.ts` (four kinds, nothing
  live on its kit, AC3 with heights ≥ 338).
- Docs: the spec's status, plan.md D1–D14, this report.

## Deviations from the design
- Amharic headline 36/54, not 36/46 (F78 D24: CLAUDE.md rule 8, `checkScreen()`); the 14 px line is 21 px in Amharic.
- The live chip reads LIVE / ቀጥታ with no time (the owner, 6 Dec 2026, Q1); its clock label (`lvClockL`) is gone.
- The glow uses the app's `--glow-mint` token (0.28 alpha) for the design's 0.30.
- The chips' and the shadow line's shadows are the board's rgba values inline (no token for them; design review D2):
  Home's one-offs stay out of the shared stylesheet, as F77/F78's glows.
- The live and winner slides show the drop's own photo in the board's 150 × 120 box, the kit's in its 184 × 125 box,
  where the board draws a phone or a game zone.
- The dots row and its gap to Sign up free stay as F78 built them (48 px tap targets; `guest-home.tsx` out of scope).
- The design's winner headline keys (`wnH1a`/`wnH1b`) are one message, `hero.wnH1` (placeholders must match per key).

## Contract requests
None.

## Follow-ups
- Q3/Q4: remove `useItemsLine` and `ItemChips`' `onMint` from `features/home/kit-parts.tsx`, dead since F85 (outside
  `owns`).
- S5: the six removed `kits.*` keys sit in the message files F81 also edits: the PM's merge.
- `me-refetch.test.tsx` failed once in a full verify (2 `/me` reads for 1 on the return within 10 s): watch it; the
  flake-triager if it repeats.
- The cross-slide max (the winner's ETB 168 beside a kit whose own max is higher) is answered by the owner's "on this
  drop" (AC5): nothing open.
