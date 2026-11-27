# F24b — plan

**Auto-approved** (chain mode, lane A, started by /pm in F21d's worktree, 27 Nov 2026). The owner's F24 answers
(26 Nov 2026) count as gate answers; the speed-up rules apply (one task; panel spec-verifier, quality-reviewer,
design-match).

## Understanding
F24b turns on the V2 chrome on the four tab routes. F21c's `<AppShell>` slot renders the kit's AppHeader and the
floating 4-tab BottomNav on `/`, `/drops`, `/winners` and `/me`, and nothing on any other route (those screens place
their own BackBar). The bell shows `Me.unreadNotifications` when the API sends it, and the WalletChip the wallet's
balance, both only with a session. Toasts and device preferences become small zustand stores (ADR-F11), with a
never-throwing, versioned storage wrapper. V1 Home and Settings stop drawing their own BottomNav; `e2e/shell.spec.ts`
checks the chrome in a real browser, and `checkScreen()` adds the owner's best-practice axe rules for V2 routes and
the shell.

## Doc conflicts and decisions
- **D1 (the owner, F24 answer 1):** 4 tabs; the active tab an indigo tile with the mint indicator; the WalletChip's mint
  `+` only while top-ups are on (F24a S4; `topup` stays off until F25's `/config`, rule 12).
- **D2 (answer 5):** `checkScreen()` runs a second axe pass with `aria-dialog-name`, `empty-heading`, `heading-order`,
  `landmark-unique`: over the whole page on a V2 route (a `routes.ts` row built by F21–F39), over the shell's own
  elements (`[data-shell]`) everywhere else. Additive: the WCAG pass, the V1 exempt list and F23's calls don't change.
- **D3 (answer 6):** `e2e/shell.spec.ts` holds the BottomNav real-browser checks (fixed slots, `aria-current`).
- **D4 (spec, F24 Scope):** Home shows the DROP wordmark; Drops, Winners and Me are titled (`common.navDrops`,
  `navWinners`, `navMe`). The AppHeader's title is the page's h1, so on those three routes, still placeholders,
  `RoutePlaceholder` leaves its own h1 out when the shell titles the page (`useShellTitle()`; same words, so e2e's
  `titleFor` still finds exactly one h1). `RoutePlaceholder.tsx` was outside F24b's owns; added to them for this.
- **D5 (V1 Home under the shell):** `/` keeps V1 Home's h1 "Drops" as its page heading, but its own balance chip goes
  (the AppHeader's WalletChip replaces it: one chip per screen), and so do its BottomNav and V1 nav padding (the shell
  pads tab pages). Owns says "BottomNav only": the chip is the same change (two chips otherwise).
- **D6 (V1 Settings):** `/settings` is not a tab route: its BottomNav goes, with nothing in its place (V2 Me, F30, links
  to it later). V1 Settings and Wallet are reachable by URL meanwhile; nothing on main reaches testers before F36.
  `e2e/settings.ts`'s alert-above-the-nav check becomes "the alert is in view" (there is no nav to clear).
- **D7 (persistence, ADR-F11 rule 3):** device prefs persist in `localStorage["drop.devicePrefs.v1"]` through
  `src/state/storage.ts`. The lint forbids `localStorage` in the apps but the locale cache; `packages/config/eslint.mjs`
  gains the same narrow exception for `apps/miniapp/src/state/storage.ts` (added to F24b's owns), pinned in
  `eslint.test.ts`; the wrapper is tested through the stores' tests (no test file of its own). No
  personal data: `{ sound, hideBalance }` only.
- **D8 (toasts under a sheet, F24a Q11):** one `ToastHost` in the shell, on every route; a kit Sheet is a modal dialog
  (top layer), so a toast raised while one is open would sit under it: recorded as a rule for screens (no toast while a
  kit Sheet is open), a follow-up if one ever needs it.
- **D9:** the Home logo's mark (F24a D4) stays text for now: a follow-up for F26 with V2 Home.
- Assumptions: `Me.unreadNotifications` is `x-implemented: false` (B22): the bell's count shows only when `/me` has it;
  the mocks don't invent it.

## Design
No new contract operation: `GET /me` (`meQuery`) and `GET /wallet` (`walletQuery`) from `@drop/api`, the same query keys
Home uses (shared cache), enabled only when `useSettledSession().signedIn`.
- **`src/shell/app-shell.tsx`:** the tab from `usePathname()` (trailing slash removed): `/` home, `/drops` drops,
  `/winners` winners, `/me` me, else none. On a tab route: `<div data-shell="header">` AppHeader (title for Drops,
  Winners, Me; wordmark for Home; bell → `/me/notifications/` with `unread`, chip with `balanceSantim` and
  `hideBalance`, only when signed in), the page in a `BOTTOM_NAV_SPACE` box, `<div data-shell="nav">` BottomNav. On
  every route: the ToastHost from the toasts store. `ShellTitleContext` says whether the shell titles the page.
- **`src/shell/shell-link.tsx`:** `next/link` as the kit's `KitLink`.
- **`src/shell/use-shell-data.ts`:** `useShellAccount()` → `{ signedIn, balanceSantim?, unread? }` over the two queries.
- **`src/state/storage.ts`:** `readJson(key, parse, fallback)` / `writeJson(key, value)` — never throw, versioned keys,
  shape-checked on read, defaults on any failure.
- **`src/state/toasts.ts`:** zustand v5 store: `push({ title, body?, tone? })` → id (auto-hide after 4 s), `dismiss(id)`.
- **`src/state/device-prefs.ts`:** zustand store `{ sound, hideBalance }`, `setSound`, `setHideBalance`, persisted via
  the wrapper (`drop.devicePrefs.v1`); header comment says it persists.
- **V1:** `home-screen.tsx` loses BalanceChip, BottomNav and `BOTTOM_NAV_SPACE`; `settings-screen.tsx` loses BottomNav
  and `BOTTOM_NAV_SPACE`.
- **e2e:** `check-screen.ts` (D2) and its self-test; `shell.spec.ts`; `settings.ts` (D6).
- i18n keys: none (the kit's `common` keys cover the chrome).

## Screens and states
| Frame | Route | State | How | Screenshot |
|---|---|---|---|---|
| V2Home | `/` | signed in: wordmark, bell, chip, Home tab active | `shell.spec.ts` | `shell-home-<en\|am>` |
| V2Drops | `/drops` | title "Drops", Drops tab active | `shell.spec.ts` | `shell-drops-<en\|am>` |
| V2Winners | `/winners` | title "Winners", Winners tab active | `shell.spec.ts` | `shell-winners-<en\|am>` |
| V2Me | `/me` | title "Me", Me tab active | `shell.spec.ts` | `shell-me-<en\|am>` |
| — | `/drop?id=` | no AppHeader, no BottomNav | `shell.spec.ts` | none |
| — | V1 Home and Settings states | without their BottomNav | F20e's area specs, `routes.spec.ts` | their names |

## Files
- `apps/miniapp/src/shell/app-shell.tsx`, `shell-link.tsx`, `use-shell-data.ts` (+ `app-shell.test.tsx`).
- `apps/miniapp/src/state/storage.ts`, `toasts.ts`, `device-prefs.ts`; `toasts.test.ts`, `device-prefs.test.ts` (the
  wrapper is tested through them).
- `apps/miniapp/package.json`, `pnpm-lock.yaml`: zustand v5.
- `apps/miniapp/src/features/home/home-screen.tsx` (D5), `settings/settings-screen.tsx` (D6) and their tests if they
  assert the nav or chip.
- `apps/miniapp/src/components/RoutePlaceholder.tsx` (D4, added to owns): no second h1 under a shell title.
- `packages/config/eslint.mjs` + `eslint.test.ts` (D7, added to owns): the storage wrapper's `localStorage` exception
  and, after review SEC2, no `zustand/middleware` in the mini-app; both pinned.
- `packages/ui/src/kit/bottom-nav/BottomNav.tsx` (+ test), `packages/ui/src/kit/icons.tsx` (added to owns at the PM's
  request, 27 Nov 2026): the mint dot in the column above the icon (design-match D2) and the boards' drop glyph for
  Drops (D3).
- **Outside owns, from the gate and the review:**
  - `apps/miniapp/app/providers.test.tsx`: F02d's hand-over test runs on a non-tab route (`/drop/`), so the shell
    mounts no wallet reader that would fetch the wallet again for the new identity; its key-level assertion is
    unchanged. The shell's own hand-over is in `app-shell.test.tsx`.
  - `apps/miniapp/src/features/home/use-home.ts`: `useWallet` loses its only caller with D5; removed (review Q8).
  - `packages/i18n/src/provider.tsx`: a comment that said the locale was the apps' only `localStorage` key.
  - `e2e/live-demo.spec.ts` (found by the final verify): F06h's demo journey read the balance from V1 Home's own
    chip (a button "Balance…", gone with D5); it now reads the AppHeader's WalletChip.
- `e2e/shell.spec.ts` (new), `e2e/check-screen.ts` + `check-screen.spec.ts` (D2), `e2e/settings.ts` (D6),
  `e2e/home.spec.ts` / `home.ts` if a screenshot or check needs it.
- `docs/tasks/F24b/**`.

## Acceptance criteria → tests (F24's 7, 8, 10's shell part)
| AC | Test | How |
|---|---|---|
| 7 | `toasts.test.ts`: push, 4 s auto-hide (fake timers), dismiss; `device-prefs.test.ts`: defaults, a saved value restored, a throwing storage, a v0/malformed value → defaults, never a throw; each reset with `getInitialState()` | stores |
| 8 | `e2e/shell.spec.ts`: each tab route shows one AppHeader and one BottomNav, `aria-current` on its own tab, the 4 slots fixed and fully on screen; `/drop?id=` shows neither; `checkScreen()` with screenshots for `/`, `/drops`, `/winners`, `/me` in en and am | real browser |
| 8 | `app-shell.test.tsx`: chrome only on tab routes; bell and chip only signed in; unread when `/me` has it; hidden balance from the prefs | unit |
| D2 | `check-screen.spec.ts`: an empty heading fails on a V2 route and inside the shell, passes on a V1 route outside it | self-test |
| 10 | `pnpm size` before/after: zustand's share, no route over 290 KB | size |

## Risks
- Privacy: the storage holds only `{ sound, hideBalance }` (test); the bell and chip read the user's own data only.
- a11y: one banner and one main per page; the shell's axe pass; the nav's 48 px tiles; focus outline from the kit.
- Bundle: the shell and zustand join every route (≈ +1–3 kB); measured.
- Lane B (F23a): no shared file (it owns live/wait features, packages/live, the api client, their specs).

## Out of scope
`/config` and `topup` (F25), V2 Home/Drops/Winners/Me content (F26, F30, F31), the Home logo mark (F26), Me's toggles
that write the prefs (F30).

## Sub-tasks
None.
