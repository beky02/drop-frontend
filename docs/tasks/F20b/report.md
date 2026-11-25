# F20b — report

**Status:** implemented, `pnpm check` green; **waiting for F20a** (port rule from the PM): AC1's screenshots and
AC4's `pnpm verify` run once F20a is merged into `main` and `main` into this branch.

## Review brief
- **What:** three V1 role aliases at V1's values, so F21 can revalue the names V2 reuses (`--c-text-2`/`--c-text-3`
  swap, `--e-sheet` changes) with no V1 pixel moving. No screen, copy or value change.
  - Tokens: `packages/ui/tokens.css` (`--c-v1-secondary` #55557a, `--c-v1-body` #3d3d5c, `--e-v1-sheet`),
    `packages/ui/styles.css` (`--color-v1-*`, `--shadow-v1-sheet` in `@theme inline`).
  - Rename: 157 uses in 58 V1 `.tsx` files (37 `packages/ui/src`, 21 `apps/miniapp/src`, incl. `live-demo/panel.tsx`'s
    inline `var()`); Prettier re-sorted/re-wrapped class strings. Diff: `git diff main...HEAD`.
  - Test: `packages/ui/src/tokens.test.ts`, aliases accepted as V1 §2 values + a self-contained pin `describe`.
- **Where the risk is:** rendering order. Tailwind sorts same-property utilities by name, so 4 rules move (see "AC1
  supporting evidence"); safe only if no element carries both of a moved pair. Proof: the stylesheet diff, the
  className scan, and the screenshots (Screens).
- **Owner/PM decisions:** started beside F20a on the owner's word; screenshots and verify after F20a merged (3062da7,
  merged into this branch as e3890ab). Tokens.stories' `COLOURS` list left alone (the lead).
- **Not done here:** V2 values (F21), Storybook removal (F38), `packages/ui/README.md` and the frontend-patterns skill
  text (follow-ups), board files (the PM).

## Automated gate
| Check | Command | Result |
|---|---|---|
| Baseline on the base (394892f) | `pnpm check` | PASS (before any change) |
| Unit (pin test) | `pnpm --filter @drop/ui exec vitest run src/tokens.test.ts` | PASS, 8 tests |
| Rename mapped back | reverse-rename + Prettier, `cmp` with `HEAD` for all 58 files | PASS, byte-identical |
| Stylesheets | `postcss` + `@tailwindcss/postcss` on both apps' `globals.css`, before/after | PASS (below) |
| AC3 | `rg` (below) | PASS, no match |
| Full check | `pnpm check` | PASS: typecheck, lint, i18n, contract types, Prettier, static export; tests ui 500 (498 + 2), miniapp 1063, api 1254, live 222, core-ts 164, config 57, i18n 19, telebirr 15, root 128 |
| Screens, build, size, verify | — | waiting for F20a |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | waiting for F20a (supporting evidence done) | Stylesheet comparison below; screenshots after F20a |
| 2 | PASS | `tokens.test.ts` › "V1 aliases (F20b, until F36)" › "each alias keeps V1's value of the name it replaces" fails with `--c-v1-secondary` at `#3d3d5c` (Tests proven) |
| 3 | PASS | `rg -nP '(?<![\w-])([\w-]+:)*[a-z]+-text-[23]\b|(?<![\w-])([\w-]+:)*shadow-sheet\b|var\(--(c-text-[23]|e-sheet)\)' packages/ui/src apps/*/app apps/*/src` → no output, exit 1 |
| 4 | waiting for F20a | |

### AC1 supporting evidence: the compiled stylesheets
Both apps' CSS compiled before (base 394892f) and after the rename with the apps' own PostCSS pipeline
(`@tailwindcss/postcss`, unminified). After mapping the new names back (`v1-secondary`→`text-2`, `v1-body`→`text-3`,
`v1-sheet`→`sheet`):

- **Same rules, same declarations:** the sorted-lines diff of before vs after-mapped is only the three alias
  declarations in `:root` (`--c-v1-secondary: #55557a`, `--c-v1-body: #3d3d5c`, `--e-v1-sheet: 0 -8px 28px …`),
  in miniapp and admin alike. No rule appeared, disappeared or changed a value.
- **Order:** Tailwind 4.3.5 sorts same-property utilities by name, so four base rules move, exactly as predicted:
  - `bg-v1-secondary` now after `bg-toast`, `bg-transparent`;
  - `text-v1-body`, `text-v1-secondary` now after `text-transparent`, and `v1-body` before `v1-secondary`;
  - `shadow-v1-sheet` now after `shadow-toast`.
  No variant rule (`disabled:`, `peer-checked:`…) moved.
- **No element can carry both of a moved pair:** a scan of every `className` group and class map in the 58 files finds
  none with a renamed utility and `toast`/`transparent` (or both aliases) of the same kind and variant. The only
  `bg-text-2` (Switch's knob) sits beside `bg-white` in a ternary; Checkbox's `text-transparent` shares its element
  with `border-v1-secondary` only (another property); `shadow-toast` is only on Toast. Components that take a
  renamed class through `className` are the icons and `Spinner`, whose base sets no colour.

## Tests proven
| Test | What was broken | Result |
|---|---|---|
| `tokens.test.ts` › V1 aliases › "each alias keeps V1's value of the name it replaces" | `--c-v1-secondary: #3d3d5c` | FAIL: `--c-v1-secondary: expected '#3d3d5c' to be '#55557a'`; restored → PASS |
| same | the two aliases swapped (`#3d3d5c` / `#55557a`) | FAIL, same message |
| same | `--c-v1-secondary: var(--c-text-2)` (the alias following the reused name) | FAIL: `expected 'var(--c-text-2)' to be '#55557a'` |
| `tokens.test.ts` › V1 aliases › "the theme maps each alias to its own token" | `--color-v1-secondary: var(--c-v1-body)` in styles.css | FAIL: `expected 'var(--c-v1-body)' to be 'var(--c-v1-secondary)'` (and "the theme has no colour but the tokens" fails too) |
| both, before the aliases existed | tokens.css/styles.css without the aliases | FAIL (2 of 8), the right reason: alias undeclared |

## Self-review
- Server is right, money, clock, idempotency: not touched (no logic, no amounts, no keys; class names only).
- New values: each alias replaces exactly the old name it stands for (the reverse-rename check is byte-identical for
  all 58 files), and the stylesheet shows each alias with the old value.
- Async tests: none added; the two new tests are synchronous file reads.
- Static export: `check-static-export --source` OK; nothing routing- or config-related changed.
- Boundaries and privacy: no imports changed; no phone numbers.
- Copy: no strings added or changed (one test name and one comment now say `v1-secondary`).
- Screens: pending F20a (AC1).
- Docs: plan's Files list matches the diff (58 `.tsx` + tokens.css, styles.css, tokens.test.ts); no file outside
  `owns:`; F20d's and F20a's files untouched.

## Screens
Waiting for F20a: `pnpm screens` twice on the base (to find time-driven PNGs), once on the branch, then `cmp` and a
pixel diff of every PNG in `e2e/screenshots/`.

## Review findings
_(after the panel)_

## Gaps
- AC1's screenshots and AC4 are not run yet (port rule until F20a merges).

## What changed
- `packages/ui/tokens.css`, `styles.css`: three V1 role aliases at V1's values (`--c-v1-secondary` #55557a,
  `--c-v1-body` #3d3d5c, `--e-v1-sheet`), mapped to `text-/bg-/border-v1-secondary`, `text-v1-body`,
  `shadow-v1-sheet`.
- 58 V1 `.tsx` files (37 in `packages/ui/src`, 21 in `apps/miniapp/src`): every V1 use of `text-2`, `text-3` and
  `sheet` moved to the aliases (157 replacements), Prettier re-sorted and re-wrapped the class strings.
- `packages/ui/src/tokens.test.ts`: the aliases are accepted as V1 §2's own values, and a self-contained pin block holds
  each alias to the value of the name it replaces and to its own theme entry.

## Deviations from the design
None: no screen changes.

## Contract requests
None.

## Follow-ups
- PM, `docs/v2/plan.md`: §3's row "`pnpm-lock.yaml`, `package.json` dependencies: F20b (removes Storybook)" → F38;
  §5's heading "(F20b, F20c)" → "(F38, F20c)".
- PM, lane B: V1 code written before F21 (F23's room edits) should use the `v1-*` names.
- F21: `packages/ui/README.md:24` and `.claude/skills/frontend-patterns/SKILL.md:231` name `shadow-sheet` /
  `text-text-2` as examples; true as V2 utilities, worth a line saying V1 code uses the `v1-*` aliases until F36.
