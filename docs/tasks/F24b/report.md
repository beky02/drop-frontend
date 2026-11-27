# F24b — report

## Review brief
- **Shell** (`apps/miniapp/src/shell/`): `app-shell.tsx` puts the kit's AppHeader on top and the floating BottomNav at the bottom on
  the four tab routes (`tabFor()`: `/`, `/drops`, `/winners`, `/me`, with or without the export's trailing slash). It
  pads the page by `BOTTOM_NAV_SPACE` and renders nothing on other routes. One `ToastHost` on every route.
  `use-shell-data.ts` reads the balance (`walletQuery`) and the unread count (`meQuery`, only when the API sends it,
  B22) only with a session. `shell-link.tsx` is next/link with `prefetch={false}`. The header's title is the page's
  h1 on Drops, Winners and Me (D4).
- **Stores** (`apps/miniapp/src/state/`, ADR-F11): `toasts.ts` (push, 4 s auto-hide, dismiss) and `device-prefs.ts`
  (`{sound, hideBalance}` in `localStorage["drop.devicePrefs.v1"]`), stored through `storage.ts`, a versioned wrapper
  that never throws. The eslint `localStorage` ban gains a narrow exception for `storage.ts` (D7, outside owns).
- **V1 screens:** Home loses its BottomNav, its balance chip and the V1 nav padding (D5); Settings loses its BottomNav
  (D6). `RoutePlaceholder` leaves its h1 out under a shell title (D4, outside owns).
- **Checks:** `e2e/check-screen.ts` adds the owner's 4 best-practice axe rules: the whole page on V2 routes, the
  `[data-shell]` chrome elsewhere (D2). `e2e/shell.spec.ts` checks one AppHeader and one BottomNav per tab, `aria-current`,
  fixed slots fully on screen and no chrome on `/drop`, in en and am.
- **Found at the gate:** F02d's hand-over test (`app/providers.test.tsx`, outside owns) saw the wallet back in the
  cache. That is the shell's chip refetching for the new identity, so the test now checks that the previous
  identity's *answers* are gone.
- **Risk:** the shell is in every route's first load (+the kit's header/nav, zustand). The hand-over refetch above. The
  `localStorage` exception.
- **Kit (at the PM's request, 27 Nov):** `packages/ui/src/kit/bottom-nav/**` and `kit/icons.tsx` added to owns for
  design-match D2/D3: the mint dot above the icon, the boards' drop glyph for Drops.
- **Not done:** the logo's mark (F26), the WalletChip's `+` (topup off until F25), V2 screens (F25+).

## Size (`pnpm size`, gzipped first load, kB; before = the merge base `16da2e4` built the same way, F23 included)
| Routes | Before | After | Δ |
|---|---|---|---|
| 23 routes without a V1 nav (`/fairness`, `/help`, `/me/*`, `/drop/bids`, `/claim/status`, `/practice/*` …) | 248.27–248.64 | 252.40–252.77 | +4.13 |
| `/drops`, `/winners`, `/me` (the header's title, the placeholder's h1 suppressed) | 248.27–248.28 | 253.15–253.16 | +4.88 |
| `/welcome` | 251.68 | 254.65 | +2.97 |
| `/` (V1 Home: its own nav and chip gone) | 260.95 | 259.38 | −1.57 |
| `/settings` (its nav gone) | 259.33 | 257.70 | −1.63 |
| `/settings/*`, `/claim`, `/drop`, `/drop/result`, `/drop/wait` | | | −0.87 to +0.03 |
| **Largest: `/drop/live`** | 280.37 | **280.11** | −0.26 |

The shell (AppHeader, BottomNav, ToastHost, their icons, the two queries' hooks) is in the layout, so every route
carries it. zustand's share is ≈ 0.8 kB (`vanilla.mjs` 417 B + `react.mjs` 349 B gzipped). No route over 290. The
+4.13 kB on 23 routes is over the old 3 kB perf-budget trigger; under the speed-up the size-limit test stands in for
that reviewer (the owner, 26 Nov 2026). Splitting the header and nav out with `next/dynamic` would save the non-tab
routes ~3 kB but make the tab routes' chrome appear after an extra request (layout shift on the header). Not done.

## Automated gate (lean, before review)
| Check | Result | Command |
|---|---|---|
| check | PASS (30/30 tasks; miniapp 1112 tests) after the providers test fix | `pnpm check` |
| eslint | the exception's dead `storage.test.ts` entry removed (no such file) | `packages/config` vitest 58 passed |
| build | PASS | `pnpm build` |
| size | PASS, no route over 290 | `pnpm size` |
| e2e | PASS, 354 passed (45.5 s) | `pnpm build:mock && pnpm playwright test e2e/{shell,routes,home,settings,smoke,messages,check-screen,a11y}.spec.ts --project=static` |

The V2 placeholder routes in `routes.spec.ts` (Drops, Winners, Me and the rest built by F21–F39) pass the whole-page
best-practice pass. F23's 0.13.2 live client and mocks raised nothing new on these specs.

## Acceptance criteria (F24's 7, 8, 10's shell part)
| AC | Status | Evidence |
|---|---|---|
| 7 | PASS | `src/state/toasts.test.ts` (3: push, 4 s auto-hide with fake timers, dismiss) and `src/state/device-prefs.test.ts` (13: defaults, the first render has the defaults and `hydrate()` reads the saved value, a change before `hydrate()` keeps the other saved value, saved value restored, throwing storage on read and write, v0 / malformed / wrong-typed → defaults, never a throw, only the two fields saved), each store fresh or reset with `getInitialState()`; the wrapper `storage.ts` is exercised through them (a throwing storage, malformed JSON) |
| 8 | PASS | `e2e/shell.spec.ts` 14 passed: `shell-{home,drops,winners,me}-{en,am}` (one banner, one nav, its tab `aria-current`, the bell and the wallet chip, the paper page to the bottom, header at y 0, nav fully in view, `checkScreen()`), the four slots identical on every tab and ≥ 48 px, Home's last row above the nav at 360 × 640, `/drop/?id=demo-drop` with neither; `app-shell.test.tsx` 19 passed |
| 8 (D2) | PASS | `e2e/check-screen.spec.ts` › the owner's best-practice axe rules (4 passed) |
| 10 | PASS | see Size: zustand's share, no route over 290 |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| toasts › auto-hides after 4 s | removed the `setTimeout` dismiss → 2 failed |
| device-prefs › malformed / wrong-typed values → defaults | `parsePrefs` accepting any object → 2 failed |
| eslint › storage.ts may use localStorage, device-prefs.ts may not | the exception widened to `apps/miniapp/src/state/**` → 1 failed |
| app-shell › every other route: no AppHeader and no BottomNav | `tabFor` returning `"home"` for any path → 2 failed |
| app-shell › signed out: no bell, no chip | bell always rendered → 1 failed |
| app-shell › a placeholder under a titled tab leaves its own h1 out | `RoutePlaceholder` always rendering its h1 → 1 failed |
| app-shell › the bell's count is Me.unreadNotifications | `unread` dropped → 1 failed |
| check-screen › the same in a V1 screen's own content passes | the `include("[data-shell]")` scope removed → 1 failed |
| check-screen › on a V2 route the whole page is checked | `isV2Route` always `false` → 2 failed |
| providers › a hand-over removes the previous identity's queries | the identity-change forget step skipped → 1 failed (dropping only `removeQueries` stays green: `reset()` already clears the data) |
| shell.spec | the `Me` link matched "Home" without `exact`, and the am run looked the nav up by its English name: both seen red, fixed |

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, security-reviewer. All four PASS with no BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| SEC1 | security | MINOR | `storage.ts` exported the raw `browserStorage()` and took any key: any module could persist anything with lint green | fixed: `browserStorage` private, keys typed `StoreKey` (a new key shows in the one file lint lets touch storage) |
| SEC2 | security | MINOR | zustand's `persist` writes `localStorage` from node_modules, out of the lint's sight | fixed: `zustand/middleware` restricted in the mini-app's import rule (added to the existing block, nothing overridden), pinned |
| S1 / Q5 | spec, quality | MINOR | the bell's count rides `/me` with `staleTime: Infinity`; the contract's bell refetches on focus and every 60 s | follow-up (B22 not implemented: polling `/me` for a field the server doesn't send costs 3G users); comment corrected |
| S2 | spec | MINOR | plan drift: `eslint.test.ts` not listed, "(+ tests)" for `storage.ts`, stale "outside owns" notes | fixed: plan Files and D4/D7, spec owns |
| D1 | design | MINOR | white page under the shell on Drops/Winners/Me (the boards' screen is paper) | fixed: the tab page box is `min-h-dvh bg-paper`; Home's own `min-h-dvh` dropped (no 56 px extra scroll); e2e checks the backdrop at the screen's bottom against a `bg-paper` probe |
| D2 | design | MINOR | the BottomNav's mint dot overlaps the icon's top by ~2 px | fixed at the PM's request (27 Nov: the kit's `bottom-nav/**` added to owns): the dot in the column above the icon (6 + 2 + 20 + 2 + 18 = 48 px in the 50 px tile), an empty space of its size on the other tabs so the icons sit level |
| D3 | design | MINOR | the nav's Drops icon is a cube; the boards draw a drop | fixed (same request): `DropIcon` in `kit/icons.tsx` (also added to owns) with the boards' path |
| D4 | design | MINOR | only the signed-in chip is screenshotted; loading, low balance, hidden, signed out aren't | follow-up: not a kit change (the PM's condition), and the shots need the browser's mock held or changed per state; each state is unit-tested in the shell or the kit; screenshots with V2 Home (F26) |
| Q1 | quality | MINOR | the hide-balance test could pass on the loading chip | fixed: waits for the wallet's answer first |
| Q2 | quality | MINOR | nothing checked the page clears the floating nav | fixed: unit (the page box has the kit's padding on tab routes only) and e2e (Home's last row above the nav at 360 × 640) |
| Q3 | quality | MINOR | toasts subscribed at the shell's top; the tree changed shape between tab and other routes (page and toasts remount) | fixed: `ShellToasts` leaf; one tree on every route |
| Q4 | quality | MINOR | prefs read from storage when the module loads: a reader in the exported HTML would mismatch on hydration | fixed: the store starts with the defaults; `hydrate()` after mount (the shell's effect) or before the first change |
| Q6 | quality | MINOR | a failed wallet read looks like loading or hidden | decided and encoded: the masked chip, still leading to the wallet, whose screen shows the error (G3); comment and test |
| Q7 | quality | MINOR | F02d's test was loosened; the shell had no hand-over test | fixed: F02d's test back to its key-level assertion on a non-tab route; new shell hand-over test (new balance, new token) |
| Q8 | quality | MINOR | `useWallet` dead after D5 | fixed: removed |
| Q9 | quality | MINOR | two store tests tested zustand, not ours; shell.spec claimed the bell without asserting it | fixed: both dropped; the bell asserted |

Notes: the toasts store sits above SessionGate, so a toast raised for the previous identity can stay up to 4 s after a
hand-over (no data in it; a follow-up if a toast ever carries any). The Amharic nav labels are 13/18 (F24a's kit
decision; single-line labels, not body text). The +4.13 kB on non-tab routes is in Size.

## Tests proven (review fixes)
| Test | Broken to see it fail |
|---|---|
| app-shell › hide-balance masks the chip, with the balance already known | `balanceHidden` not passed → 2 failed |
| app-shell › reads the device's saved preferences after mount | the hydrate effect removed → 1 failed |
| app-shell › a failed wallet read: the masked chip | no chip without a balance → 1 failed |
| app-shell › a hand-over: the next identity's balance, with its token | the forget step skipped **and** the shell's wallet `staleTime: Infinity` → 1 failed (skipping the forget step alone stays green: SessionGate's identity key remounts the tree and the stale wallet refetches) |
| app-shell › the tab routes' page is padded clear of the nav | the padding class removed → 1 failed |
| app-shell › moving between a tab and another route keeps the page and toasts mounted | the page box keyed by tab → 1 failed |
| device-prefs › the first render has the defaults | the store reading storage when made → 1 failed |
| device-prefs › a change before hydrate() keeps the other saved value | setters without the read → 2 failed |
| eslint › keeps zustand's persist middleware out | the pattern removed → 1 failed |
| providers › a hand-over removes the previous identity's queries (on `/drop/`) | the forget step skipped → 1 failed |
| shell.spec › the paper page to the bottom | the page box without `bg-paper` → 8 failed |
| BottomNav › the mint dot sits in the column above the icon | the dot absolute at the tile's top again → 1 failed (unit); `shell.spec` › one AppHeader… (the dot's bottom ≤ the icon's top, icons level) → 8 failed |
| BottomNav › Drops is the boards' drop glyph | the trophy for Drops → 1 failed |
| shell.spec › Home's last row clears the nav | the padding removed → 2 failed (at 360 × 800 it stayed green: Home's mock content fits, so the check runs at 640) |

## Self-review
- Server is right: the chip shows the wallet query's balance only, "ETB •••" while it loads; nothing optimistic.
- Money: `balanceSantim` passed through to the kit's `formatEtb()`; no arithmetic.
- Clock / idempotency: not touched.
- New values: `balanceSantim` → the WalletChip only; `unread` → the bell only; `hideBalance` → the chip's mask only.
- Async tests: the chip and bell tests `findBy…` the server's answer; the signed-out test waits for the settled session.
- Static export: `usePathname` only; no dynamic segments; the build writes every route.
- Boundaries and privacy: no phone number; the store holds two booleans, no server or personal data (ADR-F11 rule 1).
- Copy: the existing `common` keys only (navHome/Drops/Winners/Me, navLabel, nav.wallet, bell); nothing new.
- Screens: the 8 shell screenshots, en and am.
- Docs: the plan's Files list now includes `app/providers.test.tsx`.

## Screens
| Frame | State | en | am | Matches? |
|---|---|---|---|---|
| V2Home | shell on `/` (V1 Home content until F26) | `shell-home-en.png` | `shell-home-am.png` | header and nav yes; logo mark is text (D9) |
| V2Drops | shell, titled, placeholder | `shell-drops-en.png` | `shell-drops-am.png` | header and nav yes |
| V2Winners | shell, titled, placeholder | `shell-winners-en.png` | `shell-winners-am.png` | header and nav yes |
| V2Me | shell, titled, placeholder | `shell-me-en.png` | `shell-me-am.png` | header and nav yes |

## Deviations
- The logo's mark stays text "DROP" (D9 → F26).
- The WalletChip's mint `+` is off: top-ups are off until F25's `/config` (D1, rule 12).
- V1 Settings and Wallet are reachable only by URL until V2 Me (F30) links them (D6).

## Gaps
- The bell's count can't be seen with the real mocks: `Me.unreadNotifications` isn't implemented (B22); the unit test
  sets it on `mock.db.me`.

## Follow-ups
- F26: the logo's mark in the AppHeader (D9).
- F26: screenshots of the header's chip states (loading, low balance, hidden, signed out) on V2 Home (D4).
- F32 / B22: the bell's count refetched on focus and every 60 s (the contract), from the notifications query (S1/Q5).
- Screens: no toast while a kit Sheet is open (it would sit under the dialog's top layer, D8); a follow-up if a screen
  ever needs one.

## For the owner
1. The eslint `localStorage` ban now has a narrow exception for `apps/miniapp/src/state/storage.ts` (ADR-F11's
   versioned wrapper; every persisted key listed there), and `zustand/middleware` is barred in the mini-app; both pinned.
2. V1 Settings and Wallet have no nav entry until F30 (by URL only); nothing reaches testers before F36.
3. The bell shows no count until drop-backend implements `Me.unreadNotifications` (B22).

## Final `pnpm verify`
Run under the lock on `d7aeb7c` (main `565ea72` merged in: F23a, contract 0.13.4): **PASS**.

- check: 30/30 tasks (miniapp 1124, @drop/ui 776, @drop/live 237, @drop/api, @drop/config 59, golden, i18n keys, contract types, Prettier)
- build: static export OK
- size-limit: 37 routes passed; largest `/drop/live` 280.84 kB, smallest `/fairness` 252.45 kB; `/` 259.39, `/drops` 253.17,
  `/me` 253.18, `/settings` 257.74 (F23a's merge adds ≈ 0.7 kB to `/drop/live` over the lean gate's 280.11)
- e2e: 679 passed (static), plus 2 passed
- An earlier run (before `d7aeb7c`) failed 1 of 679: F06h's demo journey read the balance from V1 Home's own chip,
  gone with D5. It now reads the AppHeader's WalletChip (passes: the chip shows ETB 65 after the join and bids, the
  server's balance). That run had been started once before the PM's D2/D3 request and stopped (lock released) to take
  the kit change.

Not re-reviewed: the review fixes (`9f558bd`), the kit BottomNav change (`c82ba5d`) and the demo journey's assertion
(`d7aeb7c`); each proven by a break (Tests proven, review fixes) and covered by this run.
