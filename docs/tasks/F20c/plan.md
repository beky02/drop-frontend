# F20c — plan

**Auto-approved** (chain + lane mode, lane B; the owner's three answers of 26 Nov 2026 given up front by the PM).

## Understanding
`checkScreen(page, testInfo, { name, locale, ownPhone? })` is the one check every later route-state e2e test ends in.
At 360 × 800 it fails, with one line per problem and the rule's name first, on axe, touch targets, width, Amharic
size and line-height, motion under reduced motion, console and page errors, missing messages, visible `TODO(am)` or raw
keys and full phone numbers; on a pass it writes `e2e/screenshots/<name>-<locale>.png`. An auto fixture in
`e2e/fixtures.ts` listens to the page's console from creation. `e2e/check-screen.spec.ts` proves each rule on a
`page.setContent` page of its own. V1 screens, frozen until F36, are let off a rule only through a pinned list,
`e2e/v1-exempt.ts`. The area specs (F20e) and the moved story checks and e2e typecheck (F20f) are split off.

## Doc conflicts and decisions
- **D1 — the split (the owner, 26 Nov 2026):** F20c → F20e → F20f, one after another in lane B. This task writes F20e's
  and F20f's specs, partitions `owns:`, points F23 (`depends_on: [F22, F20f]`) and F21c (waits for F20e) at them, and
  fixes the F20 parent's table. Parent ACs: 1, 5 here (as AC1, AC3); 2 → F20e; 3, 4 → F20f. AC2 here is new (D2).
- **D2 — V1 exemptions (the owner, 26 Nov 2026):** a pinned list in its own file, `e2e/v1-exempt.ts` (F20e/F20f add
  rows, F36 deletes the file). An entry matches only where the element shows that V1 style: `el.closest(selector)` and,
  for the Amharic rules, the computed size/line-height pair V1 gives. So V2 text inside a V1 screen (18/27, 26/39) is
  still checked. `check-screen.spec.ts` pins the exact entries.
- **D3 — a throwaway sweep** (not committed): `checkScreen()` over all 351 route-states today's `screens.spec.ts`
  reaches, en and am. 312 passed on the first rules; each of the rest had one cause:
  | Finding | States | Decision |
  |---|---|---|
  | The clock's `sr-only` "የቀረው ጊዜ" at 56 px | 29 live-room am states | Visually hidden text (clipped 1 px box) is skipped by the size and target rules (it isn't seen); the copy rules still read it (it is heard). Not an exemption. |
  | V1 Switch's `transition-colors` running under reduce | join-joined-sms-am, settings-number-on-am | "Motion" is what moves: a colour fade isn't (WCAG 2.3.3 "motion animation"; handoff 05 "no slide-ins or pulses"). Every other transition and every CSS or script animation counts. |
  | "like 0912 345 678" in `claim.phoneInvalid`'s copy | claim-invalid en/am | A number the copy itself writes is no one's: numbers found in `MESSAGES` (both locales) pass. |
  | The fake live server's refusals ("WebSocket connection to … failed: 503") | live-offline en/am | Like the mock API's 4xx/5xx answers ("Failed to load resource"): states the test chose. Only this checkout's fake-live port and the mock API's origin are let through. |
  | V1 not-found link 150 × 24 (`live-room-screen.tsx:972`; its twin at :760 has `min-h-12`) | live-not-found-socket en/am | V1 exemption (D2), `rule: "target"`. Follow-up for F23/F28. |
  | The user's own `+251 912 345 142` | claim-we-call en/am | F20e passes `ownPhone` (E1/E2 only, rule 9). Not here. |
  | D1's confetti never renders under reduced motion (its reach helper waits for it) | result-celebration am | F20e's (the state runs en only, or am asserts no confetti). Not here. |
- **D4 — `ownPhone` is the number, not a flag:** only the user's own number passes on E1/E2; anyone else's still fails.
- **D5 — am runs with reduced motion:** `screenUse(locale)` in `fixtures.ts` gives the context options
  (`reducedMotion: "reduce"` for am, `"no-preference"` for en); `checkScreen()` fails an am page without it
  ("Amharic runs with reduced motion"), so no area spec can forget it.
- **D6 — phone forms:** `+251` and 9 digits, local mobile (`09…`, `07…`, or without the 0), or 9–10 bare digits, with
  spaces/hyphens (never a line break) between; none inside a longer run of letters, digits and hyphens (hashes, seeds,
  `DR-` codes). The spec said "+251 and 9 digits, or 9–10 bare digits"; the spaced local form is added (the lead's
  scope: F33's copy uses spaced forms; `0912 345 678` would pass otherwise).
- **D7 — raw keys:** a dotted path whose first segment is one of `MESSAGES.en`'s namespaces (so URLs and "e.g." pass).
- **D8 — the self-test's PNGs** go to `testInfo.outputPath()` through a `dir` option, not `e2e/screenshots/`. A failing
  screen's PNG is attached to the test instead of written.
- **D9 — `animations` option** (default `"disabled"`, as every screens test shoots today): D1's confetti state needs
  `"allow"` (F20e), and `check-screen.ts` is F20c's file.
- **D10 — width against the fixed 360 (found in Phase 2):** a phone-emulated page zooms out to fit what overflows,
  so `window.innerWidth` grows with the overflow and the rule never fired. `inspect` measures against `SCREEN.width`;
  a page at another viewport fails with the viewport line alone (nothing else can be measured). The sweep re-ran the
  same 349/351 with it.
- No conflict between the spec, the plan §4–§5, CLAUDE.md rules 8–10 and the owner's answers.

## Design
No contract operation, query, MSW handler, route, screen, money, idempotency key or i18n key: e2e only.
- `e2e/fixtures.ts`: `test = base.extend({ screenLog: [listen, { auto: true }] })`; a `WeakMap<Page, ScreenLog>` that
  `screenLogOf(page)` reads (it throws for a page not from this `test`); `screenUse(locale)`; re-exports `expect`.
- `e2e/check-screen.ts`: `checkScreen()` runs one `page.evaluate(inspect)` (targets, width, Amharic, motion, text
  rules), then the viewport, the reduced-motion setup, axe (`WCAG` from `e2e/routes.ts`) and the fixture's log; one
  `Error` listing every line; `RULES` names each rule for the messages and the self-test.
- `e2e/v1-exempt.ts`: `V1_EXEMPT` (3 entries: Display, Title, the not-found link).
- Messages only through `e2e/routes.ts` (`MESSAGES`, `WCAG`, `Locale`); F21b moves the JSON files.

## Screens and states
None: this task changes no screen. The self-test's pages are `page.setContent` fixtures.

## Files
- `e2e/check-screen.ts` (new): `checkScreen()`, `RULES`, `SCREEN`, `SCREENSHOTS_DIR`.
- `e2e/fixtures.ts` (new): the auto fixture, `screenLogOf`, `screenUse`.
- `e2e/v1-exempt.ts` (new): the pinned V1 list.
- `e2e/check-screen.spec.ts` (new): AC1, AC2.
- `docs/tasks/F20c/{spec,plan,report}.md`.
- Outside `owns:` (the owner's D1, docs only): `docs/tasks/F20e/spec.md`, `docs/tasks/F20f/spec.md` (new),
  `docs/tasks/F20/spec.md` (the split table, lane order, the package.json note), `docs/tasks/F23/spec.md`
  (`depends_on`, Depends on), `docs/tasks/F21c/spec.md` (F20c → F20e in four places). Left for the PM (board files, or a
  file lane A may touch): `docs/tasks/README.md`, `BACKLOG.md`, `docs/v2/plan.md` §5's "(F20c)" → F20f,
  `docs/tasks/F21/spec.md:22,90,102–105`, and the one-word "F20c" → "F20f" pointers in F24:23, F26:83/116, F27:93,
  F28:73, F30:107, F38:54 (report.md lists them).

## Acceptance criteria → tests
| AC | Test (e2e/check-screen.spec.ts) | How it proves it |
|---|---|---|
| 1 | `a clean page passes and writes its PNG` (en, am) | every rule silent; the PNG exists in the test's output |
| 1 | `<rule> fails: …` one per rule: axe, touch target, wider than 360, horizontal scroll, Amharic under 13 px, Amharic line-height, running animation under reduce, console error, page error, missing message, visible TODO(am), raw key, phone, viewport, Amharic without reduced motion | the thrown message has the rule's name and the offending element |
| 1 | `phone numbers: …` (each form fails; passes only as `ownPhone`; mask, hash, alphanumeric run, `DR-` codes, copy example pass) | table-driven over the AC's strings |
| 1 | `motion: fails only under reduce, passes inside [data-essential-motion], a colour fade passes` | the same page in three contexts |
| 1 | `width: content inside a horizontal scroller passes` | a 600 px track inside `overflow-x: auto` |
| 1 | `visually hidden Amharic text isn't held to the size rules` | an `sr-only` 56/56 label passes; the same visible fails |
| 1 | `a page not from e2e/fixtures.ts is refused` | `screenLogOf` throws the import hint |
| 2 | `V1_EXEMPT is pinned` | `toEqual` the three entries |
| 2 | `a V1 heading passes in its utility; the same pair without it fails; V2's pair inside it is still checked` | `.text-title` 18/24 passes, a bare 18/24 fails, a 26/34 inside `.text-title` fails |
| 3 | `pnpm verify` (under the lock) | report.md's gate table; size-limit before/after |

## Risks
- **Privacy (rule 9):** false passes would hide another user's number on V2 screens. The table of forms in the self-test,
  and `ownPhone` as the number (D4), cover it.
- **Accessibility:** a rule too loose lets V2 ship below the bar; too strict and F20e drowns. The sweep (D3) shows the
  rules pass 312/351 of today's states as written and every other state has a named cause.
- **Flakes:** a transition caught mid-run fails the motion rule only under reduce, where V2 tokens make durations 0 ms.
- Money, live/clock, bundle: untouched (e2e only).

## Out of scope
The area specs, `routes.spec.ts`, F20b D1 (F20e); the moved story checks, the e2e typecheck, the `LOCAL_LIVE_*` ban
(F20f); any screen or copy change; `playwright.config.ts` and root scripts; the board files.

## Sub-tasks
F20e and F20f (D1), specs written in this task. F20c itself is S (~1–1.25 h, the lead's scope).
