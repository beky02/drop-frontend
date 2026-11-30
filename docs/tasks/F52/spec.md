---
id: F52
title: "Real-backend coverage: every screen drop-backend serves but no smoke step proves yet (the integration audit's list)"
status: planned # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM, 30 Nov 2026: from the integration-auditor's report; its smoke edits after F51 merges
depends_on: [F49] # the smoke's edits wait for F51 (lane A edits the smoke now)
frames: ["V2Home", "V2Drops", "V2Detail", "V2Live", "V2MyDrops", "V2Notifications", "V2Claim", "V2Result"]
touches_money: true # the cancel's refund row, the low-balance lines
touches_live: true # the lobby, pause and resume
touches_ui: false
touches_api: true
touches_security: false
owns:
  - e2e/live-backend.smoke.ts # new steps and step extensions only
  - e2e/smoke-*.ts # helpers
  - docs/tasks/F52/**
---
# F52 — Real-backend coverage: the served-but-unproven screens

**Read first:** the integration audit (30 Nov 2026, evening; summarised below), `e2e/live-backend.smoke.ts` (the steps it
extends), docs/tasks/F49/report.md (the gateway's ticket limit, 30 a minute per user; the 4409 step), F44's and F50's
reports (the dev-CA setup, the admin tokens); memories `smoke-from-a-worktree`, `drop-backend-dev-quirks`.

## Goal
Integration first (the owner, 30 Nov 2026). The integration-auditor found every player screen either PROVEN on
drop-backend, waiting on a drop-backend task (B25, B23f), hidden in phase 1, or client-only, except a set that
drop-backend serves today but no smoke step asserts. Prove them, extending the steps that already reach each state.

## Scope (each a step or an extension, seen failing first by breaking what it pins)
1. **The `/config` step:** `flags.telebirrLogin`, `flags.topup` and `flags.saferPlay` are false, and the welcome, Me and
   transactions screens show none of their entry points (rule 12).
2. **The win step:** PRIZE_WAITING and WINNER_ANNOUNCED rows in `GET /me/notifications` and on H3.
3. **The cancel step:** a DROP_CANCELLED row carrying the refund's `amountSantim`, on H3 with its amount.
4. **My drops' Finished tab** after the win and after the cancel (the rows the server gives).
5. **Detail's lobby for a live drop not joined:** the counts and the phase word from the WS lobby, and no feed or Bid
   before joining (rule 11), before F12e's live join.
6. **The room paused (with its reason) and resumed**, through the two dev admin tokens; skipped with its reason without
   them.
7. **The Drops tab's upcoming and results lists** from `GET /drops`.
8. **F32b's NAME_LOCKED:** find the seeded award by code with `GET /winners?q=` instead of reading page 1; still skipped
   if the seed number's daily code cap hits (BACKLOG §2).
9. **The low-balance demo lines** on Detail and in the room, if a fresh account can reach them on the seed's fees;
   otherwise named as not reachable here.
10. **A NO_WINNER result (D4)**, only if `make seed-drop` can produce one; otherwise named.

Spend tickets with care (30 a minute per user: wait out a 429's Retry-After). Fresh numbers; the seed winner at most
once. Never restart drop-backend or read its `.env`.

Out: B25's and B23f's screens (their own sync tasks); app code (a bug becomes a finding with steps); speed work.

## Acceptance criteria
1. Each step passes on drop-backend (`DEV_TLS=1`, `make seed-drop`, admin tokens), seen failing first; the ones that
   can't run here are named with the reason.
2. A full smoke run with no `--grep-invert`: every step green or skipped by its own condition.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: money, live-clock, quality, spec.

## Notes
- Size M (~2 h). Plan and draft now; edit the smoke only after F51 merges.
