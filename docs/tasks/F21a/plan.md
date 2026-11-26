# F21a — plan

**auto-approved** (chain mode, lane A; the owner's answers of 26 Nov 2026 given up front). Scope check by the
project-lead: S–M, ~1.5 h, no further split.

## Understanding
V2 screens need the handoff's tokens (colours, type, radii, shadows, spacing, sizes, motion) as Tailwind utilities,
but every V1 screen reads the same two CSS files and must not move a pixel until F36 deletes V1. F20b freed the three
names whose values change (`text-2`, `text-3`, `e-sheet`); this task copies the handoff's `:root` into `tokens.css`
as written (with three named deviations), gives every token a utility, keeps V1's names as aliases or literals, and
proves it three ways: a test against the handoff file, a contrast test, and a byte-for-byte before/after of V1's CSS
and screenshots. A guard keeps V1 and V2 names out of each other's files until F36.

## Doc conflicts and decisions
- **Split** (the owner): F21 → F21a → F21b → F21c; specs written in this branch (`docs/tasks/F21{a,b,c}/spec.md`), the
  parent's owns, Links, AC4 and Notes fixed per answers 2–4. Board rows: the PM's (lane mode).
- **Three more name collisions than F20b freed** (found at scope; the lead agrees): `rounded-card` (V1 20, V2 16, 30
  V1 files), `rounded-btn` (V1 16, V2 18, 11 files), `text-body` (V1 15/24, V2 15/20, 40 files). plan §3 forbids
  editing `features/wait` and `features/live`, so V1's uses can't be moved F20b's way. **Decision:** V1 keeps the three
  names (literals in `@theme`), V2 gets `rounded-v2-card`, `rounded-v2-btn`, `text-v2-body` (and, from the review,
  `text-v2-title`); `tokens.css` keeps the
  handoff's `--r-card`, `--r-btn`, `--t-body`/`--lh-body` unchanged. F36 decides to rename them back or keep them
  (owner ask 4, can wait).
- **Spacing:** the handoff's `--s-1…10` aren't even steps (s-4 is 10 px). Named keys only (`--spacing-s-4` → `p-s-4`),
  never `--spacing-<n>`, so `p-4` stays 16 px on V1.
- **Amharic line heights:** design-spec §2.2 says "Amharic text … line-height ≥ 1.5"; CLAUDE.md rule 8 says body text;
  the backend discussion says "our Amharic line-height override stays" (V1's: body styles only). The first build read
  it as V1 did (body styles only). **Changed at review** (spec-verifier S1, design-match D1, a11y-i18n A5): design-spec
  §2 wins over everything else, so every Amharic text style but the clock digits gets ≥ 1.5: H1 26/39, H2 22/33,
  H3 20/30, Title 18/27, Body L 16/24, Body 15/23, Body S 14/21, Caption 13/20, Micro 13/20. V1 holds `text-title` at
  18/24 in Amharic, so V2's Title is a fourth renamed utility, `text-v2-title`. V1's own headings stay as they were.
- **Where the Amharic override lives:** the spec says `:lang(am)`; we keep the existing `[lang|="am"]` / `[lang|="en"]`
  pattern. It must sit unlayered after `:root` in `tokens.css`: `tokens.css` is imported outside any layer, so a
  `@layer base` override (V1's today) loses to the handoff's `--lh-micro` on `<html lang="am">`. V1's own base block
  (`--lh-small`, `--fs-micro`, `--lh-micro`) goes: V1 Small becomes an alias of Caption and Micro is shared (same values
  in both languages).
- **`--font`:** the handoff's stack loads Inter and Noto from Google. Deviation: `var(--font-inter), "Noto Sans
  Ethiopic", ui-sans-serif, system-ui, sans-serif` (V1's exact stack, ADR-F07), and `--font-sans: var(--font)`.
- **Weights:** no `--font-weight-*` keys; Tailwind's `font-normal/semibold/bold/extrabold` are the handoff's 400, 600,
  700, 800. Type utilities that the handoff fixes at 700/800 carry the weight.
- **Motion names:** `duration-fast`, `duration-base` (Tailwind's `--transition-duration-*`), `ease-standard`
  (`--m-ease`). Rings: `inset-shadow-ring-1`, `-ring-focus`, `-ring-error` (inset shadows stack with an elevation).
- **The pin test** reads `docs/design/design-spec-v1.md`, which this task deletes: V1's values move into the test as
  literals (F20b's "exactly three" check stays), and it now pins every V1 name, not three.
- **Contrast pairs that fail** (handoff values, nothing recoloured, ADR-F06): white on `avatar-2` 4.18 and `avatar-4`
  4.23 (owner ask 2: they pass only as large text); `muted` under 3:1 as an icon on `stage`, `line-soft`,
  `disabled-bg` (owner ask 3); near misses listed as never used together (link on indigo-tint 4.42 / yellow-strong
  4.21, green-text on yellow-strong 4.34, yellow-text on six surfaces 4.01–4.48, text-3 on mint 4.06).
- **Docs outside the code:** README and `.claude/skills/frontend-patterns/SKILL.md:231` (the hook asks first; the
  owner asked to fold the row in).
- **Assumptions:** nothing reads `--fs-micro`/`--lh-small` but `styles.css` (grep: none). The live-demo panel's inline
  `var(--c-surface)`/`var(--c-tag)` keep working (the aliases).

## Design
No API, query, MSW, live or money path. Files: `tokens.css` (handoff `:root` + reduced motion + V1 names + `[lang]`
blocks) → `styles.css` (`@theme` V1 literals, `@theme inline` every token by its own name) → utilities generated only
when a class uses them, so V1's CSS gains only `:root` variables. Tests: `tokens.test.ts` (handoff parity, theme
mapping, V1 pins, the guard), `contrast.test.ts` (WCAG ratios from `tokens.css`'s values). No i18n keys.

## Screens and states
| Frame | Route | State | How a test reaches it | Screenshot |
|---|---|---|---|---|
| (V1) Home | `/` | every state `pnpm screens` has | static mock build | `e2e/screenshots/*home*-{am,en}.png`, before/after |
| (V1) Live room | `/drop/live` | every state `pnpm screens` has | static mock build, fake live | `*live-room*-{am,en}.png`, before/after |
| (V1) every other screen | all | all | the full `pnpm screens` run | byte-compared before/after |

## Files
- `packages/ui/tokens.css`: the handoff's tokens, the deviations, V1 names, the `[lang]` blocks.
- `packages/ui/styles.css`: the V2 theme, V1 literals and aliases; V1's `@layer base` block removed.
- `packages/ui/src/tokens.test.ts`: points at the handoff, pins V1, the guard.
- `packages/ui/src/contrast.test.ts` (new): WCAG AA pairs.
- `packages/ui/src/v1-files.txt` (new): the frozen V1 file list for the guard (F36 deletes it).
- `packages/ui/README.md`: token table and contrast line (V1 `v1-*`, V2 names, the three `v2-` names).
- `.claude/skills/frontend-patterns/SKILL.md`: the token line.
- `docs/design/design-spec-v1.md`: deleted.
- `docs/tasks/F21/spec.md`, `docs/tasks/F21a/{spec,plan,report}.md`, `docs/tasks/F21b/spec.md`, `docs/tasks/F21c/spec.md`.

## Acceptance criteria → tests
| AC | Test | How it proves it |
|---|---|---|
| 1 | `tokens.test.ts` › "every handoff token is in tokens.css with its value, but the named deviations" | parses both files; a changed handoff value fails it (run shown in report) |
| 1 | `tokens.test.ts` › "nothing else is declared but V1's names" · "not copied: the Google Fonts import, Noto as a web font, the helpers" · "reduced motion is the handoff's" | no stray token, no Google import, no helpers |
| 1 | `tokens.test.ts` › "the theme" › "every handoff token has its utility under its own name, but the three V1 keeps" · "the three renamed utilities exist…" · "has no colour but the tokens…" · "has no type size, radius or numeric spacing but the design's" · "the type weights and the clock's tracking…" | every token has its utility; V1's numeric spacing untouched |
| 1 | `tokens.test.ts` › "Amharic text styles (kept over the handoff)" (3 tests) | every style but the clocks ≥ 13 px at ≥ 1.5 in am, English restates the handoff, the block wins on `<html lang>` |
| 1 | `tokens.test.ts` › "every utility that reads a token is in `@theme inline`…" · "the handoff's weights are Tailwind's own…" | review fixes Q2, Q5 |
| 1 | `tokens.test.ts` › "V1 names keep V1's values (until F36)" (2) and "V1 aliases (F20b, until F36)" (3) | literals; aliases resolved through `var()` |
| 1 | `contrast.test.ts` › "every text token on every surface passes 4.5:1, or is listed as never used together" (+ main pairs, muted, avatars) | ratio ≥ 4.5 per pair, exceptions named and proven to fail |
| 1 | `git ls-files docs/design/design-spec-v1.md` empty; `rg design-spec-v1 packages apps` empty | file gone, nothing reads it |
| 2 | `tokens.test.ts` › "V1 and V2 names stay in their own files (until F36)" (5 tests) | planted V1 file with `text-text-2`, `var(--c-text-2, …)` or `text-(--c-stage)` / new file with `rounded-card` or `text-title` fail (shown); the walk reads every listed file |
| 3 | `tokens.test.ts` › "every token a source file reads with var() is declared" | the live-demo panel's `var(--lh-small)` (found by the screens) fails without the V1 alias |
| 3 | built CSS diff before/after (`apps/miniapp/out/**/*.css`) | only added variables and the intended re-pointing |
| 3 | `pnpm screens` before/after, `cmp` of every PNG | Home and live room pairs among them |
| 4 | `pnpm verify` | the gate |

## Risks
- **V1 pixel drift** (a name V1 already uses getting a value): covered by the CSS diff and the full PNG byte compare,
  and the V1 pin test.
- **Amharic line heights** (rule 8): the override placement is tested by value; the screenshots in am prove V1's
  Amharic is unchanged.
- **Bundle:** `tokens.css`'s `:root` ships on every route (about +1 kB gz CSS); `pnpm size` before and after in
  report.md.
- Money, live/clock, privacy, security: not touched.

## Out of scope
i18n namespaces (F21b), routes/links/slots (F21c), the kit and its helpers (F24), any V1 edit, any handoff value.

## Sub-tasks
None beyond the owner's split.
