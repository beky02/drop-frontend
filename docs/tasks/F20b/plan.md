# F20b — plan

**Auto-approved** (chain mode, lane A, started by /pm on 25 Nov 2026). The owner's answers given up front: start now
beside F20a; until the PM says F20a is merged, no `pnpm dev`, `pnpm verify`, `pnpm screens`, build + serve or
`playwright test` (shared fixed ports); stop at the screenshots with "waiting for F20a".

## Understanding
V2 reuses three V1 token names with other values: `--c-text-2` and `--c-text-3` swap (#55557a ↔ #3d3d5c) and
`--e-sheet` becomes `0 6px 24px rgba(27,26,58,.16)` (`docs/handoff/tokens/tokens.css`). If F21 changed them in place,
every V1 screen would change colour. This task moves every V1 use to three role aliases that keep today's values
(`v1-secondary` #55557a, `v1-body` #3d3d5c, `v1-sheet` V1's sheet elevation), so F21 can revalue the three names with
no V1 pixel moving. It is a mechanical rename: no screen, copy or token value changes, and a pin test holds the aliases
to their values.

## Doc conflicts and decisions
- **No product or copy conflict.** No design-spec §2 correction applies (no screen changes).
- **docs/v2/plan.md §3** still lists "`pnpm-lock.yaml`, `package.json` dependencies: F20b (removes Storybook)"; the
  Storybook removal moved to F38 (F20 and F20b specs, owner's "UI first" order). F20b touches no dependency. Stale row,
  for the PM to fix on main (plan.md is not F20b's file).
- **Names (assumption, from the spec's role names):** CSS variables `--c-v1-secondary`, `--c-v1-body`, `--e-v1-sheet`
  in `tokens.css` (the file's `--c-` colour / `--e-` elevation prefixes); theme entries `--color-v1-secondary`,
  `--color-v1-body`, `--shadow-v1-sheet` in `@theme inline`; utilities `text-v1-secondary`, `text-v1-body`,
  `border-v1-secondary`, `bg-v1-secondary`, `shadow-v1-sheet`. Each alias is its own literal value, not
  `var(--c-text-2)`, or F21's revalue would leak into V1.
- **The three V2 names stay declared at today's values** (`--c-text-2`, `--c-text-3`, `--e-sheet` and their theme
  entries): `tokens.test.ts` still checks tokens.css against design-spec-v1 §2 until F21, and F21 only revalues them.
- **CSS order (assumption checked):** Tailwind 4.3.5 sorts same-property utilities by candidate name (the tie-break
  in `compareCandidates`). The rename moves `v1-body` before `v1-secondary` (text-3 was after text-2), and moves the
  aliases after `toast`/`transparent` (colour) and `shadow-v1-sheet` after `sm`/`toast` (shadow). A scan of every
  className group and class map in the 58 files finds no element that can carry two such utilities of the same kind
  and variant (the kit's rule: "one fill and one text colour per state"), so no winner changes. The before/after
  stylesheet diff (step 3) and the screenshots (AC1) prove it.
- **Stories:** `*.stories.tsx` are in the owned glob and AC3's rg covers them, so their classes (and the Tokens
  board's "card 20 · shadow-sheet" caption) are renamed. The Tokens board's `COLOURS` list stays as it is (the lead:
  "text-2"/"text-3" there are token names, not V1 uses; F38 deletes the story). Story screenshots leave
  `pnpm screens` with F20a, so they are outside AC1.
- **The pin test** sits in its own `describe` in `tokens.test.ts` (the file the spec gives F20b; F21 keeps that block
  when it rewrites the rest). It maps name → value (a "the value is somewhere in §2" check would pass with the two
  swapped, since #3d3d5c is also a V1 value), and it holds no literal `var(--c-text-2)`, `var(--c-text-3)` or
  `var(--e-sheet)`, so AC3's rg stays clean.
- **AC1 method (the lead's risk notes):** "before" = `pnpm screens` on this branch's base with F20a merged, run twice
  to find PNGs that change on their own (time-driven); copied out of `e2e/screenshots/` before the "after" run. Any
  PNG excluded is listed with its reason. Ports are F20a's per-checkout ones, so no other checkout's server is reused.
- **Comments and test names** that say "text-2" for the offline text (`StatusLine.tsx`, `StatusLine.test.tsx`,
  tokens.css's `--c-offline` comment) are updated to the alias, since the class they describe changes; tokens.css's
  header names the aliases as its utility examples.
- **docs/v2/plan.md §5's heading** "Storybook's checks, moved (F20b, F20c)" is stale the same way: "(F38, F20c)".
  For the PM.
- **For lane B (the PM):** once F20b merges, V1 code written before F21 (F23's room edits) should use the `v1-*`
  names; a new `text-text-2/3` or `shadow-sheet` in V1 code would change when F21 revalues them.
- **Files outside `owns:`:** none edited. Not touched, for later tasks: `packages/ui/README.md:24` (its utilities table
  names `shadow-sheet`) and `.claude/skills/frontend-patterns/SKILL.md:231` (`text-text-2` as an example): both stay
  true as names of V2 utilities; F21 documents the V2 values.
- **F20d's files** (`kept-order.test.tsx`, `use-join.test.tsx`) and F20a's (`panel.test.tsx`, `demo.ts`): no token
  class in them, nothing to list.

## Design
No contract operation, API call, query, MSW handler, live field, error code, idempotency key, ETB amount or i18n key.

1. `packages/ui/tokens.css`: add a "V1 role aliases (F20b, until F36)" block with `--c-v1-secondary: #55557a`,
   `--c-v1-body: #3d3d5c`, `--e-v1-sheet: 0 -8px 28px rgba(27, 26, 58, 0.12)`.
2. `packages/ui/styles.css` `@theme inline`: `--color-v1-secondary`, `--color-v1-body`, `--shadow-v1-sheet`.
3. Mechanical rename (perl with word boundaries, then Prettier, whose Tailwind plugin re-sorts class strings):
   `text-text-2` → `text-v1-secondary` (incl. `disabled:`), `text-text-3` → `text-v1-body`, `border-text-2` →
   `border-v1-secondary`, `bg-text-2` → `bg-v1-secondary`, `shadow-sheet` → `shadow-v1-sheet`, `var(--c-text-2)` →
   `var(--c-v1-secondary)` (panel.tsx). Class assertions in the kit's tests follow.
4. `packages/ui/src/tokens.test.ts`: the aliases join the declared set as v1 §2's own values; a separate
   `describe("V1 aliases (F20b, until F36)")` pins each alias's literal value and theme mapping (self-contained, so F21
   keeps it when it rewrites the rest of the file).

## Screens and states
No frame changes. AC1 covers every screen `pnpm screens` captures (after F20a: mock build + the static project, every
frame/state in en and am at 360 × 800).

| Frame | Route or sheet | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| all | every route in `e2e/screens.spec.ts` | every state | `pnpm screens` on main (before) and on the branch (after), same base | `e2e/screenshots/*.png`, compared byte- and pixel-wise |

## Files
- `packages/ui/tokens.css` — the three aliases; `--c-offline` comment names the alias.
- `packages/ui/styles.css` — the three theme entries.
- `packages/ui/src/tokens.test.ts` — aliases accepted as v1 §2 values; the pin test.
- `packages/ui/src/**/*.tsx` (37 files: components, their tests, stories; the Tokens board only its classes and caption) — rename only.
- `apps/miniapp/src/**/*.tsx` (21 files: features, components, `lib/session-gate.tsx`) — rename only.
- `apps/miniapp/src/lib/live-demo/panel.tsx` — `var(--c-text-2)` → `var(--c-v1-secondary)`.
- `docs/tasks/F20b/{spec,plan,report}.md` — status, plan, report.

## Acceptance criteria → tests
| AC | Test / command | How it proves it |
|---|---|---|
| 1 | `pnpm screens` on main and on the branch (same base, after F20a), then `cmp`/pixel diff of every PNG | every PNG identical; the command and its output in report.md. Supporting evidence before F20a: the compiled stylesheet of both apps before/after, with names mapped back, differs only in the alias declarations and the order of the renamed rules |
| 2 | `packages/ui/src/tokens.test.ts` › "V1 aliases" › "each alias keeps V1's value" | flipping `--c-v1-secondary` to `#3d3d5c` fails it (run shown in report.md); a swapped theme mapping fails "the theme maps each alias to its own token" |
| 3 | `rg` over `packages/ui/src`, `apps/*/app`, `apps/*/src` for `text-text-[23]`, `[\w:-]+-text-[23]\b`, `shadow-sheet`, `var(--c-text-[23])`, `var(--e-sheet)` | no match (output in report.md) |
| 4 | `pnpm verify` (after `git merge main` with F20a in), `pnpm size` before/after | green; size-limit budget unchanged and green (bytes grow slightly with the spec's longer names: see report.md) |

## Risks
- **Rendering (the only real risk):** a winner change between two same-property utilities, from Tailwind's name sort
  (Decisions). Covered by the scan, the stylesheet diff and AC1's screenshots.
- **A missed use:** AC3's rg, plus Tailwind dropping unknown classes silently — the stylesheet diff shows any rule
  that disappeared.
- **Money, live/clock, privacy, security:** none touched (no logic changes).
- **Accessibility:** same colours, so same contrast.
- **Bundle:** class names grow by a few bytes in the JS; CSS adds three variables. AC4 records size-limit.

## Out of scope
Any V2 value (F21), Storybook removal (F38), `packages/ui/README.md` and the frontend-patterns skill text, `docs/`,
board files, CLAUDE.md, `.claude/`.

## Sub-tasks
None (S: ~160 mechanical replacements in 58 files, plus tokens and one test).
