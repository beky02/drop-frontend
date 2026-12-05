# F83 report: the contract sync, kits, launch mode, the receipt split, each card's own max, a guest's offset

## Review brief
- **Sync (its own commit, 194e9bf4):** contract 0.13.38 → 0.13.42. The mocks and fixtures carry `kind`, `items`,
  `maxSpendSantim`, `display` and Winner's `kind`, `registeredCount` and `entryFeeSantim`, and the mock `GET /drops`
  takes `kind=` with cursors tied to it. 0.13.39, 0.13.40 and 0.13.42 are descriptions only. Files: `contracts/`,
  `packages/api` (generated, mocks), `config/fallback.ts`, two test fixtures.
- **Kits:**
  - `kinds.ts` splits kits from products on the client, from Home's same two list reads (plan D1: `kind=` reads would
    add reads and split the list cache Drops shares);
  - `home-screen.tsx` uses `select`s: products and kits for the guest; every drop for the signed-in Home until lane B
    splits its Starting soon (D8: F80's Next up and greeting read those lists);
  - `kit-card.tsx`, `kit-parts.tsx` and `kits-row(-lazy).tsx` draw "Start a business" (lazy, below the fold).
- **Launch mode:** `launch-mode.ts` (plan D4; it reads the cached `/config`, no observer), applied in `home-card.tsx`,
  `kit-card.tsx`, `hero/slides.tsx` and `final-card.tsx`.
- **Hero:** `pick-slides.ts` gives the kit slide and the mix's kit strip; `slides.tsx` adds KitSlide, KitStrip, the
  receipt split and players; `loop.ts` adds the kit picture's bob.
- **A guest's offset:** `server-offset.ts` (plan D7). Home puts a sampler on its API client for token-less
  `/drops`/`/winners` answers' `X-Server-Time`, smoothed by the lowest-RTT-of-5 rule; `useHomeOffset()` = pong ??
  lists. The cards, date lines and hero use it.
- **Risk:**
  - the kit max and the receipt (money lines from the drop and the winner);
  - the offset (never `/config`);
  - the route gate: `/drop/live` was over before D7's change, now +0.02.
- **Decisions:** plan D1–D11, auto-approved (chain mode). The PM said yes to D1 (the client split: a spec change, and
  "See all N" counts every drop) and to D4 ("brand-new" = SCHEDULED), 5 Dec 2026.
- **Not done:**
  - the signed-in Home's kits row and products-only Starting soon (lane B's `signed-in-home.tsx`, plan D8);
  - a live kit's clock (D3);
  - F77's L7 spread re-read at 0.

## Automated gate
(filled at the end)

## Acceptance criteria
(filled at the end)

## Tests proven
(filled at the end)

## Self-review
- Server is right: nothing here writes; every count, max and receipt number is the API's.
- Money: integer santim to `formatEtb` at render:
  - the kit's max is `maxSpendSantim`;
  - the receipt's entry is `Winner.entryFeeSantim`, its total `winnerSpentSantim`;
  - the sub-line's fee and max are `/config` `defaultDrop`'s;
  - no literal, `/ 100` or `toFixed`.
- Clock: the kit counter goes through core-ts `remainingMs` on the one ticker (`useNow`) with `useHomeOffset`. No
  `setInterval`. `Date.now()` appears only in the app's sampler (not core-ts).
- Idempotency: none (no write).
- New values:
  - `maxSpendSantim` is shown on the kit chip, the kit slide's row and the kit strip, each the kit's own;
  - `registeredCount` (Winner) only on the winner slide;
  - `entryFeeSantim` (Winner) only in the receipt.
- Async tests: Home tests advance the fake clock past the reads; e2e waits for the regions and cards by role.
- Static export: no route, no dynamic segment; the kits row is a `React.lazy` chunk behind `LazyPart`.
- Boundaries and privacy: no phone numbers; no package boundary crossed.
- Copy: every new string is in `messages/home` (`kits`, `launch`, `hero.wMath`, `hero.wWhenN`), made from the handoff's
  strings by script, am + en; the key check is green.
- Docs: the plan's Files and AC table match the code after D7's change.
