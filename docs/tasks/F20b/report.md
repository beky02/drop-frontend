# F20b — report

**Status:** done. Final `pnpm verify` green on cdf76ee (main aced293 merged in). Panel: 4/4 PASS, no BLOCKER or MAJOR;
one MINOR fixed in code (Q1, a7f6a30, not re-reviewed: proven by its tests), the rest documented or follow-ups. Ready
for the PM to merge.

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
| Full check (before main merged) | `pnpm check` | PASS: tests ui 500 (498 + 2), miniapp 1063, api 1254, live 222, core-ts 164, config 57, i18n 19, telebirr 15, root 128 |
| Screens (AC1) | `pnpm screens` ×2 on 3062da7, ×1 on e3890ab (this checkout's ports: static 22350, fake-live 22351) | PASS: 801 passed each run, 364 PNGs each, no flaky; comparison below |
| Build | `pnpm build` (live) on 3062da7 and on the branch | PASS both |
| Size (AC4) | `pnpm size` on 3062da7 and on the branch | PASS (all under 300 KB, none over 290 KB); +0.04–0.06 kB per route, table below |
| Full check (main merged) | `pnpm check` on e8af088 | PASS: ui 500, miniapp 1063, api 1255, live 222, core-ts 164, config 57, i18n 19, telebirr 15, root 147 |
| Full verify (before the Q1 fix) | `pnpm verify` on 0426b17 (main 3062da7 merged in) | PASS in 238 s: check, build, size, Playwright live 14 passed, static 801 passed, dev 2 passed; no flaky |
| Full verify (final) | `pnpm verify` on cdf76ee (Q1 fix, main aced293 merged in) | PASS in 421 s: check (ui 501, miniapp 1063, api 1255, live 222, core-ts 164, config 57, i18n 19, telebirr 15, root 147), build, size (figures as in the table), Playwright live 14, static 801, dev 2 passed; no flaky |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | Screens: 242/244 stable PNGs byte-identical; the 2 others and all 120 time-driven ones differ only where time or animation does (Screens). Stylesheet comparison below |
| 2 | PASS | `tokens.test.ts` › "V1 aliases (F20b, until F36)" › "each alias keeps V1's value of the name it replaces" fails with `--c-v1-secondary` at `#3d3d5c` (Tests proven) |
| 3 | PASS | `rg -nP '(?<![\w-])([\w-]+:)*[a-z]+-text-[23]\b|(?<![\w-])([\w-]+:)*shadow-sheet\b|var\(--(c-text-[23]|e-sheet)\)' packages/ui/src apps/*/app apps/*/src` → no output, exit 1 |
| 4 | PASS (budget unchanged; +0.04–0.06 kB accepted, from the spec's names) | `pnpm verify` green on 0426b17 and, final, on cdf76ee (Automated gate). Size-limit: every route +0.04–0.06 kB gzipped (table under Screens), from the longer class names (`text-v1-secondary` is 6 characters longer than `text-text-2`, ~160 uses, in the JS chunks) and the three alias declarations. Byte-equal figures can't happen under the spec's own names. Largest route `/drop/live` 279.55 kB, under the 290 KB line and the 3 KB perf-budget trigger (Deviations) |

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
| Q1 fix: the pin block on its own | file-level `spec` pointed at `docs/handoff/tokens/tokens.css` (F21 simulated) | old block (0426b17): "each alias keeps V1's value…" FAILS; new block (a7f6a30): all 3 pin tests PASS (only the v1-spec checks F21 rewrites fail) |
| Q1 fix › "declares exactly these aliases" | an extra `--c-v1-extra: #3d3d5c` in tokens.css | FAIL: `expected [ '--c-v1-body', '--c-v1-extra', …(2) ] to deeply equal [ '--c-v1-body', …(2) ]`; restored → PASS |
| Q1 fix › AC2 again | `--c-v1-secondary: #3d3d5c` on the new block | FAIL: `expected '#3d3d5c' to be '#55557a'`; restored → 9/9 PASS |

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
No frame changes; AC1 compares every PNG `pnpm screens` writes (364: every frame/state in en and am, 360 × 800 at
2.75×). "Before" = `pnpm screens` twice on main 3062da7 (this worktree detached there), "after" = once on the branch
(e3890ab, main merged in, same base). Each set copied out of `e2e/screenshots/` before the next run. Compared with a
`sharp` raw-RGBA pixel diff. The PNG sets and the scripts live in this session's scratchpad (not committed;
screenshots are git-ignored), so the commands and their output are recorded here:

```bash
# S = the session scratchpad; shots/{before1,before2,after1} = copies of e2e/screenshots/ after each run
git switch --detach 3062da7; pnpm screens; cp -R e2e/screenshots $S/shots/before1   # twice: before1, before2
git switch task/F20b-token-aliases; pnpm screens; cp -R e2e/screenshots $S/shots/after1
node $S/pixdiff.mjs . $S/shots/before1 $S/shots/before2 --json $S/b1b2.json   # {"bytes":244,"diff":120}
node $S/pixdiff.mjs . $S/shots/before1 $S/shots/after1  --json $S/a-b1.json   # {"bytes":247,"diff":117}
node $S/pixdiff.mjs . $S/shots/before2 $S/shots/after1  --json $S/a-b2.json   # {"bytes":243,"diff":121}
node $S/explain.mjs $S/b1b2.json $S/a-b1.json $S/a-b2.json 4
```

`pixdiff.mjs` decodes each PNG pair to raw RGBA (sharp) and reports identical bytes, or the differing pixel count, box
and row bands. `explain.mjs` takes the PNGs that are byte-equal across the two befores ("stable") and checks them
byte-equal after; for the rest it counts pixels where after differs from both befores outside the befores' varying
row bands (± 4 px). Its output:

```text
stable: 242 byte-identical after, 2 not
  STABLE CHANGED home-loading-en.png: diff 321px
  STABLE CHANGED live-c2-sending-am.png: diff 20px
time-driven: 120; equal to one of the befores: 6; with pixels outside the varying bands: 8
  detail-default-en.png: 30px outside (rows 2101–2103), a≠b1 8725, a≠b2 7737
  detail-fees-en.png: 30px outside (rows 2101–2103), a≠b1 4806, a≠b2 4413
  detail-fees-free-en.png: 30px outside (rows 2150–2152), a≠b1 4806, a≠b2 4413
  detail-free-en.png: 30px outside (rows 2150–2152), a≠b1 8725, a≠b2 7737
  detail-rules-en.png: 30px outside (rows 2101–2103), a≠b1 4806, a≠b2 4413
  detail-shared-en.png: 30px outside (rows 2101–2103), a≠b1 8725, a≠b2 7737
  join-sending-am.png: 983px outside (rows 1878–1927), a≠b1 6244, a≠b2 6380
  join-sending-en.png: 893px outside (rows 1878–1927), a≠b1 4785, a≠b2 4194
```

- **The two befores disagree on 120 PNGs** (time-driven): countdown and "opens in" headers, "Joining closes at
  <wall-clock time>", drop-log timestamps, the busy spinners' angle, the skeleton's `animate-pulse`, the demo panel's
  sim. They differ only in narrow row bands (e.g. `detail-default-en`: rows 64–97 and 2069–2096).
- **The other 244 are stable: 242 byte-identical after.** The 2 that changed:
  - `home-loading-en.png`: 770 channel values differ, max delta **1/255**, in the skeleton blocks (`States.tsx`'s
    `motion-safe:animate-pulse`); `home-loading-am` shows the same 1/255 noise between the two befores. A swap of the
    two greys would be ≥ 24/255.
  - `live-c2-sending-am.png`: 20 px in a 35 × 36 box, the bid button's spinner at another angle (crop checked);
    `live-c2-sending-en` happened to match.
- **The 120 time-driven ones:** every pixel where "after" differs from *both* befores lies inside the bands that vary
  between the befores (± 4 px), except 8 PNGs, all checked by crop (before1 | before2 | after):
  - `detail-{default,fees,fees-free,free,rules,shared}-en`: 30 px at rows 2101–2103, the lower edge of "Joining closes
    at Nov 26, 4:32 / 4:36 / 4:40 AM", whose digits changed; same grey in all three.
  - `join-sending-{am,en}`: rows 1878–1927, the busy button's spinner angle beside "Pay ETB 10 & join" (confined
    to an 18 × 18 css px box; the label is identical).
  - The `detail-*-en` pixels are glyph edges re-anti-aliased by the line's re-flow: design-match dumped them, 80 px of
    the same ink, #55557a (`v1-secondary`), moved about 1 px.
- **Two "time-driven" PNGs are really load-race captures** (design-match D1, corrected here):
  `home-demo-collapsed-en.png`'s before1 is a different capture (no "ETB 85" balance chip, no product placeholders,
  everything ~13 css px higher), so its bands cover 72% of rows and the band check says little. Compared with
  before2 instead: 512 px differ, all inside the first winner's thumbnail (x 88–219, y 1447–1578: "LG 55 TV"
  placeholder in before2, empty tile after); nothing else differs. `home-demo-collapsed-am` is the same race (its
  befores differ in that thumbnail only) and its after is byte-identical to before1. Images and the balance racing the
  capture, not a token effect (follow-up: the screens test should wait for them).
- **Build provenance** (design-match D4): before1 was a turbo cache miss (hash `13332db835a8a7bb`), before2 a hit on the
  same hash (so the befores measure run-time noise only), after1 a miss on `d17c67825798f6c9`; the after build's CSS in
  `apps/miniapp/out` has `.text-v1-secondary{color:var(--c-v1-secondary)}` and `.shadow-v1-sheet{…var(--e-v1-sheet)…}`.
- **Every alias renders on a byte-identical PNG** (design-match D5): `shadow-v1-sheet` on `limits-break-sheet-en` and
  the live room's bar in `live-c4-leading-en`; `border-v1-secondary` and the disabled button on
  `welcome-unchecked-am`; `text-v1-secondary` / `text-v1-body` on settings, fairness and the live feed; panel.tsx's
  inline `var()` on `home-demo-open` and `live-demo-open`.
- **Excluded:** none. **Verdict:** no pixel changed that the clock, an animation or a load race doesn't change between
  two runs of the same code.

### Size-limit, before (3062da7) and after (branch)
| Route | Before kB | After kB | Δ |
|---|---|---|---|
| / | 265.65 | 265.70 | +0.05 |
| /claim | 265.55 | 265.61 | +0.06 |
| /drop | 273.72 | 273.77 | +0.05 |
| /drop/live | 279.50 | 279.55 | +0.05 |
| /drop/result | 265.94 | 265.99 | +0.05 |
| /drop/wait | 271.50 | 271.55 | +0.05 |
| /practice | 252.42 | 252.47 | +0.05 |
| /settings | 263.84 | 263.90 | +0.06 |
| /settings/fairness | 265.48 | 265.53 | +0.05 |
| /settings/help | 252.44 | 252.49 | +0.05 |
| /settings/how | 258.31 | 258.35 | +0.04 |
| /settings/limits | 264.55 | 264.60 | +0.05 |
| /wallet | 252.41 | 252.45 | +0.04 |
| /welcome | 256.36 | 256.42 | +0.06 |

## Review findings
Panel on 0426b17: spec-verifier PASS, quality-reviewer PASS, design-match PASS, a11y-i18n PASS. No BLOCKER or MAJOR.

| Id | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| Q1 | quality-reviewer | MINOR | The pin block wasn't self-contained: it read the file-level `spec`, which F21 points at the V2 handoff, so F21 would have to edit the guard | Fixed in a7f6a30: the block reads design-spec-v1.md itself, holds its alias map, and also fails on a fourth `--c-v1-*`/`--e-v1-*` name (Tests proven) |
| Q2 | quality-reviewer | MINOR | Nothing in `pnpm check` keeps AC3 true: new V1 code could still use `text-text-2`/`shadow-sheet` and take V2's colour at F21 | Follow-up: a guard has to tell V1 files from V2 ones (the first V2 component, F24, will use `text-text-2` on purpose), which is F21's call; meanwhile the PM's note for F23's plan gate covers lane B |
| S1 | spec-verifier | MINOR | AC4 "size-limit unchanged" vs +0.04–0.06 kB per route not recorded as accepted; "5 characters" should be 6 | Fixed in the docs: plan's AC4 row, report AC4 "PASS (budget unchanged; growth accepted)", Deviations, 6 characters |
| S2 | spec-verifier | MINOR | AC1's comparison commands and output weren't in report.md | Fixed: commands, script descriptions and `explain.mjs` output under Screens |
| D1 | design-match | MINOR | `home-demo-collapsed-en` explained as time-driven; it is a load-race capture, and the band check barely covers it | Fixed in the docs (Screens: compared with before2, 512 px in one thumbnail); follow-up for the screens test |
| S3 | spec-verifier | MINOR (note) | docs/v2/plan.md §3 and §5 still credit F20b with the Storybook removal | Follow-up for the PM (not F20b's file) |

Notes (no decision needed):
- D2: the `detail-*-en` out-of-band pixels are re-anti-aliased glyph edges of the same #55557a ink (wording updated).
- D3: design-match checked in-band ink on all 169 bands ≥ 9 rows: after's darkest colour equals a before's in every one.
- D4/D5: build hashes and per-alias byte-identical screens added to Screens.
- Q3/Q4, A2/A3: quality-reviewer and a11y-i18n each re-proved the rename one-for-one (forward rename + Prettier vs
  HEAD; literal-by-literal class multisets) and found no element with two same-property utilities whose order flips.
- Q5: `packages/ui/README.md:27` ("offline text is `text-2`") joins the README follow-up.
- A1: alias values and theme mapping confirmed; contrast unchanged.

## Gaps
- The 120 time-driven PNGs can't be byte-compared; they are checked by band (above). A colour change inside a varying
  band alone would be missed by the band check, but design-match checked the ink there (D3: in all 169 bands ≥ 9 rows,
  after's darkest colour equals one of the befores'), and the same classes render on the 242 stable PNGs, which are
  byte-identical.
- Story screenshots are no longer in `pnpm screens` (F20a); the renamed stories weren't rendered.

## What changed
- `packages/ui/tokens.css`, `styles.css`: three V1 role aliases at V1's values (`--c-v1-secondary` #55557a,
  `--c-v1-body` #3d3d5c, `--e-v1-sheet`), mapped to `text-/bg-/border-v1-secondary`, `text-v1-body`,
  `shadow-v1-sheet`.
- 58 V1 `.tsx` files (37 in `packages/ui/src`, 21 in `apps/miniapp/src`): every V1 use of `text-2`, `text-3` and
  `sheet` moved to the aliases (157 replacements), Prettier re-sorted and re-wrapped the class strings.
- `packages/ui/src/tokens.test.ts`: the aliases are accepted as V1 §2's own values, and a self-contained pin block
  (reads design-spec-v1.md itself) holds exactly three aliases, each to the value of the name it replaces and to its
  own theme entry.

## Deviations from the design
None on screen (AC1). One against the plan's wording: AC4's "size-limit unchanged" is met as "budget unchanged and
green"; the figures grow +0.04–0.06 kB gzipped per route because the spec's alias names are longer (spec-verifier S1,
MINOR, accepted).

## Contract requests
None.

## Follow-ups
- PM, `docs/v2/plan.md`: §3's row "`pnpm-lock.yaml`, `package.json` dependencies: F20b (removes Storybook)" → F38;
  §5's heading "(F20b, F20c)" → "(F38, F20c)".
- PM, lane B: V1 code written before F21 (F23's room edits) should use the `v1-*` names.
- F21: `packages/ui/README.md:24` and `:27` ("offline text is `text-2`", now `v1-secondary`) and
  `.claude/skills/frontend-patterns/SKILL.md:231` name `shadow-sheet` / `text-2` / `text-text-2`; true as V2
  utilities, worth a line saying V1 code uses the `v1-*` aliases until F36.
- F21 (Q2): a guard that keeps V1 code off `text-text-2/3`, `*-text-2`, `shadow-sheet` and the reused `var()`s until
  V1 is deleted (a test or lint rule over V1 files; F21 decides how V1 and V2 files are told apart).
- Screens test (F20c's area specs, D1): `home-demo-collapsed` captures before the product images and the balance chip
  have loaded (a load race seen in one of three runs); wait for them before `checkScreen()`.
