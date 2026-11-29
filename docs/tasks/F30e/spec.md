---
id: F30e
title: "Me on the real backend (sync contract 0.13.26)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F30d, F40]
lane: B # after F40, before F39 (the PM, 29 Nov 2026)
backend: [B22d] # part 1 merged in drop-backend's main 1cfb168 (29 Nov 2026)
owns:
  - contracts/** # via `pnpm contract:sync` only
  - packages/api/src/{schema.d.ts,implemented.gen.ts} # generated
  - packages/api/src/mocks/areas/me/** # the four required Me fields; PATCH /me/preferences' new order and opt-outs
  - apps/miniapp/src/features/me/** # profile card, smart button, rename sheet, Settings' opt-outs
  - apps/miniapp/src/features/wallet/wallet-screen.tsx # "Verified by SMS" from Me.verification
  - apps/miniapp/src/features/home/** # Home's prize card from Me.pendingClaim, if it shows one (not your-drops.tsx)
  - e2e/me.spec.ts
  - e2e/live-backend.smoke.ts # one Me step
  - docs/tasks/F30e/**
frames: ["V2Me", "V2MeStates", "V2MeStatesEN"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: true
touches_security: true # the own number's mask (rule 9)
---
# F30e — Me on the real backend (sync contract 0.13.26)

**Read first:** `../drop-backend/contracts/CHANGELOG.md` 0.13.26; `Me` and `PATCH /me/preferences` in the synced
contract; CLAUDE.md rule 9; docs/tasks/F30a, F30c and F34a reports.

## Goal
Me, Settings, the wallet and Home read the user's own state from `GET /me` on the real backend instead of mock-only
fields, and the opt-outs work before the rules are accepted.

## Scope
- `pnpm contract:sync` to **0.13.26** (the owner's standing approval).
- `Me.phoneMaskedOwn` (first digit and last 3, O15) on the user's own screens (rule 9); never another user's number.
- `Me.verification`: "Verified by SMS" (`me.verification`) only for `SMS`; nothing for `TELEBIRR_KYC` while
  `flags.telebirrLogin` is off (phase 2's line stays hidden).
- `Me.pendingClaim`: Me's smart button / Home's prize card for the one claim not ended, shown by `status` as the claim
  screen does (never DELIVERED or FORFEITED); null shows nothing. An overdue UNCLAIMED/UNREACHABLE stays until the job
  forfeits it.
- `Me.handleChangeableAt`: the rename sheet allows a rename when it's not in the future (by the server's clock), else
  says when; a LIVE/PAUSED drop's 409 `HANDLE_LOCKED_LIVE` stays handled as today.
- `PATCH /me/preferences`: turning `showMaskedPhone`, `smsReminders`, `remindersEnabled`, `newDropAlerts` off works
  without the current rules version (no consent screen first); the order after the session check is 422 → 403 → 429,
  in Settings' errors and the mock.
- Mocks: the four required fields; retire any tolerance of a `Me` without them.

Out: `Me.stats`, `Me.onboarding`, `homeChecklistHidden` (B22e); the inbox's CLAIM_UPDATE and DEMO_CREDIT (B22f).

## Acceptance criteria
1. The sync's diff is only drop-backend's 0.13.26; `pnpm check` green.
2. Tests for each field and the preferences order (red then green); the G1 states still pass `checkScreen()` en + am.
3. The real-backend smoke: Me shows the own mask and "Verified by SMS" for a fresh phone account.
4. Gate output (plan §4).
