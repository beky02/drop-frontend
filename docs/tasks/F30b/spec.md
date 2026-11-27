---
id: F30b
title: "My drops (G2) and the handle change"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F30a, F23b] # F23b syncs contract 0.13.8 (PATCH /me/handle served) and owns packages/api/src/mocks/** until it merges
lane: A
backend: [B22, B16d]
owns:
  - apps/miniapp/app/me/drops/page.tsx
  - apps/miniapp/src/features/my-drops/**
  - apps/miniapp/src/features/me/components/handle-sheet* # and the ✎ on the profile card
  - packages/i18n/src/messages/myDrops/*
  - packages/api/src/queries/me.ts # getMyDrops(tab, cursor), patchHandle
  - packages/api/src/queries/auth.ts # checkHandle with a session (F33's file: the check only)
  - packages/api/src/mocks/areas/me/** # My drops pages and rows, PATCH /me/handle's errors
  - packages/api/src/mocks/areas/auth/handlers.ts # GET /handles/check's reasons (F33's file: the check only)
  - e2e/me.spec.ts # the G2 and handle states
  - apps/miniapp/src/routes.ts # the /me/drops row only
  - docs/tasks/F30b/**
frames: ["V2MyDrops", "V2MyDropsFinished", "V2MyDropsEmpty"]
touches_money: true # Bid back · ETB, spent of max, refunded amounts
touches_live: true # the live cards' clock
touches_ui: true
touches_api: true # GET /me/drops, PATCH /me/handle, GET /handles/check
touches_security: true # handle change
---
# F30b — My drops (G2) and the handle change

**Split from F30** (27 Nov 2026). F30's spec is the source for G2 and the handle sheet; this one narrows it.

## Scope
- F30's **handle change** (`?sheet=handle` from the profile card's ✎): debounced `GET /handles/check` with the session,
  `PATCH /me/handle` with one Idempotency-Key per tap; every error by code and `reason`; O13 (once per 30 days, a
  case-only rename counts, HANDLE_LOCKED_LIVE around a joined live drop and in the minute before a joined SCHEDULED
  drop starts: the copy must not say "live" only). Built on contract 0.13.8 after F23b's sync.
- F30's **G2 `/me/drops?tab=active|finished`**, all of it (live cards on F26's followed-drop clock, upcoming and
  postponed rows, finished rows per outcome, empty with and without a live drop, cursor paging, Tabs with ←/→, Home,
  End in a real browser: F20f's dropped check is F30b's).
- F26a's follow-up: finished rows' `claimStatus` from the claim; categories always in fixtures (C3).

## Acceptance criteria
F30's AC5 and AC7, AC2's handle states, and the gate (plan §4). Owner decisions to raise at the plan: a won row on a
FORFEITED drop (BACKLOG §3); the finished rows' result lines with amounts (not in money-copy.md); tab counts (no total
in the contract); "Reminder on" (no field); the empty state's "Join live" price.
