---
id: F83
title: "V3 Home, part 4: sync the contract to 0.13.42, then the kits row and big cards, launch mode, the hero's kit slide and receipt split, each card's own max, and a guest's clock offset from shared answers"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F78] # and drop-backend B33 (0.13.41) + B28b (0.13.42), merged c9b6efa
frames: ["V3 Guest home (hero slides)", "V3 Home (Next up outbid)"]
touches_money: true # "Max spend ETB X" from maxSpendSantim; the winner receipt's entry + bids
touches_live: true # a guest's offset; kit cards' counters and live version
touches_ui: true
touches_api: true # the sync, the kind filter, /config display
touches_security: false
owns:
  - docs/tasks/F83/**
  - contracts/** # only via `pnpm contract:sync` (its own commit "contracts: sync 0.13.42")
  - packages/api/** # regenerated types, mocks and fixtures for the new required fields
  - apps/miniapp/src/mocks/** # MSW handlers and fixtures
  - apps/miniapp/src/features/home/** # the kits row, big card, launch mode (F80's files only where launch mode hides counts)
  - apps/miniapp/src/features/home/hero/** # the kit slide, the mix kit strip, the receipt split
  - packages/i18n/src/messages/home/** # the kit keys
  - e2e/home*.spec.ts
---
# F83 — V3 Home, part 4: the contract sync, kits, launch mode

**Read first:**
- `docs/v3/plan.md`;
- `docs/tasks/F77/v3-map.md` (the B33 sections);
- `contracts/SYNC.md`;
- the handoff's `FRONTEND.md` §2.7, §3.1 (slide 4 and the mix kit strip), §5.3, §7 and §8;
- drop-backend's 0.13.41 notes, also quoted in `v3-map.md`.

## Scope
1. **Sync first, as its own commit.** The owner said yes on 5 Dec 2026.
   - Run `pnpm contract:sync` from `../drop-backend/contracts` (0.13.38 → 0.13.42).
   - Regenerate `packages/api`.
   - Bring the MSW handlers and fixtures to the new required fields: `items` and `kind`, `maxSpendSantim`, `display`,
     and Winner's `registeredCount` and `entryFeeSantim`.
   - Commit it as "contracts: sync 0.13.42" and set the contract requests it closes to `synced`.
   - `pnpm check` green before going on.
   - 0.13.39 and 0.13.40 (BACKLOG §3) come in with it. Read their notes and do whatever small client change they ask
     for, or list it.
2. **Kits on Home:**
   - "Start a business" with its sub-line (amounts from `/config` `defaultDrop`);
   - big cards 300 px wide, scrolling sideways (FRONTEND §5.3): picture stage with pill, the "Business kit" tag, name,
     item chips, prize worth and players, "Max spend ETB {maxSpendSantim}", "Starts in" with 4 boxes, and the button;
   - "Coming next…" under the row (app copy);
   - no bell (the owner);
   - the row is hidden when there are no kits.

   Home's product lists ask for `kind=product` and the kits row for `kind=kit`. That's one read each, replacing today's
   reads, not adding to them. All drops (V2) stays unfiltered. A kit card opens the normal drop detail.
3. **Each card's own max:** cards read `DropSummary.maxSpendSantim`, never the detail.
4. **Launch mode** (`/config` `display`):
   - with `launchMode` on, counts below `minPlayersToShow` are hidden on cards, the hero and the final card, with
     "0 players" never shown;
   - with no winners, the placeholder card shows;
   - per the handoff, the threshold also applies to brand-new drops when launch mode is off.
5. **Hero (F78's code):**
   - the kit slide;
   - the mix slide's kit strip;
   - the winner slide's receipt "ETB {entryFeeSantim} entry + {bids} bids … ETB {spent}" and "{registeredCount}
     players".
6. **A guest's clock offset:** take it from a token-less `/drops` or `/winners` answer's `X-Server-Time`, using the one
   with the lowest round trip, through the app's existing offset smoothing. Never from `/config`. This replaces F77's
   phone clock (follow-up L7: a spread re-read at 0).

Out:
- the vote (F81, after B34b);
- Telegram (F82);
- admin.

## Acceptance criteria
1. The sync commit stands alone, with `pnpm check` green on it.
2. Unit tests, red first:
   - the kind filters;
   - the big card's states;
   - the launch mode threshold everywhere (cards, hero, final card);
   - the max from `maxSpendSantim`;
   - the receipt adds up;
   - a guest's offset from `X-Server-Time`, never from `/config`.
3. Screens at 360×800 in en and am for the kits row and the kit slide. `checkScreen()` is green.
4. Home's request count isn't higher than on main (`?readlog=1`).
5. `pnpm verify` green on AC; the smoke (the contract changed), against a local drop-backend at 0.13.42.

## Notes
- Size L (~3–4 h). Reviewers: spec-verifier, quality-reviewer, design-match, money-reviewer, contract-keeper,
  live-clock-reviewer.
- Staging stays on 0.13.40 until the owner's redeploy runs migration 0025. A Vercel deploy of a build with F83 waits for
  that.
