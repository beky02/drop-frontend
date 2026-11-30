---
id: F47
title: "Sync contract 0.13.29 (drop-backend B22e): Me's stats, Home's Get started and its Don't show from the server"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F43c (the PM, 30 Nov 2026); the only lane syncing
depends_on: [F43c] # the lane's order; the smoke step after F44 (both edit the smoke)
backend: [B22e]
frames: ["V2Home", "V2HomeFirst", "V2Me", "V2Auth"]
touches_money: false
touches_live: false
touches_ui: true # Home's checklist and Me's tiles from the server; the SMS switch's approved copy
touches_api: true
touches_security: true # the consent path of "Don't show" (the lead at the plan; AC 4 names security)
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/api/src/implemented.gen.ts # generated (the marks)
  - scripts/sync-contracts.test.mjs # the marks test pins the contract (the lead at the plan)
  - packages/api/src/{implemented,client}.test.ts # a mark B22e no longer has; a Preferences literal
  - apps/miniapp/src/test/app.ts # a comment
  - packages/live/src/ws-types.ts # generated (no WS change expected)
  - packages/api/src/mocks/** # `stats`, `onboarding`, `homeChecklistHidden` on every Me and Preferences; the marks
  - apps/miniapp/src/features/{home,me,auth}/** # the checklist, the tiles, the SMS switch's copy (if approved)
  - packages/i18n/src/messages/{auth,me}/{en,am}.json # only the owner-approved SMS switch lines
  - docs/v2/money-copy.md # the two SMS rows' Amharic draft
  - e2e/live-backend.smoke.ts # one step, after F44 merges
  - e2e/{home,me}.ts # helpers
  - docs/tasks/F47/**
---
# F47 — Sync 0.13.29: Me's stats, Home's Get started and its Don't show

**Read first:** drop-backend's CHANGELOG 0.13.29 and B22e's report; `features/home/{get-started,home-data}.ts*` (the
checklist and its `PATCH /me/preferences {homeChecklistHidden: true}` with one key, F26a), `features/me/components/
profile-card.tsx` (the tiles read `me.stats` when present), `features/auth/signup-screen.tsx` (the SMS switch).

## Goal
Integration first (the owner, 30 Nov 2026). drop-backend now serves what Home's "Get started" and Me's tiles drew from
mocks:
- **`Me.stats {dropsJoined, wins, monthWins}`** (required, the user's own): `dropsJoined` counts each drop joined (a
  refunded one too, a left one not); `wins` counts prizes won (a forfeited one too, as `GET /winners`); `monthWins`
  counts wins whose drop closed in this Addis calendar month on the server's clock.
- **`Me.onboarding {dropJoined, checklistHidden}`** (required): Home's two-step checklist. `dropJoined` is
  `stats.dropsJoined > 0`; `checklistHidden` mirrors `preferences.homeChecklistHidden`.
- **`Preferences.homeChecklistHidden`** (required) and `PreferencesPatch.homeChecklistHidden` (optional): true closes
  the checklist, false shows it again. It needs the current consent: without it, 403 `CONSENT_REQUIRED` and nothing
  changes (it isn't an opt-out). A replay of a patch first sent before 0.13.29 returns its stored 200 without the
  field: treat that as false, or read `GET /me`.
- `smsReminders`' default changes on the server only (an account not made by phone sign-up starts with it on); what it
  covers: the T−15 reminder and the result and cancel notices that aren't about money or a win.

## Scope
1. `pnpm contract:sync` (drop-backend main ee72fc5, 0.13.29); the generated types; the marks table loses B22e's rows.
2. Home's checklist and Me's tiles read the server's `onboarding` and `stats`. *(At the plan: the "local fallback" below
   never existed — F26a hides the card only on the server's answer, and an older API's `/me` has no `onboarding`, so the
   card and its patch never show there. Nothing to keep or remove; a 422 shows the error line and Try again. Review S2.)* While an API without 0.13.29 can answer
   (a deploy in progress), a `/me` without them keeps today's behaviour (no crash, no invented counts), and a 422 on the
   patch keeps the local fallback; once the server answers, any local-only "checklist closed" flag is gone.
3. "Don't show" on a 403 `CONSENT_REQUIRED` takes the user to the consent screen as the app's other consent-gated writes
   do, and the checklist stays until the patch succeeds. One key per tap; a busy 503 resends with the same key
   (`resendKeyedWrite`, F42).
4. Mocks, fixtures and samples: `stats` and `onboarding` on every `Me`, `homeChecklistHidden` on every `Preferences`.
5. **The SMS switch's copy (A4, and Settings' switch if it has one), approved by the owner (30 Nov 2026, "Yes, use it"):**
   `auth.smsLabel` "SMS notices"; `auth.smsSub` "A reminder before a drop you joined starts, and its result or any change
   to its time. Wins and money always come by SMS." Copy the English by script from `docs/v2/money-copy.md` §9, never
   retyped; draft the Amharic (no `TODO(am)` in shipped messages), put it in those two rows and mark it for the native
   review.
6. **The smoke (after F44 merges):** a fresh account's `stats` 0/0/0 and the checklist shown; after its join,
   `dropsJoined` 1 and the checklist's join step ticked; "Don't show" closes it and `GET /me` agrees.

Out: B22g (AckTrue, gross spend: drop-backend's next, probably no contract bump); B16b (the real SMS adapter); speed
work; `apps/admin`.

## Acceptance criteria
1. `contracts/VERSION` 0.13.29; `pnpm contract:sync --check` clean; `pnpm check` green.
2. A test each: the tiles from `stats` (en and am, `checkScreen()`), the checklist from `onboarding`, "Don't show" on
   200, 403 and a replay without the field; each seen failing first.
3. The smoke step passes on drop-backend (or is named waiting on F44 when this task's code is done).
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, quality, spec, design-match, security
   (the consent path).

## Notes
- Size M (~2 h).
