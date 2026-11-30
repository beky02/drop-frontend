---
id: F41
title: "Links by code only, and one busy-retry helper"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F12d, F40]
lane: A # the PM, 29 Nov 2026 (mini-app first)
backend: [B19] # `code` required since contract 0.13.23
owns:
  - apps/miniapp/src/lib/links.ts
  - apps/miniapp/src/routes.ts
  - the pages' drop lookup (`?id=` fallback, `IdRoute`, `useV1DropId` where only a routed page uses it) — list them in plan.md
  - every in-app link that still builds `?id=` (the rooms, the claim, Detail's live link, notifications) — list them
  - packages/api/src/** # one shared keyed-write resend helper for 503 INTERNAL + Retry-After, and its callers
  - the callers of the five busy-503 copies (join, limits/break, support, preferences/handle, claim) — the resend only
  - e2e/** # the `?id=` URLs in specs and helpers
  - docs/tasks/F41/**
frames: []
touches_money: true # the join's and claim's keyed resends
touches_live: true # the room's links
touches_ui: false
touches_api: true
touches_security: true # old shared links: no open redirect, no crash
---
# F41 — Links by code only, and one busy-retry helper

**Read first:** docs/v2/routes.md; docs/tasks/F36/report.md (S1: the `?id=` fallback's removal); F34c's follow-up (five
busy-503 copies); contract 0.13.22's `KeyBusy` and 0.13.25's auth rule; CLAUDE.md rule 5.

## Goal
Every link and page in the mini-app names a drop by its public `code` only, and every keyed write retries a busy answer
the same way through one helper, so the last V1 plumbing is gone before release.

## Scope
- **Links by code:** every in-app link uses `?code=` (`lib/links.ts`); the pages drop the `?id=` fallback where the
  contract makes `code` required. An **old shared link with `?id=`** (already sent to people) still opens the drop: one
  small redirect that reads the id, looks the drop up and replaces the URL with its `?code=` (or the not-found page),
  never a blank screen. `useV1DropId` stays only for the unrouted V1 Detail (F04g).
- **One busy-retry helper** in `packages/api`: a keyed write that gets 503 `INTERNAL` with `Retry-After` resends with the
  same key after the wait (bounded), and a new key only for a new action; the join, limits/break, support, preferences,
  handle and claim use it (today five copies). The auth verify and sign-up keep 0.13.25's own rule (never retry after the
  first answer arrived).
- Tests: links and pages by code; an old `?id=` link lands on the drop; the helper's resend, its bound and the key reuse,
  and each caller wired to it.

Out: new screens or copy; the admin app.

## Acceptance criteria
1. No in-app link or e2e URL builds `?id=` (a test greps for it); old `?id=` links land on the drop by code.
2. One helper, five callers, each caller's test proving the same key on the resend (red then green).
3. `pnpm verify` green; the real-backend smoke passes with fresh numbers.
