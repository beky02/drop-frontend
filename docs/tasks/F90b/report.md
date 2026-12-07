# F90b report — sync 0.13.45 and fill in the rich prize content

## Review brief
- **The sync** (`105b9815 contracts: sync 0.13.45`, its own commit; the owner's "Yes, sync it"): `contracts/`, the
  generated `schema.d.ts`, `ws-types.ts` (version line only), `implemented.gen.ts`; the sample drops send the new required
  members (null / [] / 0) so every mock stays valid. Request 027 `synced` (`eee79055`).
- **Absent members** (`features/drop/content.ts`): every B36 member read as possibly absent (staging answers 0.13.44
  until the owner's redeploy): `prizeContent`, `kitRow` (https-only picture, the value as sent), `joinedLastHour` (upcoming
  only, hidden at 0 and under launch mode below `minPlayersToShow`, the contract's rule; launch mode on with 50 until
  `/config`).
- **First screen** (`detail-stage.tsx`, `detail-facts.tsx`, `drop-detail.tsx`): thumbnails from `imagesSmall[i]` when it
  lists one per photo; the when card's "N joined in the last hour" (count only, no avatars).
- **Lazy chunk** (`detail-more.tsx`): About gains the description (`whitespace-pre-line`, text), Key facts tiles and a
  product's Highlights; kit rows their picture, note and value (the row's total, `formatEtb`); Start your business (KIT
  only). Specs unchanged (`Object.entries`, the order received), now guarded by a test.
- **Copy**: `dropDetail.joinedHour`, `dropMore.keyFactsTitle · highlightsTitle · highlightLine · bizTitle`, Amharic copied
  from the board by script. No money copy.
- **Mocks**: the TV and the Galaxy carry the board's description, key facts and highlights; the TV 318 joined; the e2e
  kit is the board's Game zone kit (rows ETB 76,000 + 136,000 + 18,000 = ETB 230,000, notes, three ideas).
- **Smoke** (`e2e/live-backend.smoke.ts`, outside `owns`): one step after F52's Drops tab, public reads only (AC 4).
- **Risk**: text shown as text (no HTML), https-only pictures, never value × qty, a 0.13.44 answer (tested).
- **Not done**: the live board's last taps, the guest kit board, an Amharic prize text (the owner's "One language"),
  USED/REFURBISHED words.

## Self-review
- Server is right: nothing optimistic; every new block is the drop's own answer (`GET /drops/{id}`), no new read.
- Money: `valueSantim` integer santim shown with `formatEtb` as sent (never × qty, tested); "Total value" stays the
  server's `referencePriceSantim`; no sum shown, no `/ 100`, no literal fee.
- Clock: untouched (the joined line is static text in the when card; no ticker or countdown change).
- Idempotency: no chargeable action touched.
- New values: `joinedLastHour` judged on `live.lobby?.registeredCount ?? drop.registeredCount` (the players line's own
  count); thumbnails pair `imagesSmall[i]` with `images[i]` by index (tested with a mismatched length and an http entry).
- Async tests: each absence check asserts a block that is there first (`specs`, `kit`, `about`, `when`); the launch-mode
  test proves `/config` arrived by its shown half.
- Static export: no route, config or server change; `pnpm check`'s static-export source check passes; the build exports.
- Boundaries and privacy: `content.ts` lives in `features/drop` (no deep import of `features/home`); no phone number; no
  joiner names or avatars.
- Copy: five keys in en and am via `packages/i18n`, Amharic copied from the board by script; no banned words; no money copy.
- Screens: every state of the plan's table has am and en (detail-mix drop, kit, guest, photo 3; first screen, end, full).
- Docs: plan's Files list matches the diff, plus `packages/api/src/mocks/browser-support{,.test}.ts` (the mock worker
  must serve `imagesSmall` and item pictures, or checkScreen fails on 404s) — inside `packages/api/**`.

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| `pnpm check` on main before any change (with the sync) | PASS | `pnpm check` (Phase 0, at the sync) |
| unit, mini-app | PASS 2,506/2,506 (after the blocks), then drop + content 55/55 | `npx vitest run` (apps/miniapp) |
| unit, api mocks | PASS 12/12 browser-support (B36 pictures) | `npx vitest run src/mocks/browser-support.test.ts` |
| `pnpm check` (`4690eb8b`) | PASS, 30/30 tasks, golden 431 | `pnpm check` |
| `pnpm build` (live) | PASS | `pnpm build` |
| `pnpm size` (`4690eb8b`) | PASS, all under the 300 kB gate: `/drop` **290.07** (F90 289.62, +0.45: the joined line, the thumbnail pairing and `content.ts` in the first load), `/` 288.85, `/drop/live` 289.11, `/drop/wait` 287.78, `/me` 287.51 | `pnpm size` |
| area e2e (mock build) | PASS 108/108: detail-mix (6), detail, back, share; an earlier run (before the mock worker served `imagesSmall`) also passed home and api-calls | `pnpm screens e2e/{detail-mix,detail,back,share}.spec.ts` |

The skill's 290 kB stop is superseded by the owner's 300 kB gate (7 Dec, "do not worry about the under 290 KB for now";
main d190bce5): `/drop` 290.07 is under it, no trim made.

## Tests proven
Each broken once, seen red, restored (`content.test.ts`, `detail-mix.test.tsx`; the script ran each break against the
named test):
- "the description with its line breaks kept, as text": `whitespace-pre-line` removed.
- "the key facts: a tile each … in the server's order": the tiles reversed.
- "a product's highlights: the title, then its line": the bold title dropped.
- "a kit never shows highlights …": `kit ? [] :` removed.
- "About for a kit that has only its description and key facts …": the `told` term removed from the heading rule.
- "each row's note and value, the value the row's total …": `valueSantim * qty`; and the note dropped (both red).
- "a row's own https picture, else the kit's category picture": `kitRow` keeps an http picture.
- "no ideas, no card; a product never shows one": `kit ?` removed; and the empty-list return removed (both red).
- "Start your business: the kit's ideas": the first idea dropped.
- "none at 0" (both files): `joined <= 0` → `< 0`.
- "launch mode: hidden while …" (both files): the launch-mode line removed.
- "never on a live drop" / "never on a running or ended drop": the status check removed.
- "until /config answers …": `DISPLAY_UNTIL_CONFIG` launch mode off.
- "N joined in the last hour …" and its Amharic: the line not rendered.
- "thumbnails from imagesSmall …": `imagesSmall` ignored; an http small URL kept; paired on any non-empty length (green at
  first with a too-short list, which gives the same output; rewritten with a too-long list, then red).
- "the specifications in the order received": `.sort()` added.
- "a 0.13.44 answer …" and "absent members read …": `keyFacts!` (crash) and `joinedLastHour as number` (both red).
- "a blank description is none …": `text()` bypassed.
- browser-support "answers B36's pictures too …": red before the worker knew `imagesSmall` (the second thumbnail 404s).
- "a small drop while /config fails …" and "… whose /config has no display yet" (review Q1, `78f3dfb3`): the wiring
  changed to `config.display ?? DISPLAY_UNTIL_CONFIG` (the first red: the fallback's launch mode off leaks the line) and
  to `config.display` (both red).

## Final verify
`pnpm verify` (after the review fixes; main already in the branch at `04337b6a`):
- Attempt 1: everything up to `prettier --check .` green, then `detail-stage.tsx` unformatted (the import line edited by
  sed). Formatted, committed.
- Attempt 2 (`3ace78d6`): **exit 0**.
  - `pnpm check`: 30/30 tasks; unit api 1,795, ui 512, live 296, practice 137, telebirr 15, i18n 37, mini-app 2,510;
    golden 431; i18n, contract types, prettier and static-export checks OK.
  - Build and size-limit, all under 300 kB: `/` 288.85, `/drop` **290.06** (F90 289.62), `/drop/live` 289.11,
    `/drop/wait` 287.77, `/drop/result` 285.11, `/drop/joined` 284.25.
  - Playwright: **1,092 passed, 2 flaky** (`live-room › live-joined-toast-en` and `-am`: the known weak test, recorded since
    F28a and in F90's verify, its URL listener attached after the sheet opens; both passed on retry), dev 2/2.
  - `clean:test-caches` pruned the turbo cache to 3 GB.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 Both boards at 360 × 800, en and am, every block, `checkScreen()` green | MET | `e2e/detail-mix.spec.ts` drop, kit, guest, photo 3 in en and am: each asserts the description, 4 key facts, the highlights (none on the kit), the kit rows' note and value, the first row's own picture loaded, 3 ideas and the joined line (318) before `checkScreen()`; the final `pnpm verify` below; design-match PASS against the board |
| 2 Unit tests, red first: each block present and absent, launch mode, the row total | MET | `content.test.ts` + `detail-mix.test.tsx`; `features/drop` 208/208 (10 files) after the review fixes; every break under "Tests proven" seen red |
| 3 `pnpm verify` green | MET | "Final verify" above: exit 0 at `3ace78d6` (attempt 2) |
| 4 The smoke's detail step against local drop-backend with a B36 product | MET | `DROP_PORT_BASE=4173`, live build, `playwright test -c playwright.smoke.config.ts --grep F90b`: 2 passed (1.2 s) on the PM's drops: "F90b detail: DR-2BB19 (SCHEDULED) shows its description, 4 key facts, 4 highlights, 5 specs in order; joined line hidden (joinedLastHour 0)" and "F90b kit: DR-CJQVX (SCHEDULED) shows 3 rows with notes and values (ETB 76,000 / ETB 136,000 / ETB 18,000), Total value ETB 230,000, 3 business ideas, no highlights" |

## Screens
| frame | state | am | en | matches the frame? |
|---|---|---|---|---|
| Mix · drop, upcoming (signed in) | the TV: description, 4 tiles, 4 highlights, joined 318 | `detail-mix-drop{,-end,-full}-am.png` | `detail-mix-drop{,-end,-full}-en.png` | yes (design-match PASS) |
| Mix · drop, upcoming (signed in) | photo 3 tapped, thumbnails from `imagesSmall` | `detail-mix-drop-photo3-am.png` | `detail-mix-drop-photo3-en.png` | yes |
| Mix · business kit, upcoming (signed in) | rows with note, value and (first row) its own picture, Total value, Start your business, description, tiles | `detail-mix-kit{,-end,-full}-am.png` | `detail-mix-kit{,-end,-full}-en.png` | yes, with D1 below (Deviations) |
| Mix · drop, signed out | guest: the blocks as the drop's | `detail-mix-guest{,-end,-full}-am.png` | `detail-mix-guest{,-end,-full}-en.png` | yes |

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, contract-keeper, security-reviewer, money-reviewer (narrow: the
kit rows' santim). All six PASS, no BLOCKER or MAJOR. `a11y-i18n` and `perf-budget` not run: the owner replaced them with
tests (`checkScreen()` and size-limit in every verify, 26 Nov); `/drop` grew 0.45 kB.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | the page's `display` wiring (launch mode on with 50 until `/config`) had no component test | fixed in `78f3dfb3`: two tests (a failing `/config`, a `/config` without `display`) on a 3-player drop, proven red |
| S1 | spec-verifier | MINOR | the uncommitted kit smoke step filtered `kind === "BUSINESS_KIT"` (`ProductKind` is `PRODUCT \| KIT`) | fixed before its commit (`f5d954eb`, `kind === "KIT"`); the step passed on DR-CJQVX |
| S2 | spec-verifier | MINOR | the plan's owner question (the player count under launch mode) not in the report | fixed: under "Your asks" |
| S3 | spec-verifier | MINOR | no screen showed a kit row's own picture | fixed in `78f3dfb3`: the e2e kit's first row has one, asserted loaded |
| C1 | contract-keeper | MINOR | the e2e "Coming up next" kits kept the TV's two `imagesSmall` and its highlights (a KIT's are always empty) | fixed in `78f3dfb3`: one small photo, no prize text |
| C2 | contract-keeper | MINOR | the same clone pattern in `e2e/home.spec.ts` and `e2e/home-hero.spec.ts` (outside `owns`) | follow-up (no flow serves those answers; `GET /drops` projects the product) |
| Q2 | quality | MINOR | `Display` and the until-config value copy `features/home/launch-mode.ts` | follow-up: one home in `config/` touches Home's first load (chunk regrouping risk, route-gate lessons); not in a five-minute fix |
| Q3 | quality, security | MINOR | the https helper defined twice in `features/drop` | fixed in `78f3dfb3`: exported from `content.ts`, the copy in `detail-stage.tsx` removed |
| Q4 / M1 | quality, money | MINOR | the "rows add up" line checks the fixture, not the app | fixed in `78f3dfb3`: labelled as the fixture's contract rule; the app's check is the `ETB 230,000` line |
| M2 | money | MINOR | no Amharic test of a row's value | fixed in `78f3dfb3`: "in Amharic: the board's title, a row's value written as in English" |
| Q5 | quality | MINOR | the smoke's detail reads parsed without a status check | fixed in `78f3dfb3`: `expect(read.status()).toBe(200)` before `.json()` |
| D1 | design-match | MINOR | Start your business draws the 1.5 px soft guest ring where the board has a 1 px `#BDEFE0` line | kept: no 1 px soft-mint token; a new token in `packages/ui` reaches every route; noted under Deviations |

Notes (no decision needed):
- The joined line is read once per drop query (its lifetime), never by an event: a rolling "last hour" count, fine as a
  static line (quality).
- The smoke's joined rule uses the REST `registeredCount`; the app prefers the lobby's: only near the threshold could they
  differ (spec-verifier).
- The highlight `line` goes through ICU as an argument, not parsed (security confirmed).
- A description with a leading `\n` draws an empty first line under `whitespace-pre-line`: the admin's text as written.
- "[DELIVERY TERMS]" in the Delivery card is F90's mock placeholder, already on main.

## Gaps
- The hidden states (0 joined, launch mode, a 0.13.44 answer, a description's kept line breaks) are unit-tested only, not
  on a screen.
- The smoke's first steps were not run: `pnpm smoke -- --grep F90b` handed `--grep` to nothing (pnpm), so the run went
  from the top and the existing step "the live app's Home lists drop-backend's drops" failed: `getByText(listed[0]
  .product.name).first()` lands on a hidden `<span class="truncate">Game zone kit · …</span>` now that a kit is listed
  first. F90b touches no Home code; a follow-up for the smoke (filter to a visible match). The F90b steps were then run
  alone (`playwright test … --grep F90b`): 2 passed.
- Staging still answers 0.13.44 until the owner's redeploy: the blocks stay hidden there (tested as absent members).

## What changed
- The contract copy is 0.13.45 (B36, `105b9815`); request 027 `synced`.
- Detail shows the product's description (its line breaks kept, as text), Key facts tiles and Highlights; a kit's rows
  their note, value (the row's total) and picture, and "Start your business"; an upcoming drop's "N joined in the last
  hour" (count only), hidden at 0 and under launch mode below the threshold (launch mode on with 50 until `/config`).
- Thumbnails come from `imagesSmall[i]` when it lists one per photo; specs stay in the order received (now tested).
- The smoke reads a B36 product's and a B36 kit's detail on drop-backend.

## Deviations
- D1: the Start your business card's ring is the token `ring-soft` (1.5 px `#a7ead8`), not the board's 1 px `#BDEFE0`.
- The key-fact tiles use the radius token `rounded-lg` (20 px) where the board draws 18 px.
- The prize text is one language (the owner's "One language", request 027): English on the Amharic screens; only our
  labels are translated.
- The board draws a picture per kit row; the e2e kit's first row has one and the others the category icon (the contract
  has no icon enum).

## Contract requests
- 027 rich prize content: `synced` by this task (0.13.45, `105b9815`). No new request.

## Follow-ups
- C2: `e2e/home.spec.ts:394-405` and `e2e/home-hero.spec.ts:55-66` kits: give them one small photo and no prize text
  (contract-keeper; outside `owns`).
- Q2: one launch-mode `Display` and until-config value in `apps/miniapp/src/config/`, used by Home and Detail.
- The smoke's Home step (`e2e/live-backend.smoke.ts` "the live app's Home lists drop-backend's drops"): match a visible
  element (`.filter({ visible: true })` or Home's region); red now that a kit is listed first on local drop-backend.
- Backlog rows left at the plan (Q7, L2, Q4, D5, M2, D1, Q8, Q2, L3, D6, D7, USED/REFURBISHED words): unchanged.

## Your asks
- Should the drop page's player count also hide under launch mode? Today only the joined line hides (the contract's
  rule); the "N players" line shows any count.
- USED and REFURBISHED words for the condition line (from F90's left rows): still the owner's copy call.
