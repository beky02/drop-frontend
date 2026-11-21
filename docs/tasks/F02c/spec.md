---
id: F02c
title: "Split from F02: A1 Welcome and consent"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02b, F03a]
frames: ["A1"]
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F02c — A1 Welcome and consent

**Design frames:** A1  
**Depends on:** F02b (session, i18n), F03a (tokens, Button, Sheet; narrowed from F03 at the F03 plan gate)  
**Read first:** CLAUDE.md, docs/tasks/F02/spec.md, docs/design/design-spec.md §1–§4, docs/design/frames/ (A1),
docs/prd.md §4.1/§5.2/§7.2, contracts/ `POST /me/consent`, `PATCH /me/preferences`

## Goal
A first-time user reads the rules, confirms they are 18+, accepts, and lands on Home — in Amharic or English —
and never sees the screen again.

## Scope
- `/welcome` (A1): the 6 rules, the 18+ checkbox, privacy and terms, "Get started" → `POST /me/consent`
  (button locked until the `204`) → `/`. Both languages.
- The language switch the user can reach before consent, persisted with `PATCH /me/preferences` (F02b's locale
  change) once the server allows it.

Out (do not build here): Settings (F10).

## Acceptance criteria
1. Opening the mini-app with the mock bridge logs in and lands on `/welcome` the first time, `/` after consent.
2. Switching language persists via `PATCH /me/preferences` and survives reload.
3. A1 matches the design frame (screenshots am/en, every state: unchecked, checked, sending, error).

## Notes
Split from F02 on 20 Nov 2026 (`docs/tasks/F02/plan.md`, Sub-tasks). Waits for F03's tokens and components.
Open points for its plan gate:
- **No A1 copy yet.** `docs/design/copy/` has no Welcome strings and `docs/design/frames/` isn't exported; the
  A1 frame has both languages. Export the frames (docs/design/README.md) before this task, or approve copy.
- **Money in the rules.** The design's rules start "Pay ETB {fee} to join", but A1 has no drop and so no entry
  fee from the API (design-spec §8.5).
- **Consent version.** `POST /me/consent` needs `version` (example `2026-11-19`); the contract has no way to
  learn the current one. It names the rules text this build shows.
- **Language switch placement** in the frame, and what it does before consent (F02b, consent gates writes).
- From F02a's security review: the redirect after consent is fixed (`/`); if a "return to" path is kept for
  deep links, it accepts internal routes from `ROUTES` only.
