# F21a — report

## Review brief
- **Tokens** (`packages/ui/tokens.css`): the handoff's `:root` and reduced-motion block as written, three named
  deviations (`--tap-min` 48 px; `--font` = the self-hosted Inter + the phone's Ethiopic font; Amharic body styles at
  line-height ≥ 1.5, headings included, in unlayered `[lang|="am"]` / `[lang|="en"]` blocks after `:root`), then V1's
  names: same-valued
  ones alias a V2 token (`--c-surface: var(--c-stage)`…), the rest keep V1's literal value.
- **Theme** (`packages/ui/styles.css`): every token → a utility under its own name (`bg-stage`, `text-h1`,
  `rounded-pill`, `shadow-card`, `inset-shadow-ring-1`, `p-s-4`, `min-h-tap-min`, `duration-fast`, `ease-standard`).
  V1 keeps `rounded-card` 20, `rounded-btn` 16, `text-body` 15/24, `text-title` 18/24 in Amharic too (literals), so
  V2's are `rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`, `text-v2-title`. V1's `@layer base` lang block is gone (V1 Small aliases Caption, Micro is shared).
- **Tests:** `tokens.test.ts` rewritten (handoff parity, theme mapping, every V1 name pinned, F20b's three, the
  two-way V1/V2 guard over `src/v1-files.txt`); `contrast.test.ts` new (WCAG AA, failing pairs named).
- **Docs:** `packages/ui/README.md` token section, `frontend-patterns/SKILL.md` token line, `design-spec-v1.md`
  deleted; the F21 split specs (F21a/b/c) and the parent's fixes (the owner's answers 2–4).
- **Risk:** a V1 pixel moving. Proven not to: built CSS diff, full `pnpm screens` byte compare (two after-runs to
  tell time from change), V1 pins. The compare caught one (the live-demo panel's inline `var(--lh-small)`), fixed in
  `814feba` with a test that every `var()` a source file reads is declared.
- **The user's decisions** (given up front): the split, `?id=` only, wait/live keep `get("id")`, F21c waits for F20c.
- **Not done here:** i18n (F21b), routes/links/slots (F21c), the kit (F24); no handoff value changed.

## Automated gate
Lean gate before review (docs/v2/plan.md §4), on `814feba` with `main` (`e2d227d`, F22b) merged in:

| Check | Result | Command |
|---|---|---|
| check | PASS: miniapp 54 files, 1,063 tests; root 147; `@drop/ui` incl. `tokens.test.ts` (23, 25 after the review) and `contrast.test.ts` (4, 5 after the review); i18n, contract types, Prettier, static-export source all OK | `pnpm check` |
| build | PASS | `pnpm build` (live) |
| size | PASS, budget 300 kB, every route +0.68–0.69 kB from F21a (table) | `pnpm size` |
| screens | PASS, 801 tests × 3 runs (before, after1, after2) + the demo re-shot (8) | `pnpm screens` |
| `pnpm verify` before review | PASS on `e160d39` (`main` e2d227d merged), exit 0, 3 min 56 s; Playwright live 14, static 801, dev 2, none retried | `pnpm verify` |
| **final `pnpm verify`, after the review fixes** | attempt 1 FAIL (load, see Gaps); **attempt 2 PASS on `b106f3a`** (`main` e2d227d merged), exit 0, 5 min 27 s: 30/30 tasks (miniapp 54 files, 1,063 tests, re-run; the rest replayed from attempt 1's identical inputs), root 147; i18n, contract types, static export (source and out), "api mode (live) OK"; size-limit as below; Playwright live 14, static 801, dev 2, none retried | `pnpm verify` |

Size-limit, gzipped first load, from the final `pnpm verify` (`b106f3a`). "Before" was measured on `main` 3bc3a6d;
F22b (merged into `main` since) added +0.90–0.99 kB by its own report, so F21a's share is the last column: the V2
variables in every route's CSS (+693 B gzipped in the built stylesheet). Largest route `/drop/live` 281.21 kB, under
290; below the perf-budget trigger (+3 KB).

| Route | main 3bc3a6d | + F22b (its report) | + F21a (this branch) | F21a Δ |
|---|---|---|---|---|
| `/` | 265.7 | 266.63 | 267.32 | +0.69 |
| `/claim` | 265.61 | 266.52 | 267.21 | +0.69 |
| `/drop` | 273.77 | 274.73 | 275.41 | +0.68 |
| `/drop/live` | 279.55 | 280.52 | 281.21 | +0.69 |
| `/drop/result` | 265.99 | 266.9 | 267.59 | +0.69 |
| `/drop/wait` | 271.55 | 272.54 | 273.23 | +0.69 |
| `/practice` | 252.47 | 253.37 | 254.06 | +0.69 |
| `/settings` | 263.89 | 264.82 | 265.5 | +0.68 |
| `/settings/fairness` | 265.53 | 266.46 | 267.15 | +0.69 |
| `/settings/help` | 252.49 | 253.39 | 254.08 | +0.69 |
| `/settings/how` | 258.35 | 259.26 | 259.95 | +0.69 |
| `/settings/limits` | 264.6 | 265.52 | 266.2 | +0.68 |
| `/wallet` | 252.45 | 253.35 | 254.04 | +0.69 |
| `/welcome` | 256.42 | 257.32 | 258.01 | +0.69 |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `tokens.test.ts` 23 tests and `contrast.test.ts` 4 pass (`pnpm check`); the handoff `--c-stage` changed to `#EEF1F7` fails "every handoff token is in tokens.css…" (Tests proven); F20b's three-alias block passes with its values written in the test; `git ls-files docs/design/design-spec-v1.md` is empty and no code or tooling reads it (only F20b's and F21's own task docs mention it) |
| 2 | PASS | `text-text-2` planted in `features/home/home-screen.tsx` fails "V1 files use no name V2 revalued or added"; a new `apps/miniapp/src/zz-v2.tsx` with `rounded-card` fails "other files use no V1-only name"; both pass on every real file (Tests proven) |
| 3 | PASS | built CSS diff: only added variables and same-value re-pointing (Screens); every `pnpm screens` PNG byte-identical or time-driven, the one real change (demo panel) fixed in `814feba` and re-shot identical; Home and live-room pairs in the Screens table |
| 4 | PASS | final `pnpm verify` exit 0 on `b106f3a`, after the review fixes (Automated gate) |

## Tests proven
Each new test went red once against the break shown, then green when restored (`git checkout`).

| Test | What was broken | Result |
|---|---|---|
| "every handoff token is in tokens.css with its value, but the named deviations" | the handoff's `--c-stage` `#EEF1F6` → `#EEF1F7` (AC1: a changed handoff value) | 1 failed |
| "every V1 token resolves to V1's value" + F20b's "each alias keeps V1's value…" | `--c-v1-secondary` → `#3d3d5c` (the swap) | 2 failed |
| "each body style is at least 13 px at line-height ≥ 1.5 in Amharic" | Amharic `--lh-body` 23 → 20 px | 1 failed |
| the Amharic block (suite) | the `[lang]` blocks wrapped in `@layer base` (where they'd lose to `:root`) | suite failed to load (no unlayered `[lang]` rule) |
| "V1 files use no name V2 revalued or added" | `className="text-text-2"` appended to `features/home/home-screen.tsx` | 1 failed, names the file and `text-text-2` |
| "other files use no V1-only name" | a new `apps/miniapp/src/zz-v2.tsx` with `rounded-card` | 1 failed, names the file |
| "reads every V1 file that still exists, and only source files" | the walk's `existsSync` given a URL it can't see (the bug the first proof found) | 1 failed |
| "has no type size, radius or numeric spacing but the design's" | `--spacing-4: var(--s-4)` added (would make V1's `p-4` 10 px) | 2 failed |
| "every handoff token has its utility…" + 4 more | `--radius-v2-card` renamed `--radius-card` (V2's 16 over V1's 20) | 5 failed |
| "every text token on every surface passes 4.5:1, or is listed…" | `--c-link` → `#2a9a7c` (lighter) | contrast + parity + pin failed |
| same, the list's honesty half | `never("text", "white")` added (a pair that passes) | 1 failed |
| "not copied: the Google Fonts import…" | `@import url("https://fonts.googleapis.com/…")` at the top of tokens.css | 1 failed |
| "every token a source file reads with var() is declared" (+ the `--lh-small` pin) | the V1 alias `--lh-small` removed from both `[lang]` blocks (the bug the screens found) | 3 failed, names `panel.tsx: --lh-small` |

**After the review fixes** (`d8e4ede`), each broken once, restored from git (only the four files touched):

| Test | What was broken | Result |
|---|---|---|
| "every text style but the clocks is at least 13 px at line-height ≥ 1.5 in Amharic" | Amharic `--lh-h1` 39 → 33 px | 1 failed |
| "V1 files use no name V2 revalued or added" | `var(--c-text-2, #55557a)` in code in `home-screen.tsx` | 1 failed, names `var(--c-text-2` |
| same | `text-(--c-stage)` in `home-screen.tsx` | 1 failed, names `text-(--c-stage` |
| "every utility that reads a token is in `@theme inline`…" | `--text-caption--line-height` moved into plain `@theme` | 1 failed |
| "has no type size, radius, shadow, line-height or numeric spacing…" | `--leading-*: initial` removed | 1 failed |
| the guard (`names()`) | a literal `--ease-snappy` added to the theme | 3 failed: "classify this utility" |
| "the handoff's weights are Tailwind's own font-* weights" | the handoff's `--fw-semibold` 600 → 500 | 2 failed (with parity) |
| "every colour token is checked here, or named as not text" | `--c-teal` added to tokens and theme | 2 failed (with parity) |
| "not copied: …" (selectors) | `::backdrop` taken out of the reduced-motion block | 1 failed |
| "other files use no V1-only name" | a new file using `text-title` (V1's) | 1 failed, names the file |
| (negative) comments don't count | a new file whose comment says `rounded-card` | passes, as it should |

The first run of the guard proofs stayed green: under jsdom, `existsSync(new URL(…))` returned false, so the walk saw
no files. Fixed in `2a6f6df` (string paths) with a test that the walk reads every listed file; both proofs then failed
as they should.

## Self-review
- Server is right, money, clock, idempotency: not touched (CSS tokens and tests only).
- New values: no V2 token is used yet; every V1 name resolves to V1's value (pinned); `text-small` and `text-micro`
  now read the handoff's caption and micro variables with the same values in both languages (tested per language).
- Async tests: none (file parsing only).
- Static export: no config, route or runtime change; the build writes the same pages.
- Boundaries and privacy: not touched.
- Copy: no strings added or changed.
- Screens: every `pnpm screens` PNG before and after (below).
- Docs: the plan's Files and AC→tests tables match the code (test names updated after writing them).

## Screens
No frame: F21a changes no screen. The proof is that V1 didn't move: every `pnpm screens` PNG (364, 360 × 800, en and
am) from `main`'s tokens ("before", 3bc3a6d) against this branch, shot twice ("after1", "after2" on 2a6f6df), each run
801 tests passed. `cmp` per file, then a pixel diff (sharp) of each differing pair with its bounding box in css px.

| Comparison | Identical | Differ |
|---|---|---|
| before → after1 | 245 | 119 |
| after1 → after2 (same code: what time and animation vary) | 247 | 117 |

The 119:
- **5 were a real change, now fixed:** `home-demo-collapsed-en`, `home-demo-open-{am,en}`, `live-demo-open-{am,en}`
  were equal in both afters but not before: the live-demo panel's paragraphs at line-height 1.5 instead of V1's 18 px.
  `apps/miniapp/src/lib/live-demo/panel.tsx:94` reads `var(--lh-small, 1.5)` inline, and V1's `@layer base` block that
  declared it was gone. Fixed in `814feba` (V1 alias `--lh-small: var(--lh-caption)` in both `[lang]` blocks) with a
  new test, "every token a source file reads with var() is declared", red without the alias (names `panel.tsx:
  --lh-small`), green with it. Re-shot (`pnpm screens --grep "demo-(open|collapsed)"`): 7 of 8 demo PNGs
  byte-identical to before; `home-demo-collapsed-am` differs only where the "before" shot caught the product images
  unloaded (blank image wells, F20b D1's load race; viewed).
- **114 are time-driven:** each differs on the same pixel rows as after1 → after2: start times and countdowns
  (Home 27 × 10 css px at the clock digits, detail, join, top-up and waiting-room header lines), fairness and result
  timestamps, the welcome spinner. 61 boxes reach further left inside the same text band (the hour digit changed
  between before and after, ~40 min apart; after1 → after2 only the minutes). `join-sending-am` also differs in an
  18 × 18 box on the button: the busy spinner's angle (viewed side by side).

**Home and live-room pairs (AC3):**
| Screen | States | am | en | Matches before |
|---|---|---|---|---|
| Home | live, empty, empty-alerts-on, error, loading, offline, postponed, results, results-winners | identical | identical | yes, byte for byte |
| Home | upcoming, upcoming-joined, free | clock digits only | clock digits only | yes (viewed `home-upcoming-am`: "2:35" → "3:18", nothing else) |
| Home | demo-open, demo-collapsed | identical after `814feba` (collapsed-am: the load race) | identical after `814feba` | yes |
| Live room | c1–c11 (every state), bid-unknown, fee-changed, loading, not-found-socket, offline, on-break, paused, paused-snapshot, replaced, spectator, syncing, demo-collapsed | identical | identical | yes, byte for byte |
| Live room | demo-open | identical after `814feba` | identical after `814feba` | yes |

**After the review fixes** (the final `pnpm verify`'s static run, `b106f3a`): 242 of 364 PNGs byte-identical to
"before"; the other 122 are the same time-driven set plus 8 whose capture caught a clock a second later or an
animation in another phase under the slower run: `live-c3-accepted-am`, `live-c5-outbid-en`, `live-c9a-back-am` (the
bid bar clock "1:01" → "1:00", viewed), `live-c9a-sheet-final-{am,en}` ("13 s ago" → "14 s ago", viewed),
`topup-*` (the waiting-room countdown "5:14:30" → "5:14:29" under the sheet, viewed), `home-loading-am` (the
skeleton's pulse phase, viewed; F20b saw the same), `live-c2-sending-am` (a 20 px spinner) and
`home-demo-collapsed-am` (the image load race). No layout, colour or type change anywhere.

**Built CSS** (`apps/miniapp/out`, mock build; `prettier --parser css` of each, then `diff -u`): 6,904 → 7,597 B
gzipped on the final build (+693 B: the V2 variables in `:root` and the `[lang]` blocks). Every changed rule, besides
added variables (final build, `b106f3a`):

```diff
-    --font-sans: var(--font-inter), "Noto Sans Ethiopic", ui-sans-serif, system-ui, sans-serif;
+    --font-sans: var(--font);          /* --font is that same stack, in tokens.css */
-    border-top-left-radius: var(--radius-sheet);     /* rounded-t-sheet: 24px */
+    border-top-left-radius: var(--r-sheet);          /* 24px */
-    font-size: var(--fs-micro);                      /* text-micro: 12px, Amharic 13px */
+    font-size: var(--t-micro);                       /* 12px, Amharic 13px */
-    font-size: var(--text-small);                    /* text-small: 13px */
-    line-height: var(--tw-leading, var(--lh-small)); /* 18px, Amharic 20px */
+    font-size: var(--t-caption);                     /* 13px */
+    line-height: var(--tw-leading, var(--lh-caption)); /* 18px, Amharic 20px */
-  @layer base { :root, [lang|="en"] { --lh-small: 18px; --fs-micro: 12px; --lh-micro: 16px }
-                [lang|="am"] { --lh-small: 20px; --fs-micro: 13px; --lh-micro: 20px } }
+  [lang|="am"] { --lh-small: var(--lh-caption); … }  [lang|="en"] { … }   /* unlayered, after :root */
+  @media (prefers-reduced-motion: reduce) { :root, ::backdrop { --m-fast: 0ms; --m-base: 0ms } }
```

(Comments added here; the diff itself is in the scratchpad, `css-final.diff`.) `text-title`'s rule is main's again
after the review fixes (V1's literal 18/24/700). Every rule that changed re-points a utility to a variable with the same
value: `rounded-t-sheet` `var(--radius-sheet)` → `var(--r-sheet)` (24 px), `text-title` → `var(--t-title)` /
`var(--lh-title)` / `var(--fw-bold)` (18/24/700), `text-micro` → `var(--t-micro)` (12, Amharic 13), `text-small` →
`var(--t-caption)` / `var(--lh-caption)` (13/18, Amharic 13/20), `--font-sans` → `var(--font)` (the same stack). V1's
`@layer base` lang block went; the new `[lang|=am]` / `[lang|=en]` blocks sit unlayered after `:root` (bytes 27,621
and 27,730 after 24,920).

## Review findings
Panel on `e160d39`: spec-verifier PASS, quality-reviewer PASS, design-match PASS, a11y-i18n PASS. No BLOCKER or MAJOR.
Fixes in `d8e4ede` (code) and `b106f3a` (docs), not re-reviewed (MINORs; each proven by a break above).

| ID | Reviewer | Severity | Summary | Decision |
|---|---|---|---|---|
| S1 | spec-verifier (also design-match D1, a11y-i18n A5) | MINOR | Amharic H1–H3 and Title under 1.5; design-spec §2.2 says Amharic text | fixed in `d8e4ede`: §2 wins, every style but the clocks ≥ 1.5 (H1 26/39 … Title 18/27); V2's Title is `text-v2-title` (V1 holds `text-title` 18/24) |
| S2 | spec-verifier (also quality note) | MINOR | report counted 27 tests for tokens.test.ts | fixed (23, then 25) |
| S3 | spec-verifier | MINOR | plan's AC table: guard has 5 tests; the var() test missing | fixed in `b106f3a` |
| S4 | spec-verifier | MINOR | AC3 asks for the CSS diff in report.md | fixed: hunks under Screens |
| Q1 | quality | MINOR | guard missed `var(--x, fallback)`, `var( --x )`, `text-(--x)`, theme variables | fixed in `d8e4ede` |
| Q2 | quality | MINOR | nothing kept token utilities in `@theme inline` | fixed: test |
| Q3 | quality | MINOR | Tailwind's default shadows, inset/drop shadows, `leading-*` still on | fixed: reset to `initial` (no V1 file uses them; grep), tested |
| Q4 | quality | MINOR | an unclassified literal utility would be called V1 | fixed: explicit `V1_LITERALS`, "classify this utility" |
| Q5 | quality | MINOR | the handoff weights = Tailwind's untested | fixed: test |
| Q6 | quality | MINOR | contrast lists hand-kept | fixed: every colour must be classified |
| Q7 | quality | MINOR | new V1 files and comments not covered by the guard's guidance | fixed: header, messages; comments stripped |
| Q8 | quality | MINOR | `norm()` `$10`, whitespace, lookups at collection time | fixed |
| D2 | design-match | MINOR | no paragraph style (Body 15/22) | follow-up (F24) |
| D3 | design-match | MINOR | README: 800 "the clock only" | fixed (clock digits and prize amounts, design-spec §2.3) |
| A1 | a11y-i18n | MINOR | `muted` placeholders called fine at 3:1 | fixed: test says placeholders are under AA; owner ask |
| A2 | a11y-i18n | MINOR | reduced motion not on `::backdrop` | fixed |
| A3 | a11y-i18n | MINOR | focus ring 1:1 on indigo surfaces; `ring-1` field boundary 1.26:1 | follow-up, owner ask (design) |
| A4 | a11y-i18n | MINOR | `muted` under-3:1 list incomplete | fixed: exact two-way list (disabled-bg exempt) |
| A6 | a11y-i18n | MINOR | 0 ms durations: no `transitionend` | fixed: README says never wait on it |

Notes: Tailwind's `font-medium`/`font-black` still exist (weights aren't reset; the kit uses only 400/600/700/800);
Body L in Amharic makes a two-line label 48 px of text, so F24's buttons use a min-height; `--chip-h` 36 and `--pill-h`
28 are visual heights, interactive chips need `min-h-tap-min`.

## Gaps
- **Flaky under load:** the first final `pnpm verify` (attempt 1, on `b106f3a`) took 39 min and failed 10 miniapp test
  files: the first error a 17 s timeout in "TOO_LATE before the phone's clock reaches 0:00: the header says Ended too
  (F06b D4)", then cascading 4–21 ms failures (claim, live room). The same suite alone passed 54/54 files, 1,063
  tests, in 84 s, and attempt 2 passed whole. No miniapp file changed in this task; the machine was loaded (another
  lane's run, likely). This is BACKLOG's F20d note ("two lanes' uncached pnpm check at once was never measured"): the
  first measurement of it, for the PM.
- Not verified: the admin app's screens (no screenshot suite; its utilities resolve to the same values, built CSS
  unchanged in rules); Android WebView rendering (F12); a real Amharic two-line heading at 1.5 (no V2 screen yet).
- The guard's frozen list doesn't know about V1 files created later unless they add their line (its messages say so).

## What changed
- `packages/ui/tokens.css` is the V2 handoff's tokens with three named deviations; V1's names follow as aliases or
  V1 literals.
- `packages/ui/styles.css` gives every token a utility under its own name; V1 keeps `rounded-card`, `rounded-btn`,
  `text-body` and `text-title` (V2: `rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`, `text-v2-title`); Tailwind's
  default shadows and line-heights are off.
- `tokens.test.ts` checks the handoff, the theme, every V1 value, Amharic at 1.5, every `var()` a file reads, and the
  V1/V2 guard (`src/v1-files.txt`); `contrast.test.ts` checks WCAG AA pair by pair and that every colour is classified.
- `design-spec-v1.md` deleted; README and frontend-patterns updated; F21 split into F21a/b/c with the owner's fixes.

## Deviations from the design
- `--tap-min` 48 px, not 44 (design-spec §2.2, O40).
- `--font`: the self-hosted Inter, then the phone's Ethiopic font; no Google Fonts import (ADR-F07, O39).
- Amharic text at line-height ≥ 1.5 (H1 26/39, H2 22/33, H3 20/30, Title 18/27, Body L 16/24, Body 15/23, Body S
  14/21, Caption 13/20, Micro 13/20; design-spec §2.2, CLAUDE.md rule 8). The clock digits keep the design's.
- Not copied: the `.tabular`, `.clock-live`, `.btn-*` helpers (F24's kit).
- Four utility names differ from the token names (`rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`,
  `text-v2-title`) while V1 holds the plain ones (plan §3: `features/wait` and `features/live` can't be edited before F23).

## Contract requests
None.

## Follow-ups
- **The owner — avatar contrast:** white initials on `avatar-2` (#4C6FFF, 4.18:1) and `avatar-4` (#8C5CF5, 4.23:1)
  pass AA only as large text (≥ 18.66 px bold); the boards draw 12–14 px initials, and indigo text fails too
  (4.00, 3.95). A larger initial or darker colours: decide before F24 builds the Avatar.
- **The owner — `muted`:** under 3:1 even as an icon colour on `stage` (2.91), `line-soft` (2.89) and
  `disabled-bg` (2.84); placeholders in `muted` are 3.29:1 on white (text, so under AA). Design question for F24's
  inputs and icon tiles.
- **F36:** rename `rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`, `text-v2-title` back to the plain names when V1 is gone, or keep
  them; delete `packages/ui/src/v1-files.txt` and the guard (owner ask, can wait).
- **The owner — focus and field rings (A3):** `--ring-focus` (2 px indigo inset) is invisible on indigo surfaces and
  is also the "selected" mark on presets; `--ring-1` (`line`) as a field boundary is 1.26:1 on white. A design call for
  F24 (an outer offset outline, for example).
- **F24 — paragraphs (D2):** 05 §2 wants Body paragraphs at 15/22; no token. A `text-v2-para` (15/22, Amharic 15/23)
  in styles.css and the `[lang]` blocks, rather than `leading-[22px]` (which would put Amharic at 1.47).
- **F20c / the owner:** `checkScreen()` fails Amharic text under line-height 1.5: V2's styles meet it now, V1's
  headings (Display 26/34, Title 18/24) don't and can't change before F36. F20c exempts V1 headings or lists them.
- **F24:** the handoff's helpers (`.tabular`, `.clock-live`, `.btn-primary`, `.btn-secondary`) become kit components;
  the README table lists the utilities they use.
- **Every V2 screen task:** a V1 file rewritten in place deletes its line in `packages/ui/src/v1-files.txt` (the
  guard's message says so); both lanes may edit that list, one line each.
