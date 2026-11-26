---
id: F20c
title: "checkScreen() and its self-test"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20a]
lane: B # fills lane B's wait for drop-backend's B17 (F22 → F20c → F20e → F20f → F23)
backend: [] # nothing: e2e only
owns: [e2e/check-screen.ts, e2e/check-screen.spec.ts, e2e/fixtures.ts,
  "e2e/v1-exempt.ts (new; F20e and F20f add rows, F36 deletes it)"]
frames: []
touches_money: false
touches_live: false
touches_ui: false # no screen changes: checkScreen() only reads the screens (a11y-i18n is on the panel all the same)
touches_api: false
touches_security: false # the phone rule is a test-side check of CLAUDE.md rule 9; no app code changes
---
# F20c — `checkScreen()` and its self-test

**Design frames:** none (no screen changes)  
**Depends on:** F20a (the static project's `*.spec.ts` glob)  
**Size:** S (~1–1.25 h; split from F20, 25 Nov 2026, then into F20c → F20e → F20f by the owner, 26 Nov 2026)  
**Review panel:** spec-verifier, quality-reviewer and a11y-i18n (the axe, 48 px, Amharic and motion rules are its
area), even though `touches_ui` is false.  
**Read first:** CLAUDE.md rules 8–10, docs/v2/plan.md §4–§5, docs/tasks/F20/spec.md (the parent), `playwright.config.ts`
as F20a left it, `e2e/routes.ts`, `e2e/stories.spec.ts` as it was before F20a deleted it (`git show 45c4629^:e2e/stories.spec.ts`,
the target, width and Amharic checks), BACKLOG's F21a row on V1's Amharic headings.

## Goal
Every later V2 task checks its screens the same way, in one place: one `checkScreen()` call at the end of each state
test proves accessibility, touch targets, width, Amharic sizing, motion, console health, copy and privacy, and writes
the screenshot. This task builds that function and proves each of its rules on a page of its own; F20e puts it at the
end of every route-state test, F20f brings back Storybook's real-browser checks.

## Scope
- **`checkScreen(page, testInfo, { name, locale, ownPhone? })`** in `e2e/check-screen.ts`, with an auto fixture in
  `e2e/fixtures.ts` that records console errors, page errors and use-intl's `MISSING_MESSAGE` from page creation.
  At 360 × 800 it fails on:
  - an axe violation (`WCAG` tags from `e2e/routes.ts`);
  - a visible target under 48 × 48;
  - any element wider than 360 (outside a horizontal scroller) or a horizontal scroll;
  - Amharic text (an element whose own text has Ethiopic letters) under 13 px or line-height under 1.5;
  - a running animation outside `[data-essential-motion]`, checked only when the page runs with
    `reducedMotion: "reduce"` (every am test does, through the fixture file's `screenUse(locale)`; en keeps motion on);
  - a console or page error or a missing message;
  - visible `TODO(am)` or a raw key (`ns.key` text, `ns` one of the message namespaces);
  - a full phone number: `+251` and 9 digits, a local mobile number, or 9–10 bare digits, with spaces or hyphens
    between the digits, none of them inside a longer run of letters, digits and hyphens (so fairness hashes and seeds
    and `DR-` codes pass), unless it is the user's own `ownPhone` (E1/E2 only).

  Then it writes `e2e/screenshots/<name>-<locale>.png`. What each rule takes as given (plan D3–D10, review round 1):
  - "visible" is the browser's `checkVisibility()` with a box; visually hidden (`sr-only`) text is skipped by the size
    and target rules and still read by the copy rules, which also read `aria-label`, `aria-description`, `alt`,
    `title`, `placeholder` and a button input's value (outside `aria-hidden`);
  - a target is 48 × 48 in one box, its own or its label's; behind the top modal nothing counts;
  - "a horizontal scroller" is one meant to scroll sideways (`overflow-x-auto`/`-scroll`, an inline `overflow-x`, or
    `[data-scroll-x]`), never a vertical one;
  - motion is anything running but a colour fade; am pages must run with reduced motion (`screenUse`);
  - the mock API's 4xx/5xx and `net::ERR_FAILED` answers and this checkout's fake-live refusals are states the test
    chose, not console errors; MSW's own `[MSW]` warnings are;
  - a number the copy itself writes (`MESSAGES`) is no one's; `+251`, `251`, local and bare forms count;
  - the page's `<html lang>` must be the test's `locale`; options `animations` and `dir` for the screenshot.
- **V1's pinned exemptions** (the owner, 26 Nov 2026): V1 can't change before F36, so `e2e/v1-exempt.ts` lists each V1
  utility a rule exempts, with its reason. It starts with V1's Display (26/34) and Title (18/24) for the Amharic
  line-height rule. An entry matches only where the element shows that V1 style, so V2 screens get every rule in full.
- **`e2e/routes.ts` is read, not edited:** F21 (lane A) edits it. Messages come only through its exports (`MESSAGES`,
  `WCAG`, `Locale`), never the JSON paths, which F21b moves.

Out (do not build here):
- The area specs: `a11y.spec.ts` and `screens.spec.ts` folded into one spec per area, `routes.spec.ts`, F20b D1's
  home load race (F20e).
- The real-browser checks moved from the deleted `stories.spec.ts`, the e2e typecheck, F20a Q7's `LOCAL_LIVE_*` import
  ban (F20f).
- Any screen, copy or token change; the Playwright config and every root script (F20a, F20f).
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/`.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `e2e/check-screen.spec.ts`: one `page.setContent` fixture per rule fails `checkScreen()` with that rule's message,
   and a clean page passes. A full number (`+251911234142`, `+251 911 234 142`, `0911 234 142`) fails, and passes only as
   the page's own `ownPhone`; a mask (`+251 9•• ••• 142`), a 64-character hex hash, a 10-digit run inside a longer
   alphanumeric string and a `DR-` code pass. A running animation fails only under `reducedMotion: "reduce"`, and passes
   inside `[data-essential-motion]`. Content inside a horizontal scroller passes the width rule.
2. The V1 exemptions are pinned: `check-screen.spec.ts` fixes `V1_EXEMPT`'s exact entries; an Amharic heading in a
   listed V1 utility passes, the same size and line-height without it fails. report.md lists each entry with its reason.
3. `pnpm verify` passes (under the plan §2 lock); size-limit unchanged.

## Notes
- Parent F20c's AC1 and AC5 are this task's AC1 and AC3; AC2 is F20e's, AC3 and AC4 are F20f's (the owner, 26 Nov 2026).
- No route spec calls `checkScreen()` until F20e.
- The self-test writes its PNGs into its own test output, not `e2e/screenshots/`.
- Every later area spec (F21's routes, F24's shell, F26–F35's screens) ends its state tests in `checkScreen()`.
