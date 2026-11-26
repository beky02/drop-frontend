# F20c — report (in progress: Phase 2, stopped at the usage limit, 26 Nov 2026)

## Where it stands
- Plan committed (00b7f18), with the split into F20c → F20e → F20f (specs written; F23, F21c, F20 parent pointed at them).
- Code (WIP commit after the plan): `e2e/check-screen.ts`, `e2e/fixtures.ts`, `e2e/v1-exempt.ts`, `e2e/check-screen.spec.ts`.
- Sweep (plan D3, throwaway, deleted): `checkScreen()` over the 351 states today's `screens.spec.ts` reaches → 349 pass;
  the 2 left are `claim-we-call` en/am (the user's own number: F20e passes `ownPhone`); `result-celebration` am times out
  under reduced motion (F20e).
- Self-test: 29/35 pass. **Six to fix next (most likely the fixture pages, not `checkScreen()`):**
  1. `width: an element wider than 360 fails` and 2. `width: a horizontal scroll fails`: check what lines come back
     (wide also triggers scroll, or `html{overflow-x:hidden}` changes scrollWidth); make each fixture break one rule.
  3. `missing message`: the `\`` inside the inline script string of the fixture HTML; check the console text.
  4. `console: mock API answer / fake-live refusal`: check which console line leaks (CORS error, or the socket line's form).
  5. `a clean Amharic page passes`: see its lines (probably the button's Amharic at the base 16/24 → fine, or `h1` text).
  6. `motion: transform transition fails, colour fade passes`: both fixtures declare `const t` in the same document
     (setContent twice): wrap the script in a block or use another name.
- Not done: tests proven (break each rule once), `pnpm check`, lean gate, review panel (spec-verifier, quality-reviewer,
  a11y-i18n), final `pnpm verify` under the lock, this report's tables.
- For the PM (outside F20c's owns, left for you): README rows for F20e/F20f and F23's depends cell; `docs/v2/plan.md` §5
  "(F20c)" → F20f; `docs/tasks/F21/spec.md:22,90,102–105` → F20e; one-word "F20c" → "F20f" in F24:23, F26:83/116,
  F27:93, F28:73, F30:107, F38:54; F24's `depends_on` should include F20f (it edits `e2e/home.spec.ts`); BACKLOG
  F21a row (V1 headings) is settled by `e2e/v1-exempt.ts`.
