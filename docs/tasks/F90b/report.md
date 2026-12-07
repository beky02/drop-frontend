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
