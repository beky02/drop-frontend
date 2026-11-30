---
id: F48b
title: "Sign-in waits in minutes: a wait of a minute or more reads \"Try again in 40 minutes\", never a clock (the owner's call)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F47b (the PM, 30 Nov 2026)
depends_on: [F47b, F48]
frames: ["V2Auth"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: false
owns:
  - apps/miniapp/src/features/auth/{login-screen,code-screen,login-state}.ts* # the wait's form
  - apps/miniapp/src/features/auth/**/*.test.ts*
  - packages/i18n/src/messages/auth/{en,am}.json # the three approved lines
  - docs/v2/money-copy.md # the three rows' Amharic draft
  - e2e/auth*.spec.ts
  - e2e/auth.ts # the `locked` reacher's wait (the lead at the plan: the glob above doesn't match it)
  - docs/tasks/F48b/**
---
# F48b — Sign-in waits in minutes

**Read first:** `docs/v2/money-copy.md` Approvals (30 Nov 2026, F48b); docs/tasks/F48/report.md ("Notes for the owner":
design-match N1); `features/auth/{login-screen,code-screen,login-state}.ts*`; memory `copy-amharic-literally`.

## Goal
The owner (30 Nov 2026, "Yes, use minutes"): with real SMS a sign-in wait can last up to an hour, and in Amharic
"በ1:00:00" reads as a time of day (Ethiopian 1:00 is 7 am). A wait of a minute or more reads in minutes.

## Scope
1. The three lines with `{time}` on A2 and A3, approved in English (money-copy.md Approvals, 30 Nov 2026):
   - `auth.phRateLimited`: "Too many codes for now. Try again in {minutes, plural, one {# minute} other {# minutes}}."
   - `auth.otpLocked`: "Too many wrong codes. Try again in {minutes, plural, one {# minute} other {# minutes}}."
   - `auth.resendIn`: "You can ask for a new code in {minutes, plural, one {# minute} other {# minutes}}"
   Minutes are rounded up and tick down as the wait passes; under a minute, today's live countdown ("0:45") stays (keep
   today's keys for it, or add `…Seconds` keys reusing today's lines; no other new wording).
2. Copy the English by script from money-copy.md, never retyped; draft the Amharic (no `TODO(am)` in shipped
   messages), put it into new rows in money-copy.md §9 marked for the native review.

Out: the "a code may still arrive" line (needs drop-backend to tell the 503's meanings apart: the PM asks there); any
other copy; speed work.

## Acceptance criteria
1. A test per line: 40 min reads "40 minutes" (en) and its Amharic, 1 min "1 minute", 59 s the countdown (on whole
   seconds, as `formatCountdown` rounds them: 60 s is "1 minute", 59 s "0:59", "1:00" never shows); the minutes
   tick down; each seen failing first; `checkScreen()` on A2's and A3's long waits in en and am.
2. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: design-match, quality, spec.

## Notes
- Size S (~45 min).
