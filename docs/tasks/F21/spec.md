---
id: F21
title: "V2 base: tokens, i18n per namespace, every V2 route, links"
status: in_progress # todo → in_progress → planned → verifying → done | blocked | superseded (parent: open while a split is)
depends_on: [F20b]
lane: A
backend: [] # nothing: tokens, copy files, routes and links
owns: [] # the splits own every file: F21a (tokens), F21b (i18n per namespace folders), F21d (each page loads its own copy), F21c (routes, links, slots)
frames: [] # placeholders only; each screen's boards are its own task's
touches_money: false
touches_live: false
touches_ui: true # tokens and every route: design-match (nothing V1 changes colour) + a11y-i18n (namespaces, parity)
touches_api: false
touches_security: false
---
# F21 — V2 base

**Design frames:** none (placeholders)  
**Split** (the owner, 26 Nov 2026), run one after another in lane A, each its own branch and report:
[F21a](../F21a/spec.md) tokens (ACs 1, 5's before/after PNGs, 7) → [F21b](../F21b/spec.md) i18n per namespace
folders (ACs 2, 7) → [F21d](../F21d/spec.md) each page loads its own copy (ACs 6, 7; split from F21b, the owner,
26 Nov 2026) → [F21c](../F21c/spec.md) routes, links, slots (ACs 3, 4, 5's `checkScreen()` part, 7).  
**Depends on:** F20b (the `v1-*` aliases); its e2e runs on F20c's `checkScreen()` and F20e's area specs
(lane B, see Notes)  
**Read first:** CLAUDE.md rules 1, 8, 10, docs/design/design-spec.md §2.2–2.4 and §3, docs/v2/routes.md, docs/v2/plan.md
§3–§4, docs/handoff/05-design-system.md, `docs/handoff/tokens/tokens.css`, `docs/handoff/i18n/{en,am}.json` (keys
only), ADR-F06/F07/F08, `packages/ui/tokens.css`, `packages/ui/styles.css`, `packages/ui/src/tokens.test.ts`,
`packages/i18n/src/{provider.tsx,app-config.ts,index.ts}`, `scripts/check-i18n.mjs`, `apps/miniapp/src/routes.ts`,
`apps/miniapp/app/providers.tsx`, `apps/miniapp/src/lib/drop-id.ts`.

## Goal
The two lanes can build V2 screens side by side: the V2 tokens exist without changing any V1 screen, each screen's copy
lives in its own folder, every V2 route has its page file and route row, and every drop link is built in one place.
No user-visible change beyond the new placeholder pages.

## Scope
- **Tokens:** `docs/handoff/tokens/tokens.css`'s `:root` into `packages/ui/tokens.css` and every colour, radius,
  shadow, spacing, size and motion token into the `@theme` in `packages/ui/styles.css`. Not copied: the Google Fonts
  import and Noto Sans Ethiopic (ADR-F07: self-hosted Inter, the phone's Ethiopic font), the `.btn-*` helpers (F24).
  Kept over the handoff: `--tap-min` 48 px, Amharic at least 13 px with line-height 1.5 (`:lang(am)` override).
- **V1 names:** F20b already moved every V1 use of the three names V2 reuses (`text-2`, `text-3`, `e-sheet`) to
  `v1-secondary`, `v1-body` and `v1-sheet`, so those names now take the handoff's values with no V1 change. Other V1
  names with a V2 counterpart become aliases of it (`surface` → `stage`, `leading` → `green-text`, `outbid` →
  `amber-text`, `danger-bg` → `red-tint`, `practice-bg` → `indigo-tint`, `tag` → `yellow-strong`…); V1 names with
  none (`phase-1…4`, `final-bg`, `mint-busy`, `toast`, `scrim`) keep their values. All marked "V1, until F36".
- **`tokens.test.ts`** compares `tokens.css` with the handoff's file (design-spec v2 has no token table), with the
  deviations above listed by name; F20b's pin test on the `v1-*` aliases stays. **`contrast.test.ts`**: every text
  token on every surface token passes WCAG AA (4.5:1); a pair that fails is listed by name as never used together.
  Contrast alone can't catch the swap (#55557a and #3d3d5c both pass AA on every V2 surface); the pin test does.
- **i18n per namespace:** `packages/i18n/src/messages/<ns>/{en,am}.json` plus `index.ts` (`export const messages =
  { en, am }`), imported as `@drop/i18n/messages/<ns>` (a package `exports` pattern, no barrel). Today's top-level keys
  move as they are (same keys, same copy, no call-site change). A folder is created now, empty (`{}`), for every
  namespace in `docs/handoff/i18n/en.json` (minus `_meta`), so screen tasks only fill their own; where a handoff name
  equals a V1 one (`common`, `home`, `join`, `result`, `wallet`, `fairness`, `limits`) the V1 copy sits there until
  that screen's task replaces it. `app-config.ts` types `Messages` from every folder's `en.json` (type-only), so no
  later task edits it.
- **Loading:** the root `I18nProvider` loads only what the shell and `packages/ui` read on every route (`common`,
  `states`); each page wraps its screen in `<WithMessages add={{ …namespaces }}>`, which merges them into the nearest
  provider for the current locale. The admin root loads `common` and `admin`. English stays the default (ADR-F08).
- **`check-i18n.mjs`** globs `messages/*/`: each folder has both files, en/am parity, ICU arguments, Ethiopic in
  Amharic, the `TODO(am)` list, as today, per namespace. Its tests cover a missing file and a cross-folder mismatch.
- **Routes:** every route in docs/v2/routes.md that has a task gets `apps/miniapp/app/<path>/page.tsx` (23 new:
  `/login`, `/login/code`, `/signup`, `/story`, `/practice/{quiz,done,live}`, `/drop/{joining,joined,bids}`,
  `/drops`, `/winners`, `/me`, `/me/{drops,wallet,transactions,notifications,limits}`, `/claim/{called,status}`,
  `/how-it-works`, `/fairness`, `/help`) as a placeholder whose h1 is that screen's title from the handoff i18n (en
  and am, under `placeholder.<key>`), and one object literal in `routes.ts` with its boards and task (rows for the
  existing V1 paths stay until their V2 task). `needsId` becomes `needsDrop`.
- **Links, `?id=` only for now** (the owner, 26 Nov 2026): contract 0.12.1 has no drop `code`, so
  `apps/miniapp/src/lib/links.ts`'s `dropHref(path, drop, query?)` writes `?id=` and `readDropRef(searchParams)`
  returns `{ id }` (through `isDropId`) or null; `?code=` (Appendix A3's codes) comes with F23 or F25 once 0.13.0 is
  synced. Every V2 screen links with `dropHref`; V1 links stay as they are (V1 screens are deleted, not migrated).
  Every drop page, V1 included, gets its drop through `useDropId()` (`src/lib/use-drop-id.ts`, F25 owns it next),
  **except the V1 waiting room and live room** (`features/wait/wait-screen.tsx`, `features/live/live-room-screen.tsx`):
  F23 edits those screens in the other lane and moves them onto `useDropId()`; until then they keep `get("id")` and
  F21 doesn't touch them. A `?code=` reads as "not available" until F25 resolves codes in that one hook, so a V2 link
  into a V1 page that isn't rebuilt yet works without touching V1 again.
- **Slots:** `providers.tsx` renders `<ConfigGate>` (`src/config/config-gate.tsx`, F25 owns it) around `<AppShell>`
  (`src/shell/app-shell.tsx`, F24 owns it) around the session gate's children; both pass children through for now.

Out (do not build here):
- V2 components or the shell (F24), `/config` (F25), any screen's V2 copy (its own task), removing V1 routes.
- Changing any V1 copy or V1 rendering.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `tokens.test.ts` (a changed handoff value fails it, shown) and `contrast.test.ts` pass; F20b's pin test passes;
   `docs/design/design-spec-v1.md` is gone.
2. `node scripts/check-i18n.mjs` passes; its tests fail on a missing `am.json`, a key only in one language, and an
   ICU mismatch; `git diff --word-diff` of the moved messages shows no copy change.
3. Every route in docs/v2/routes.md with a task is in `routes.ts` and has a page; `routes.test.ts` keeps the two in
   step; `e2e/routes.spec.ts` (F20e's loop over every row, not edited here) opens each placeholder with
   `checkScreen()` in en and am.
4. `links.test.ts`: `?id=` written and read, garbage refused (`?code=` with F23/F25). `use-drop-id.test.ts`: `?id=`
   resolves, `?code=` is "not available" for now; `rg 'get\("id"\)'` finds it only in `use-drop-id.ts`,
   `features/wait/wait-screen.tsx` and `features/live/live-room-screen.tsx` (those two until F23 moves them).
5. Every V1 area spec still passes with `checkScreen()` (no V1 screen changed), and the Home and live-room PNGs match
   before and after by eye (pairs in report.md).
6. `pnpm size`: each route's first load before and after, in report.md; none grows, and the common-only root shrinks
   the pages that don't use the big namespaces (`live`, `fairness`, `limits`).
7. `pnpm verify` passes.

## Notes
- F21a and F21b depend on F20b only (lane A). F21c's e2e (AC3, AC5's `checkScreen()` part) runs on F20c's
  `checkScreen()` and F20e's area specs (lane B), so **F21c holds its final `pnpm verify` until F20e is merged**; lane
  B's order is F22b → F22c → F20c → F20e (the owner, 26 Nov 2026). The two share no file: F20c and F20e read
  `e2e/routes.ts` without editing it, and F21c leaves `e2e/routes.spec.ts` to F20e (its loop takes the new rows as they
  are).
- design-spec v2 dropped the `## 2. Tokens` table that `tokens.test.ts` parsed. In planning (25 Nov 2026) the test
  was pointed at `docs/design/design-spec-v1.md`, a kept copy of v1, so `main` stays green. This task points the
  test at the handoff's tokens and deletes `design-spec-v1.md`.
- The handoff's i18n has sample values in strings (`ETB 85`); each screen task turns them into placeholders.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md.
