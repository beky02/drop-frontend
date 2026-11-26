---
id: F21a
title: "V2 tokens: the handoff's tokens and theme, V1 kept by aliases, contrast"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20b]
lane: A
backend: [] # nothing: CSS tokens and their tests
owns: [docs/design/design-spec-v1.md, packages/ui/tokens.css, packages/ui/styles.css, packages/ui/src/tokens.test.ts,
  packages/ui/src/contrast.test.ts, packages/ui/src/v1-files.txt, packages/ui/README.md, ".claude/skills/frontend-patterns/SKILL.md (the token line)",
  docs/tasks/F21/spec.md, "docs/tasks/F21a/**", "docs/tasks/F21b/spec.md", "docs/tasks/F21c/spec.md"]
frames: [] # no screen changes: V1 keeps every pixel, V2 screens are later tasks'
touches_money: false
touches_live: false
touches_ui: true # every V1 screen reads these tokens: design-match (nothing V1 moves) + a11y-i18n (contrast, Amharic)
touches_api: false
touches_security: false
---
# F21a — V2 tokens

**Design frames:** none (tokens only)  
**Depends on:** F20b (the `v1-*` aliases that freed `text-2`, `text-3` and `e-sheet`)  
**Read first:** CLAUDE.md rules 8 and 10, docs/design/design-spec.md §2.2–2.3 and §3, docs/handoff/05-design-system.md
§1–§3 and §6, `docs/handoff/tokens/tokens.css`, ADR-F06, ADR-F07, docs/v2/plan.md §3–§4, `packages/ui/tokens.css`,
`packages/ui/styles.css`, `packages/ui/src/tokens.test.ts`, docs/tasks/F20b/report.md. Split from F21 (the owner,
26 Nov 2026): F21a → F21b → F21c, one after another in lane A.

## Goal
Every V2 token from the handoff exists in `packages/ui` with a Tailwind utility, so F24's kit and every V2 screen can
use them, while no V1 screen changes by a pixel. A test keeps `tokens.css` equal to the handoff's file, another proves
the text colours are readable on the surfaces they sit on, and a guard keeps V1 code off the names V2 revalued.

## Scope
- **Tokens:** `docs/handoff/tokens/tokens.css`'s `:root` and its reduced-motion block into `packages/ui/tokens.css`.
  Not copied: the Google Fonts import (no Noto Sans Ethiopic web font, ADR-F07) and the `.tabular`, `.clock-live`,
  `.btn-*` helpers (F24's kit). Kept over the handoff, each named in the test: `--tap-min` 48 px (O40); `--font`
  starts with the self-hosted Inter (`--font-inter`); Amharic text at least 13 px at line-height ≥ 1.5, headings
  included, the clock digits excepted (design-spec §2.2, CLAUDE.md rule 8; a `[lang|="am"]` block, English restated in
  a `[lang|="en"]` block).
- **Theme:** every colour, radius, shadow, type, spacing, size and motion token gets a utility in `styles.css`'s
  `@theme`, under the token's own name (`--c-stage` → `bg-stage`, `--r-pill` → `rounded-pill`, `--e-card` →
  `shadow-card`, `--t-h1` → `text-h1`, `--s-3` → `p-s-3`, `--tap-min` → `min-h-tap-min`, `--m-fast` →
  `duration-fast`). Spacing gets named keys only (`p-s-4` is 10 px), so Tailwind's numeric scale stays (`p-4` is
  16 px on every V1 screen). Four names V1 already uses with another value stay V1's until F36: V2's are `rounded-v2-card`
  (16, V1 `rounded-card` is 20), `rounded-v2-btn` (18, V1 16), `text-v2-body` (15/20, V1 15/24) and `text-v2-title`
  (18/27 in Amharic, V1 18/24; added at review). F21 may not edit
  `features/wait` or `features/live` (plan §3), so V1's uses can't be moved F20b's way; F36 renames these back.
- **V1 names:** F20b's three (`v1-secondary`, `v1-body`, `v1-sheet`) keep their own values. Other V1 colours with a
  same-valued V2 counterpart become aliases of it (`surface` → `stage`, `tag` → `yellow-strong`, `leading` →
  `green-text`, `leading-bg` → `green-tint`, `outbid` → `amber-text`, `outbid-bg` → `amber-tint`, `offline` → `muted`,
  `danger-bg` → `red-tint`, `practice-bg` → `indigo-tint`); `phase-1…4`, `final-bg`, `mint-busy`, `toast`, `scrim`,
  `e-toast` and V1's type and radii keep their values. V1 Small becomes an alias of Caption (same values), Micro is
  shared (same values). All marked "V1, until F36".
- **`tokens.test.ts`** compares `tokens.css` with the handoff's file (design-spec v2 has no token table), with the
  deviations listed by name, checks the theme maps every token, and pins every V1 name to V1's value (F20b's pin test
  stays, its values written in the test once `docs/design/design-spec-v1.md` is deleted).
- **`contrast.test.ts`:** every text token on every surface token passes WCAG AA (4.5:1); a pair that fails is listed
  by name as never used together. Contrast alone can't catch the swap (#55557a and #3d3d5c both pass AA on every V2
  surface); the pin test does.
- **The guard** (F20b Q2, BACKLOG "From F20b"), both ways, from a frozen list of V1 files (`packages/ui/src/v1-files.txt`,
  every source file under `apps/*/{app,src}` and `packages/ui/src` at F21a; F36 deletes it): a V1 file never uses a
  name V2 revalued (`text-2`, `text-3`, `shadow-sheet`, their `var()`s) or a V2-only name (`v2-*` among them); any
  other file never uses a V1-only name (`rounded-card`, `rounded-btn`, `text-body`, `v1-*`, `surface`…). A V2 task
  that rewrites a V1 file in place deletes its line.
- **Docs** (BACKLOG "From F20b"): `packages/ui/README.md`'s token table and contrast line, and
  `.claude/skills/frontend-patterns/SKILL.md`'s token line: V1 code uses the `v1-*` names until F36; V2 uses the
  handoff's names.
- `docs/design/design-spec-v1.md` deleted.

Out (do not build here):
- i18n namespaces (F21b); routes, links, slots (F21c); the kit (F24).
- Changing any V1 colour, size, radius or shadow, or editing any V1 screen.
- Changing a handoff value. A pair that fails AA is reported to the owner, not recoloured.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `tokens.test.ts` passes, and fails when a handoff value changes (shown in report.md); `contrast.test.ts` passes;
   F20b's pin test passes; `docs/design/design-spec-v1.md` is gone and nothing reads it.
2. The guard fails on a V1 file that uses `text-text-2` or `shadow-sheet` and on a new file that uses `rounded-card`
   (both shown), and passes on every file.
3. No V1 pixel moves: the built mini-app CSS before and after differs only by added rules and the intended variables
   (diff in report.md); the stable `pnpm screens` PNGs are byte-identical before and after, the Home and live-room
   pairs (en, am) among them.
4. `pnpm verify` passes.

## Notes
- Split from F21 at its scope (26 Nov 2026). F21b (i18n per namespace) and F21c (routes, links, slots) follow in lane A.
- The handoff's avatar palette has two pairs under AA (white on `avatar-2` and `avatar-4`, about 4.2:1, at 12–14 px
  initials): listed in `contrast.test.ts` and raised to the owner (F24 builds the Avatar). `muted` falls under 3:1
  even as an icon colour on `stage`, `line-soft` and `disabled-bg`: listed and raised too.
- Scope check by the project-lead (26 Nov 2026): S–M, ~1.5 h, no split; panel spec-verifier, quality-reviewer,
  design-match, a11y-i18n (perf-budget only if `pnpm size` before and after isn't in report.md).
