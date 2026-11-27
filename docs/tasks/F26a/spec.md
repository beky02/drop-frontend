---
id: F26a
title: "Home (V2Home, V2HomeFirst)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F24, F25]
lane: A
backend: [B19, B21, B22, B23]
owns:
  - apps/miniapp/app/page.tsx
  - apps/miniapp/src/features/home/**
  - apps/miniapp/src/features/drops/** # the card pieces Home and Drops share (CTA mapping, live slots, card); F26b adds the tab
  - apps/miniapp/src/routes.ts # the `/` row only
  - apps/miniapp/src/shell/app-shell.tsx # WalletChip's `low` line only
  - apps/miniapp/src/lib/page-messages.ts # the `/` row only
  - packages/i18n/src/messages/home/* # V2 keys added beside the V1 keys other routes still read (additive)
  - packages/api/src/queries/winners.ts
  - packages/api/src/mocks/areas/winners/**
  - packages/api/src/queries/me.ts # the `GET /me/drops` query and the `PATCH /me/preferences` mutation only
  - packages/api/src/queries.test.ts # the new keys' rows
  - packages/api/src/mocks/areas/me/** # after F25 merges: the `/me/drops` handler and fixtures, `homeChecklistHidden`
  - packages/ui/src/kit/drop-card/** # an optional CTA (a paused drop) and a nullable prize
  - packages/ui/src/kit/app-header/** # the logo's mark (F24b D9)
  - packages/ui/src/kit/clock-panel/** # an optional phase (no lobby value yet: "–:––" without a chip)
  - packages/i18n/src/messages/drops/* # the end-card keys Home's no-drops state uses (F26b reuses them)
  - packages/ui/src/v1-files.txt # the features/home lines
  - e2e/home.ts # deleted
  - e2e/home.spec.ts
  - e2e/shell.spec.ts # its Home settle helper moves in (e2e/home.ts goes)
  - docs/tasks/F26a/**
frames: ["V2Home", "V2HomeFirst"]
touches_money: true # fees on the CTAs, the outbid line's nextFeeSantim, "Won for", WalletChip low
touches_live: true # live cards' lobby clocks, ≤ 10 subscriptions per connection
touches_ui: true # design-match; checkScreen() replaces a11y-i18n (the owner, 26 Nov)
touches_api: true # GET /me/drops, GET /winners, PATCH /me/preferences, lobby messages
touches_security: false # the PM, 27 Nov: AC6 and checkScreen()'s phone rule cover the winners' masks
---
# F26a — Home

**Split from F26** (27 Nov 2026, ~5.5 h: past the speed-up's 4 h line). F26b is the Drops tab. Read F26's spec
first: its Goal, Scope (B1 Home) and Notes stand; this spec narrows them.

## Scope
- F26's B1 Home scope, all of it, in the F24 shell, plus the card pieces the Drops tab reuses, in
  `features/drops/` (CTA mapping, the live-card subscription slots, the wired DropCard).
- Get started step 1 uses the approved phase-1 lines `home.gs1` / `home.gs1s` (money-copy §11), not
  `Me.verification` (its "Verified by SMS" is pending). The count is `home.gsDone` (approved).
- `home` keys: V2 keys go beside the V1 keys `/drop`, `/drop/wait`, `/drop/live` and `/drop/result` still read;
  only keys V1 Home alone read are removed.
- Delete V1 Home (F26's list) and `e2e/home.ts`.
- The FilterChips one-line check moves to F26b; the skeleton's reduced-motion check (F20f, `home.spec.ts`) stays on
  the V2 Home.

Out: F26's Out list, plus the postponed card's "Moved to {when}" lines (`dropCard.moved` / `movedOpen`, pending),
and `dropCard.phaseLast`'s reset clause (pending: a LAST card says "Last call").

## Acceptance criteria
F26's AC 1–6, and AC 9 for `/`, with these readings:
- AC2: a failed write includes 403 CONSENT_REQUIRED (until B22, every `PATCH /me/preferences` needs the current
  consent).
- AC4: "at most 10" is 10 per connection, room subs included (a live drop the player is in), not 10 lobby subs; an
  11th card never subscribes and no `TOO_MANY_SUBSCRIPTIONS` is logged (F05g Q6, app side).
- AC1's error state announces the failed first load politely (F04 A8).
