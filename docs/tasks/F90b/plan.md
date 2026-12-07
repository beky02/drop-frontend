# F90b plan — sync 0.13.45 and fill in the rich prize content F90 hides

**Auto-approved** (chain mode, `/task F90b auto`, started by the PM, 7 Dec 2026). Worktree
`f28a-live-room-resume-e71013`, branch `task/F90b-rich-prize-content` from local main 04337b6a. The sync is the first
commit (`105b9815 contracts: sync 0.13.45`, the owner's "Yes, sync it"), then request 027 marked `synced` (`eee79055`).

**The lead's scope** (project-lead, mode scope): ready to plan, M (~2 h), no split. Spec fixes applied to the spec's
frontmatter: lane B (the PM's), `touches_security: true`, `owns` corrected (the mocks are under `packages/api/**`; adds
`dropMore`, request 027 and the smoke file). Backlog rows: **left** Q7 (`preloadDetailChunks()`: four test files outside
this diff's need), L2 (Coming up next on the server's clock: it would bring the live-clock reviewer for one line; stays a
follow-up), Q4 (one copy helper), D5, M2, D1, Q8, Q2, L3, D6, D7 and USED/REFURBISHED (no words given). **Taken** in
spirit, Q5: every new absence check asserts a lower block first. No admin product mocks exist (nothing to extend).

## Understanding
drop-backend's B36 (contract 0.13.45, request 027) adds the prize content F90 had to hide: a description, four key-fact
tiles, a product's highlights, each kit row's note, value and picture, a kit's business ideas, the thumbnails' own 160 px
photos, and how many joined in the last hour. F90b draws each of them where the owner's MIX boards put them
(`docs/tasks/F90/design/V3DropDetailMix.dc.html`), on the server's data only, shown as text. Staging still answers 0.13.44
until the owner's redeploy, so every new member is read as possibly absent, and the page then looks exactly as F90 left
it. The mocks carry the board's samples so the screens show every block.

## Doc conflicts and decisions
Settled by the sources (no question needed):
- **Avatars dropped** (request 027: no joiners' initials on a shared answer): the joined line is the count only.
- **The kit row's value is the row's total** (`valueSantim`, never × `qty`, contract and spec). "Total value" stays
  `referencePriceSantim` (F90's line): when every row has a value, the contract makes their sum equal it (a 422 at admin
  create otherwise), so the rows add up to the line by construction; a test proves it on the board's kit.
- **Prize text is one language** (the owner's answer on 027): the Amharic screens show the admin's text as given
  (English in the mocks, as the board's en samples); only our own labels are translated.
- **Specs in the order received** (B36 scope 10): `Object.entries(specs)` already keeps it; a test with word keys out of
  alphabetical order guards it. Integer-like keys would be reordered by JavaScript (the changelog's note); spec keys are
  words, so nothing to do beyond the test.
- **Spec metadata** (the lead's fixes 1, 2, 7): lane B, `owns` corrected, `touches_security: true`.
- **Launch mode on the page's player count** (the lead's owner question 1): today the when card's "N players" never hides
  under launch mode (F83 plan D4: Home only). The contract tells the app to hide the joined line with its
  `registeredCount`; F90b does exactly that and leaves the players count as it is. Whether the drop page's player count
  should follow launch mode too is a product rule: an ask for the owner (report), not a blocker.

PM decisions (design and technical details, mine to make):
- **D1 · The joined line** sits in the when card under the date line, as the board draws it for an upcoming drop
  (`notLive`), behind a 1 px line, the count only: "318 joined in the last hour" / "ባለፈው ሰዓት 318 ተቀላቀሉ". Only for a
  SCHEDULED (or DRAFT) drop: the board's live state puts "Last taps" there (the live board's own task). Hidden at 0, and
  while `display.launchMode` is on when `registeredCount` is below `minPlayersToShow` (the contract's rule: the drop's
  size decides: `live.lobby?.registeredCount ?? drop.registeredCount`, as the players line reads it; never Home's stricter
  `showsCount`, which also hides a SCHEDULED drop's small count with launch mode off). Until `/config` answers, judged as launch mode on with 50 (Home's `UNTIL_CONFIG` rule: a moment hidden
  costs nothing). It is in the when card, so in the first load (a few lines and one key in `dropDetail`), not the lazy
  chunk.
- **D2 · Thumbnails** (B36 scope 11): when `imagesSmall` is as long as `images`, thumbnail i is `imagesSmall[i]` (https
  only, else that photo's big URL); otherwise today's rule (the first from `imageSmall`, the rest the big photos). The
  big photo and the https filter are unchanged; a photo whose big URL isn't https drops with its thumbnail (index pairs
  kept).
- **D3 · About the prize** order, as the board: the description (a paragraph, `\n` kept with `white-space: pre-line`,
  plain text), Key facts (a 2-column grid of tiles: the value big, the label under it, in the admin's order, at most 4),
  Highlights (product only: a mint dot, the title bold, "— line"), then F90's specifications, condition, warranty and
  delivery. The heading shows when any of these shows (F90's S2 rule extended).
- **D4 · Kit rows**: the row's picture is the item's `imageSmall` (https only) as a 52 px photo, else F90's category
  picture; under the name, the note (one line, the board's 12 px grey; 13 px in Amharic); the value on the right
  (`formatEtb`), when given. A row without them is F90's row.
- **D5 · Start your business**: the board's mint card under the kit card (rocket icon, title, a tick before each idea),
  KIT only, hidden when `businessIdeas` is empty. Its own block beside the kit's, not inside it, so it never depends on
  the item list.
- **D6 · Possibly absent**: every new member read through one helper (`content.ts`: `?? null`, `?? []`, `?? 0`), typed
  so a 0.13.44 answer (members missing) renders F90's page. Tested with a product that lacks every new member.
- **D7 · The smoke (AC 4)**: one new step in `e2e/live-backend.smoke.ts` that finds a drop on local drop-backend whose
  product has B36 content (`description` or `keyFacts`), opens its Detail and checks the description, a key fact and a
  highlight on screen, and the spec keys in the server's order. With no such product it skips and says so (Gaps).
  Outside `owns` (the smoke file is shared): one test appended, nothing else touched.

## Design
- **Contract** → `packages/api` (regenerated by the sync): `Schemas["Product"]` gains `imagesSmall`, `description`,
  `keyFacts`, `highlights`, `businessIdeas`; `Schemas["KitItem"]` gains `note`, `valueSantim`, `imageSmall`;
  `Schemas["DropDetail"]` gains `joinedLastHour`. No new operation, query or key: `GET /drops/{id}` (the drop's own
  query, unchanged) carries it all.
- **Mocks** (`packages/api/src/mocks/areas/drops/fixtures.ts`): the LG TV gets the board's description, 4 key facts,
  4 highlights, `imagesSmall` for both photos and `joinedLastHour: 318`; the Galaxy gets the board's phone sample
  (description, tiles, highlights). The e2e kit (`e2e/detail-mix.spec.ts`) and the unit kit (`asKit`) get the board's
  rows (2 × 43" Smart TV ETB 76,000, 2 × PlayStation 5 ETB 136,000, 4 × DualSense controller ETB 18,000 = ETB 230,000),
  notes, business ideas, description and tiles.
- **Feature** (`apps/miniapp/src/features/drop/`):
  - `content.ts` (new, tiny, pure): `prizeContent(product)` and `kitRow(item)` with the absent-member defaults;
    `showsJoined(drop, display)`.
  - `detail-stage.tsx`: `photosOf` pairs `imagesSmall[i]` (D2).
  - `detail-facts.tsx`: `WhenCard` takes `display` and draws the joined line (D1).
  - `drop-detail.tsx`: passes `config.fromServer ? config.display : UNTIL_CONFIG-like` to the when card.
  - `detail-more.tsx` (the lazy chunk): About's description, key facts, highlights (D3); kit rows (D4); Start your
    business (D5).
- **Copy** (en + am, Amharic copied from the board by script, never retyped):
  - `dropDetail.joinedHour`: `{count, plural, other {# joined in the last hour}}` / `{count, plural, other {ባለፈው ሰዓት # ተቀላቀሉ}}`
    (plural form in both, F90's placeholder-check lesson);
  - `dropMore.keyFactsTitle` Key facts / ዋና ዋና መረጃዎች; `dropMore.highlightsTitle` Highlights / ዋና ዋና ባህሪያት;
    `dropMore.highlightLine` "— {line}" in both; `dropMore.bizTitle` Start your business / ሥራዎን ይጀምሩ.
  - No money copy: the kit row's value is a number (`formatEtb(valueSantim)`), "Total value" is F90's approved key.
- **Money**: integer santim from the API, `formatEtb` at render; no sum or product computed for display.
- **Clock, live, idempotency**: untouched (no countdown, socket, join or key changes).
- **Errors**: none new; absent members fall back to F90's page.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| Mix · drop, upcoming (signed in) | `/drop?code=` | the TV with description, 4 tiles, 4 highlights, joined 318 | `e2e/detail-mix.spec.ts` drop (mock fixtures) | `detail-mix-drop{,-end,-full}-{am,en}.png` |
| Mix · drop, upcoming (signed in) | `/drop?code=` | photo 3 tapped (thumbnails from `imagesSmall`) | same spec, drop | `detail-mix-drop-photo3-{am,en}.png` |
| Mix · business kit, upcoming (signed in) | `/drop?code=` | the Game zone kit: rows with note, value and picture, Total value, Start your business, description, tiles | same spec, kit | `detail-mix-kit{,-end,-full}-{am,en}.png` |
| Mix · drop, signed out | `/drop?code=` | guest: the blocks as the drop's | same spec, guest | `detail-mix-guest{,-end,-full}-{am,en}.png` |

## Files
- `contracts/**`, `packages/api/src/schema.d.ts`, `packages/api/src/implemented.gen.ts`, `packages/live/src/ws-types.ts`:
  the sync (done).
- `docs/contract-requests/027-rich-prize-content.md`: `synced` (done).
- `packages/api/src/mocks/areas/drops/fixtures.ts`: the board's samples on the TV and the Galaxy.
- `apps/miniapp/src/features/drop/content.ts` (+ `content.test.ts`): the absent-member defaults and the joined rule.
- `apps/miniapp/src/features/drop/detail-stage.tsx`: thumbnails from `imagesSmall`.
- `apps/miniapp/src/features/drop/detail-facts.tsx`: the joined line.
- `apps/miniapp/src/features/drop/drop-detail.tsx`: the display passed to the when card.
- `apps/miniapp/src/features/drop/detail-more.tsx`: description, key facts, highlights, kit rows, Start your business.
- `apps/miniapp/src/features/drop/detail-mix.test.tsx`: the blocks present and absent, the kit's total, spec order, the
  joined line, thumbnails.
- `packages/i18n/src/messages/dropDetail/{en,am}.json`, `packages/i18n/src/messages/dropMore/{en,am}.json`: the keys above.
- `e2e/detail-mix.spec.ts`: the kit's B36 rows and ideas; assertions that each block is on screen.
- `e2e/live-backend.smoke.ts` (outside `owns`, D7): one appended step for AC 4.
- `docs/tasks/F90b/{plan,report}.md`, `spec.md` status.

## Acceptance criteria → tests
| AC | test | how it proves it |
|---|---|---|
| 1 | `e2e/detail-mix.spec.ts` `detail-mix-{drop,kit,guest}-{en,am}` | each block asserted on screen before `checkScreen()` (axe, text size, targets, overflow, privacy) at 360 × 800, both languages; screenshots compared with the board |
| 2 | `detail-mix.test.tsx` "About the prize: the description with its line breaks, as text" | the paragraph's text keeps `\n`; an HTML-looking description shows as text, no element made |
| 2 | "the key facts: four tiles, the value over its label, in the server's order" / "no key facts, no heading" | present and absent |
| 2 | "a product's highlights: the title, then its line" / "no highlights, no heading; a kit never has them" | present and absent |
| 2 | "each kit row's note, value and picture; the rows add up to Total value" / "a row without them is the item alone, with the category picture" | present and absent; sum of the rows' `valueSantim` = `referencePriceSantim` shown; an http `imageSmall` falls back |
| 2 | "Start your business: the kit's ideas" / "none, no card" | present and absent |
| 2 | "N joined in the last hour, the count only" / "hidden at 0" / "hidden in launch mode below the threshold, shown at it" / "never on a live drop" | the joined rule; `content.test.ts` `showsJoined` table |
| 2 | "thumbnails from imagesSmall when it matches images; else the big photos" | thumbnail srcs |
| 2 | "specs in the order received (word keys out of alphabetical order)" | row order |
| 2 | "a 0.13.44 answer (no new members) draws F90's page" | no crash, blocks hidden (the lead's fix 5) |
| 2 | "the row's value is its total: 2 × PlayStation 5 is ETB 136,000, never × qty" | the lead's fix 6 |
| 3 | `pnpm verify` | the final run |
| 4 | `e2e/live-backend.smoke.ts` "F90b: Detail on drop-backend — the product's B36 content" | against local drop-backend, a B36 product |

## Risks
- **Privacy/security**: every new text is admin text shown as React text (no `dangerouslySetInnerHTML`, no Markdown, no
  links); item pictures only `https://` (the server checks hosts at create; the app checks the scheme). security-reviewer.
- **Money**: the row value is the server's total, never × qty; Total value unchanged. Tested.
- **Bundle**: the lazy chunk grows (its own); the first load gains the joined line and the thumbnail pairing (a few hundred
  bytes). The gate is 300 kB per route (the owner, 7 Dec); `/drop` was 289.62.
- **Staging on 0.13.44**: absent members tested (D6).
- **Accessibility**: tiles and highlights are plain text in lists; the joined line is static text (not live); Amharic
  ≥ 13 px via `useSmall`.

## Out of scope
- The live board's "Last taps" and the guest kit board (their own tasks); an Amharic copy of the prize text (the owner's
  "One language"); USED/REFURBISHED words; the help card's real link; F90's other follow-ups (D5 date line, Q2 re-renders,
  Q4 copy helper, Q5/Q7/Q8 test helpers) unless the lead's scope folds one in.

## Sub-tasks
None (M, ~2 h).
