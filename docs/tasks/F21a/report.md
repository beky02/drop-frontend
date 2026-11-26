# F21a — report

## Review brief
- **Tokens** (`packages/ui/tokens.css`): the handoff's `:root` and reduced-motion block as written, three named
  deviations (`--tap-min` 48 px; `--font` = the self-hosted Inter + the phone's Ethiopic font; Amharic body styles at
  line-height ≥ 1.5 in unlayered `[lang|="am"]` / `[lang|="en"]` blocks after `:root`), then V1's names: same-valued
  ones alias a V2 token (`--c-surface: var(--c-stage)`…), the rest keep V1's literal value.
- **Theme** (`packages/ui/styles.css`): every token → a utility under its own name (`bg-stage`, `text-h1`,
  `rounded-pill`, `shadow-card`, `inset-shadow-ring-1`, `p-s-4`, `min-h-tap-min`, `duration-fast`, `ease-standard`).
  V1 keeps `rounded-card` 20, `rounded-btn` 16, `text-body` 15/24 (literals), so V2's are `rounded-v2-card`,
  `rounded-v2-btn`, `text-v2-body`. V1's `@layer base` lang block is gone (V1 Small aliases Caption, Micro is shared).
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
| check | PASS: miniapp 54 files, 1,063 tests; root 147; `@drop/ui` incl. `tokens.test.ts` (27) and `contrast.test.ts` (4); i18n, contract types, Prettier, static-export source all OK | `pnpm check` |
| build | PASS | `pnpm build` (live) |
| size | PASS, budget 300 kB, every route +0.65–0.66 kB from F21a (table) | `pnpm size` |
| screens | PASS, 801 tests × 3 runs (before, after1, after2) + the demo re-shot (8) | `pnpm screens` |
| final `pnpm verify` | (after the review, below) | `pnpm verify` |

Size-limit, gzipped first load. "Before" was measured on `main` 3bc3a6d; F22b (merged into `main` since) added
+0.90–0.99 kB by its own report, so F21a's share is the last column: the V2 variables in every route's CSS (+645 B
gzipped in the built stylesheet). Largest route `/drop/live` 281.18 kB, under 290; below the perf-budget trigger.

| Route | main 3bc3a6d | + F22b (its report) | + F21a (this branch) | F21a Δ |
|---|---|---|---|---|
| `/` | 265.7 | 266.63 | 267.29 | +0.66 |
| `/claim` | 265.61 | 266.52 | 267.17 | +0.65 |
| `/drop` | 273.77 | 274.73 | 275.38 | +0.65 |
| `/drop/live` | 279.55 | 280.52 | 281.18 | +0.66 |
| `/drop/result` | 265.99 | 266.9 | 267.56 | +0.66 |
| `/drop/wait` | 271.55 | 272.54 | 273.19 | +0.65 |
| `/practice` | 252.47 | 253.37 | 254.03 | +0.66 |
| `/settings` | 263.89 | 264.82 | 265.47 | +0.65 |
| `/settings/fairness` | 265.53 | 266.46 | 267.11 | +0.65 |
| `/settings/help` | 252.49 | 253.39 | 254.05 | +0.66 |
| `/settings/how` | 258.35 | 259.26 | 259.92 | +0.66 |
| `/settings/limits` | 264.6 | 265.52 | 266.18 | +0.66 |
| `/wallet` | 252.45 | 253.35 | 254.01 | +0.66 |
| `/welcome` | 256.42 | 257.32 | 257.98 | +0.66 |

## Acceptance criteria
(filled below)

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

**Built CSS** (`apps/miniapp/out`, mock build, before → after; `pnpm prettier` then `diff -u`): 6,904 → 7,549 B
gzipped (+645 B: the V2 variables in `:root`). Every rule that changed re-points a utility to a variable with the same
value: `rounded-t-sheet` `var(--radius-sheet)` → `var(--r-sheet)` (24 px), `text-title` → `var(--t-title)` /
`var(--lh-title)` / `var(--fw-bold)` (18/24/700), `text-micro` → `var(--t-micro)` (12, Amharic 13), `text-small` →
`var(--t-caption)` / `var(--lh-caption)` (13/18, Amharic 13/20), `--font-sans` → `var(--font)` (the same stack). V1's
`@layer base` lang block went; the new `[lang|=am]` / `[lang|=en]` blocks sit unlayered after `:root` (bytes 27,621
and 27,730 after 24,920).

## What changed
- `packages/ui/tokens.css` is the V2 handoff's tokens with three named deviations; V1's names follow as aliases or
  V1 literals.
- `packages/ui/styles.css` gives every token a utility under its own name; V1 keeps `rounded-card`, `rounded-btn` and
  `text-body` (V2: `rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`).
- `tokens.test.ts` checks the handoff, the theme, every V1 value and the V1/V2 guard (`src/v1-files.txt`);
  `contrast.test.ts` checks WCAG AA pair by pair.
- `design-spec-v1.md` deleted; README and frontend-patterns updated; F21 split into F21a/b/c with the owner's fixes.

## Deviations from the design
- `--tap-min` 48 px, not 44 (design-spec §2.2, O40).
- `--font`: the self-hosted Inter, then the phone's Ethiopic font; no Google Fonts import (ADR-F07, O39).
- Amharic body styles at line-height ≥ 1.5 (Body L 16/24, Body 15/23, Body S 14/21, Caption 13/20, Micro 13/20;
  CLAUDE.md rule 8). Headings and clocks keep the design's line-heights, as V1's do.
- Not copied: the `.tabular`, `.clock-live`, `.btn-*` helpers (F24's kit).
- Three utility names differ from the token names (`rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`) while V1
  holds the plain ones (plan §3: `features/wait` and `features/live` can't be edited before F23).

## Contract requests
None.

## Follow-ups
- **The owner — avatar contrast:** white initials on `avatar-2` (#4C6FFF, 4.18:1) and `avatar-4` (#8C5CF5, 4.23:1)
  pass AA only as large text (≥ 18.66 px bold); the boards draw 12–14 px initials, and indigo text fails too
  (4.00, 3.95). A larger initial or darker colours: decide before F24 builds the Avatar.
- **The owner — `muted`:** under 3:1 even as an icon colour on `stage` (2.91), `line-soft` (2.89) and
  `disabled-bg` (2.84); placeholders in `muted` are 3.29:1 on white (text, so under AA). Design question for F24's
  inputs and icon tiles.
- **F36:** rename `rounded-v2-card`, `rounded-v2-btn`, `text-v2-body` back to the plain names when V1 is gone, or keep
  them; delete `packages/ui/src/v1-files.txt` and the guard (owner ask, can wait).
- **F24:** the handoff's helpers (`.tabular`, `.clock-live`, `.btn-primary`, `.btn-secondary`) become kit components;
  the README table lists the utilities they use.
- **Every V2 screen task:** a V1 file rewritten in place deletes its line in `packages/ui/src/v1-files.txt` (the
  guard's message says so); both lanes may edit that list, one line each.
