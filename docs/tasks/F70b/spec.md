---
id: F70b
title: "Sign up's legal line is links only: \"Terms · Privacy\" under the 18+ checkbox, without the repeated \"18+ only. By continuing you accept the\""
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # now, while lane B waits for F66b; merges after F66b (the PM, 4 Dec 2026)
depends_on: [F70]
frames: ["V2Auth"]
touches_money: false
touches_live: false
touches_ui: true # sign up's legal line
touches_api: false
touches_security: false
owns:
  - apps/miniapp/src/features/auth/components/legal-line.tsx # a links-only form
  - apps/miniapp/src/features/auth/components/legal-line.test.tsx
  - apps/miniapp/src/features/auth/signup-screen.tsx # uses the links-only form
  - apps/miniapp/src/features/auth/signup-screen.test.tsx
  - e2e/auth*.spec.ts
  - e2e/legal*.spec.ts
  - docs/tasks/F70b/**
---
# F70b — Sign up's legal line is links only

**Read first:** F70's report ("Notes" → Design, and "Follow-ups"); `features/auth/components/legal-line.tsx`;
`signup-screen.tsx` around the checkbox; the screenshot `signup-default-en.png` from F70.

## Goal
The owner, 4 Dec 2026: "Links only". F70 put log in's legal line under sign up's checkbox so a person can open what
they accept. The checkbox already says "I'm 18 or older, and I accept DROP's Terms and Privacy." The line under it
repeats that ("18+ only. By continuing you accept the Terms · Privacy"). On sign up only, the line becomes just the two
links: **Terms · Privacy**.

## Scope
1. `LegalLine` gets a links-only form (a prop, e.g. `linksOnly`): the same two `/config` links for the locale, the same
   `safeLinkHref`, new tab, 48 px targets and the `·` between them, without `t("legal")`.
2. Sign up (A4) uses the links-only form under the checkbox. Welcome and log in keep the full line, unchanged.
3. **No new copy:** only the existing `auth.terms` and `auth.privacy` strings, in en and am. Don't change, add or remove
   any message key (`auth.legal` stays, Welcome and log in use it).
4. A tap on a link still never ticks the box (F70's test stays green).

Out:
- Any other wording on sign up, Welcome or log in.
- The `signup-consent-am` screen state (F70's other follow-up; add it here only if it's a one-line addition to the
  screens list).

## Acceptance criteria
1. Tests, each seen failing first:
   - sign up shows the two links and not the "18+ only. By continuing…" sentence, in en and am;
   - Welcome and log in still show the full line.
2. `checkScreen()` on sign up (default and ticked) in en and am; screenshots in `report.md`.
3. `pnpm verify` green on the branch **with F66b merged** (merge main in after F66b lands, then the final verify); no
   BLOCKER or MAJOR open. Reviewers: design-match, quality, spec. No smoke (copy and layout only, not a real-server
   path).

## Notes
- Size XS (~30 min plus the gate).
- Merge order: after F66b, so lane A's merge isn't re-verified a third time.
