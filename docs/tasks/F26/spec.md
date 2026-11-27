---
id: F26
title: "Home and the Drops tab"
status: in_progress # split into F26a (Home) and F26b (Drops), 27 Nov 2026; todo → in_progress → planned → verifying → done | blocked
depends_on: [F24, F25]
lane: A
backend: [B19, B21, B22, B23]
owns:
  - apps/miniapp/app/page.tsx
  - apps/miniapp/app/drops/page.tsx
  - apps/miniapp/src/features/home/**
  - apps/miniapp/src/features/drops/**
  - apps/miniapp/src/routes.ts # the `/` and `/drops` rows only
  - apps/miniapp/src/shell/app-shell.tsx # WalletChip's `low` line only
  - packages/i18n/src/messages/home/*
  - packages/i18n/src/messages/drops/*
  - packages/api/src/queries/winners.ts
  - packages/api/src/mocks/areas/winners/**
  - packages/api/src/queries/me.ts # the `GET /me/drops` query and the `PATCH /me/preferences` mutation only
  - packages/api/src/mocks/areas/me/** # the `/me/drops` handler and fixtures, the `PATCH /me/preferences` handler's `homeChecklistHidden`
  - e2e/home.ts # deleted
  - e2e/home.spec.ts
  - e2e/drops.spec.ts
frames: ["V2Home", "V2HomeFirst", "V2Drops"]
touches_money: true # money-reviewer: fees on the CTAs, the `nextFeeSantim` lines, WalletChip's low threshold, money copy
touches_live: true # true → live-clock-reviewer (live cards' lobby clocks, ≤ 10 subscriptions)
touches_ui: true # true → design-match (checkScreen() replaces a11y-i18n, the owner 26 Nov)
touches_api: true # true → contract-keeper (`GET /me/drops`, `GET /winners`, `PATCH /me/preferences`, lobby messages)
touches_security: true # true → security-reviewer (winners' masks)
---
# F26 — Home and the Drops tab

**Design frames:** V2Home (returning), V2HomeFirst (first visit), V2Drops  
**Depends on:** F24 (kit, shell, stores), F25 (`/config`, core-loop fixtures: `code`, `category`, `joinOpen`,
`phases[].kind`, Me `onboarding`)  
**Read first:** CLAUDE.md, docs/design/design-spec.md §2 (5, 7, 11, 12, 13), docs/handoff/04-screens.md B1 and G1,
03-flows.md §2, 06-acceptance.md §2, `../drop-backend/docs/v2-joint-plan.md` A3, A5, A7, A8; contract ops `GET /drops`,
`GET /me`, `PATCH /me/preferences`, `GET /me/drops`, `GET /winners`, WS `lobby`, `lobby.tick`

## Goal
A player opens DROP and sees what is live and what starts soon, with live clocks that match the server, their own
drops one tap away, and the latest winners; the Drops tab lets them narrow the list. Every card prices its action from
the API and never shows a live room to someone who hasn't paid.

## Scope
- **B1 Home** (`/`), in the F24 shell:
  - **First visit** (`Me.onboarding.dropJoined` false): the Get started card (the kit's ChecklistCard, F24) while
    `onboarding.checklistHidden` is false — step 1 "signed in" (done; its sub-line from `Me.verification`: "Verified
    by SMS" in phase 1), step 2 practice hidden until F35 adds it; the fold (zustand UI memory in `features/home/`, not persisted) and "Don't show
    on Home" (`PATCH /me/preferences {homeChecklistHidden: true}`, one Idempotency-Key; the card goes on the answer):
    this task adds the mutation (`queries/me.ts`) and its handler's `homeChecklistHidden` case (`areas/me/`), which
    sets `Me.onboarding.checklistHidden`.
  - **Returning:** "Your drops" strip from `GET /me/drops?tab=active` (MiniDropCard: thumb, StatusPill + time, name,
    state line from `mine` and `leaderHandle`: live and outbid → bid back with `nextFeeSantim`, leading, joined);
    each → its live room or waiting room; "See all ›" → `/me/drops`. Hidden when the list is empty.
  - Stories row: three tiles → `/story?id=how|prices|claim` (F35's routes).
  - **Live now** and **Starting soon** (`GET /drops?status=live|upcoming`), each with its count and "See all ›" →
    `/drops`; "See all N drops". DropCard CTAs from `isRegistered` and `joinOpen`: Join live · fee → `/drop?code=…
    &sheet=join`; Enter live drop → `/drop/live?code=`; Join · fee → `/drop?code=…&sheet=join`; You're in · waiting
    room → `/drop/wait?code=`; `joinOpen` false and not joined (paused) → no CTA, the card still opens Detail. No
    "Remind me" bell (per-drop reminders are phase 2, O21).
  - **Live clocks** from F23's client (`LiveDrop.lobby`, or the room's clock for a drop the player is in): clock,
    phase `kind` and counts only. At most 10 subscriptions, opened when a card enters the viewport and closed when
    it leaves or the page hides; outside them the card shows its last value without a ticking clock.
  - **Recent winners** strip from `GET /winners` (add the query and its MSW handler and fixtures): product, "Won for"
    `winnerSpentSantim`, Avatar, handle, MaskedPhone (`winnerPhoneMask` or "Verified · number hidden") → result.
  - WalletChip's amber `low` in the shell: balance under `config.defaultDrop.entryFeeSantim`.
  - States: loading (Skeleton cards, `useSlow`'s slow note), no drops (EmptyState with the Drops end-card copy),
    error with retry (G-states), offline banner; a failed winners or "Your drops" read hides only that section.
- **G1 Drops** (`/drops`): AppHeader titled; the sub line (money copy, fee from `defaultDrop.entryFeeSantim`) and
  "How it works" → `/how-it-works`; FilterChips All · Live now · Joined · Today · one per `product.category` present,
  each with its count computed on the client over every loaded page (both lists read to their last page); the filter
  in a zustand UI store in `features/drops/` (not persisted); the "N drops" line and the "Sort: Starting soon" label
  (live first, then soonest start; the one order the board has); the cards as on Home; the end card; an empty state
  for a filter with no drops; loading, error, offline as Home. "Today" = starts today in Addis time by the
  server-offset clock; the Joined chip shows only with a session (hidden when signed out).
- Delete V1 Home: `home-screen.tsx`, `recent-winners.tsx`, `card-action.ts`, `use-home.ts` and their tests
  (`home.test.tsx`), and `e2e/home.ts`. Keep `use-slow.ts` and its test.
- **Data, not shared files:** F26 edits neither `queries/drops.ts` nor `areas/drops/**` or `areas/join/**` (F27's,
  which runs alongside). The lists come from F25's `GET /drops` query, which already pages to the last page; list
  fixtures come from F25's `areas/drops/`, or from a test-local `server.use` in this task's own tests.
- **Moved check (plan §5):** the FilterChips one-line check (no wrap, scrolls sideways) at 360 px in am and en. The
  skeleton's reduced-motion check (F20f, `home.spec.ts`) stays on the V2 Home.

Out (do not build here):
- The starter card and starter step (parked, O2); the practice step (F35); `/me/drops` itself (F30); `/winners` (F31).
- Any room data on a card (leader, feed): cards and Detail show the lobby view only (design-spec §2.7).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `e2e/home.spec.ts` runs `checkScreen()` at 360×800 in en and am for: first visit, first visit folded, returning
   with Your drops (live outbid, leading, joined upcoming), no drops, loading, the slow note, error, offline, and a
   failed winners or Your drops read (each hides only that section).
2. "Don't show on Home" sends one `PATCH /me/preferences {homeChecklistHidden: true}` (one key, reused on a retry)
   and hides the card only after the answer; a failed write keeps it with an error line (`home-checklist.test.tsx`).
3. Each card CTA's label and href per state (live joined / not joined, upcoming joined / not joined, `joinOpen` false)
   and its fee from the drop's `entryFeeSantim` (`drop-card-action.test.ts`).
4. Live cards: with 14 live drops at most 10 lobby subscriptions are open; scrolling one out closes it; a hidden page
   closes all; the clock turns red only in FINAL and LAST (`live-cards.test.tsx` with fake-live).
5. The card clock matches `deadlineAt − serverNow` within 1 s with a skewed phone clock (fake-live offset, e2e).
6. Winners strip shows the mask only when `winnerPhoneMask` is set, else "Verified · number hidden"
   (`recent-winners.test.tsx`); no full number on Home or Drops (`checkScreen()`).
7. `e2e/drops.spec.ts`: `checkScreen()` at 360×800 in en and am for All, Live now, Joined, Today, a category, an empty
   filter, loading, offline; the chips stay on one line in en and in am.
8. Filter counts and the order (live first, then soonest start) from fixtures (`drops-filter.test.ts`); "Today" is
   pinned at Addis midnight by the server-offset clock with a skewed phone clock (a drop at 23:59 and one at 00:01
   Addis time); the Joined chip is absent when signed out.
9. `rg` finds no V1 Home file or test left; `pnpm size` for `/` and `/drops` in `report.md` (each under 290 KB).

## Notes
- Get started with practice hidden has one done step: the card still shows on a first visit until hidden or a drop
  is joined. Me.onboarding has no "practice done" field; F35 decides where it lives.
- Step 1's copy ("Signed in with telebirr") is reworded for phase 1 from `Me.verification`; draft en + am here.
- This task adds the `/me/drops` and `/winners` handlers (Home needs them first); F30 and F31 extend them (F25's
  Out line says so).
- V1 Home's Tabs check (F20f) goes with V1 Home; no real-browser Tabs check until F30.
- WalletChip low (balance under the entry fee) comes from 05-design-system's WalletChip states.
- **Split (27 Nov 2026):** F26a Home (AC1–6, AC9 for `/`) and F26b Drops (AC7–8, AC9 for `/drops`); see their specs.
- Proposed split for the plan gate: F26a Home (AC1–6, AC9 for `/`) and F26b Drops tab (AC7–8, AC9 for `/drops`).
- BACKLOG rows to consider at the gate: F04 A8 (announce a failed first load), F04 D6 (chip height and header across
  languages), F05g Q6 (`TOO_MANY_SUBSCRIPTIONS`: lobby subs count toward the 10-per-connection cap).
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from docs/v2/money-copy.md (pending lines don't ship).
