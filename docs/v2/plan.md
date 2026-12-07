# V2 frontend plan (approved by the owner, 25 Nov 2026)

**Inputs:**
- [docs/handoff/](../handoff/) (V2.3);
- [design-spec v2](../design/design-spec.md), with its corrections;
- [routes](routes.md);
- [the backend discussion](backend-discussion.md): every owner decision;
- `../drop-backend/docs/v2-joint-plan.md`: Appendix A is the 0.13.0 shapes, §5 the backend tasks;
- [ADR-F11](../decisions/ADR-F11-client-state-zustand.md) (zustand).

**Owner instructions:**
- fewer days with good code quality;
- no Storybook;
- Home and the other screens before login;
- a fake server for the new contract;
- zustand for client state.

Already decided: the V2 look first, V2 replaces v1, the handoff's copy except money lines, tasks run on `/pm`.

## 1. Tasks
Sizes include the task's own gate: S ≈ 1.5 h, M ≈ 2.5–3 h, L ≈ 3.5–4 h. **Backend** is what a task needs to run
against the real backend and for its milestone check. **Every task is built on the fake server (MSW + fake-live)**
and waits only on its frontend dependencies.

| ID | Title | Size | Lane | Depends on | Backend |
|---|---|---|---|---|---|
| F20 | Parent, split into F20a, F20b, F20c, F20d, F20e, F20f (one task would be ~8 h) | — | — | — | — |
| F20a | Lanes made safe: ports per checkout, `superseded`, fake timers, the e2e glob | M | alone | — | — |
| F20b | V1 token aliases: free the three names V2 reuses | S | A | F20a | — |
| F20c | `checkScreen()` and its self-test (split from F20c → F20e, F20f, the owner 26 Nov) | S | B | F20a | — |
| F20d | Fake timers in kept-order and use-join (split from F20a) | M | A | F20b | — |
| F20e | One e2e spec per area, `routes.spec.ts`, the home load race | M | B | F20c | — |
| F20f | ~~Storybook's checks moved, the e2e typecheck~~ superseded (the owner, 26 Nov): see §2's speed-up | — | — | — | — |
| F21 | V2 base: tokens, i18n per namespace, every V2 route, links | L | A | F20b | — |
| F22 | Mocks and queries per area, the `x-implemented` gate | S | B | F20a | — |
| F23 | Contract 0.13.x (whatever drop-backend's main has; 0.13.2 today): sync and the breaking changes (fake server, live client) | L | B | F22, F20e | B17 |
| F24 | V2 kit, app shell, zustand | L | A | F21 | — |
| F25 | Fake server for the core loop, `/config` | M | B | F23 | B17, B18 |
| F26 | Home and the Drops tab | L | A | F24, F25 | B19, B21, B22, B23 |
| F27 | Detail, bid prices, join, You're in | L | B | F24, F25 | B19, B20 |
| F28 | Live room V2 | L | A | F27 | B20, B21, B26 |
| F29 | Waiting room and result | M | B | F24, F25, F27 | B19, B21, B25 |
| F30 | Me, My drops, language | L | A | F26 | B22, B16 |
| F31 | Bid log, share sheet, Winners | M | B | F27, F29 | B19, B21, B23 |
| F32 | Notifications inbox and claim | M | A | F30 | B22, B23 |
| F33 | Login: welcome, phone, code, new account, logout | L | B | F30, F31 | B16, B16a, B18 |
| F34 | Wallet, transactions, How it works, Fairness, Help | M | A | F30 | B24, B16a |
| F35 | Practice and stories | L | B | F28, F33 | — |
| F36 | V2 acceptance pass and V1 removal | L | alone | F20–F35, F37, F38 | all |
| F37 | Clock without a hard stop (with B26's golden patch) | S | free lane | F23 | B26 |
| F38 | Storybook out, its checks as component tests (moved from F20b) | M | free lane | F35 | — |

**Totals** (re-estimated 25 Nov 2026 after the project-lead's scope check found F20 and F26 bigger than the first
sizes):
- About 70–80 h of task time, including gates.
- About 40–45 h of wall clock on two lanes: roughly 5 working days of `/pm`, not 2 weeks.
- V2 is playable end to end on mocks after F28 ∥ F29, around day 3: Home → Detail → Join → Waiting → Live → Result.
- The plan gate of an L task splits it when it is over about 4 h (the project-lead proposes F26a/F26b, for example).
  That changes the count of tasks, not the total.

**Older tasks:**

| Task | What happens to it |
|---|---|
| F14 | superseded by F27 + F28 |
| F10c | superseded by F34 |
| F10d | superseded by F34 |
| F08b | superseded by F35 (F08 closes with it) |
| F04f | folded into F20a (A11 fake timers), F22 (A5 aborted reads), F24 (A13 G3's wrap), F27 (A4 monotonic deadlines, "Try again waits for Retry-After") and F33 (SEC1–SEC3 at the 401 resend, the `welcome.test.tsx` fake-timer helper); closes with F33 |
| F04g | stays, phase 2 (top-ups); takes F04f's M4 |
| F06i | parked with safer play (P5) |
| F11 (admin) | later, after F36 |
| F12 | keeps only the device and real-backend runs |

Until F20a teaches the board `superseded`, superseded tasks are marked `blocked` with a pointer.

## 2. Order and lanes
The owner's order (25 Nov 2026): **UI first** (the four tab pages, the drop, the live drop), **then login**, **then
the other screens, performance and hardening.** Only what the screens need comes before them.

1. **Foundation** (the minimum the screens stand on):
   - F20a alone: it makes parallel lanes safe.
   - Lane A: F20b → F20d → F21 (F21a → F21b → F21d → F21c) → F24.
   - Lane B: F22 (F22a → F22b → F22c) → F20c (F20c → F20e) → F23 → F25 (F20f dropped, the owner 26 Nov).
2. **UI core: tab pages, drop, live drop:**
   1. F26 Home + Drops ∥ F27 Detail + Join
   2. F28 Live room ∥ F29 Waiting room + Result
   3. F30 Me + My drops ∥ F31 Winners + bid log + share
   V2 is playable end to end on mocks after round 2.
3. **Login:** F33, with F32 (notifications + claim) in the other lane.
4. **The other screens:** F34 (wallet, transactions, info pages) ∥ F35 (practice, stories).
5. **Performance and hardening:**
   - F38 Storybook out;
   - F36 V2 acceptance pass, V1 removal and the size budget;
   - then F12 (devices, the real backend).
6. **F37** (clock without a hard stop) goes into whichever lane is free when B26's golden patch lands.

**The owner's speed-up (26 Nov 2026): V2 UI and integration first, quality through tests.**
- **A new session per task** (the owner, 5 Dec 2026, replacing the rolling lane sessions of 26 Nov). Each task starts
  in its own new session with its own worktree from local main (`/task <ID> auto`), named "Lane A — <ID> <short title>".
  After its merge, the PM archives that session and its worktree.
- **No 2-hour splits for screen tasks.** One task per screen or area (F24, F26, F27…); a plan splits only past ~4 h.
- **Tests replace two reviewers.** `checkScreen()` (axe, 48 px, width 360, Amharic ≥ 13 px / 1.5, motion, console, raw
  keys, the phone rule) and size-limit run in every `pnpm verify`, so `a11y-i18n` and `perf-budget` are no longer on
  the panel. `spec-verifier` and `quality-reviewer` always; `design-match` for UI; `money-reviewer`,
  `live-clock-reviewer`, `security-reviewer`, `contract-keeper` when touched.
- **Light board closes.** After a merge the PM sets the row and commits; the project lead folds backlog rows every few
  merges.
- **F20f is dropped (superseded).** Its V1-only checks go straight onto the V2 screens: BottomNav slots and
  `aria-current` → F24 (`shell.spec.ts`); AmountChips on one line → F26; Sheet focus trap, Escape, focus return → F27;
  Tabs arrow keys and End → F30; the e2e typecheck and the `LOCAL_LIVE_*` import ban → F36.
- **Real-backend testing from F25.** F25 adds a smoke e2e against drop-backend running locally (`make dev`, the mini-app
  with `NEXT_PUBLIC_API_MODE=live`): phone login with demo money, the drop list, join, bid. Each screen task after it
  runs its own flow against the real backend once drop-backend has those endpoints (Home's live mode waits for B19,
  B21–B23).

**Lanes are git worktrees:**
- `../drop-frontend-a` and `../drop-frontend-b`, each on its task branch.
- The main checkout stays on `main` for the PM, which owns the board files.
- Ports come from the checkout path (F20a), so two lanes never reuse each other's servers.

**Merge protocol:**
- A task merges `main` into its branch before its one full `pnpm verify`.
- The PM merges with `--no-ff`, then runs `pnpm check` on `main`.
- The PM never pairs two tasks whose specs claim the same files.
- **One final `pnpm verify` at a time** (the owner, 26 Nov 2026; F21a's ran 39 min and failed under the other lane's
  load, 84 s alone). Before its final `pnpm verify`, a lane session takes the lock with
  `mkdir "$(git rev-parse --git-common-dir)/final-verify.lock"` and writes its branch and start time into `owner` there;
  it removes the lock when the run ends, pass or fail. If `mkdir` fails, it waits (Monitor, until the directory is gone)
  and tells the PM if the lock is older than 90 minutes. `pnpm check`, `check-changed` and single tests may overlap.

## 3. File ownership: what lanes may still share
| File or area | Only these tasks edit it |
|---|---|
| `packages/i18n/src/messages/common/*` | F21, F24, F36 (screen tasks own their own namespaces) |
| `packages/ui/src/index.ts` (the barrel) | F24, F36 (screen tasks fix inside one component folder, never the barrel) |
| `packages/live/*` | F23, F37 (F28 asks for a change through its plan) |
| V1 `features/wait`, `features/live` | F23 (contract churn, `useDropId()`), then F28/F29 replace them; F21 doesn't touch them |
| `apps/miniapp/src/lib/live-demo/*` (the sim, the demo panel) | F23, F28 |
| `apps/miniapp/app/providers.tsx` | F21 only (it mounts two slot files: `src/shell/app-shell.tsx` for F24, `src/config/config-gate.tsx` for F25) |
| `pnpm-lock.yaml`, `package.json` dependencies | F20b (removes Storybook), F24 (adds zustand) |
| `apps/miniapp/src/routes.ts` | F21 creates every row; a screen task edits only its own rows (separate object literals) |
| `playwright.config.ts`, root `package.json` scripts | F20a only. Screen tasks add `e2e/<area>.spec.ts` files matched by a glob |
| `docs/tasks/README.md`, `BACKLOG.md` | the PM session on `main` |

Components that one feature uses live in `apps/miniapp/src/features/<area>/components/`: ProfileCard, SmartButton,
NotificationRow, ShareCard, OtpInput, LeaderBlock. ChecklistCard is in the kit (F24): Home and the waiting room both
use it.

## 4. The gate (every task)
- **While iterating:**
  - `pnpm check-changed`;
  - single Vitest files;
  - the task's own e2e area spec with `--grep`.
- **Before review:** `pnpm check`, `pnpm build`, `pnpm size`.
- **Review: one round**, by the reviewers the touches flags pick.
  - perf-budget only when a route grows by more than 3 KB, passes 290 KB, or a dependency is added.
  - Fixes are not re-reviewed unless a finding was a BLOCKER.
  - MINORs go to the backlog.
- **After fixes, with `main` merged in:** one full `pnpm verify`.
- **Screenshots:** only for the screens the task changes, at 360 × 800 in en and am. They come from the same e2e
  tests that run `checkScreen()`.
- **V1 screens and their tests are deleted, not migrated.** Their logic modules are kept and reused (`cta`,
  `join-key`, `room-state`, `bid-answer`, `readiness`, `result-view`, `claim-view`).
- **A route over 300 KB first load blocks its merge** (CLAUDE.md rule 10). It was 290 KB until the owner's "do not
  worry about the under 290 KB for now" (7 Dec 2026).

## 5. Storybook's checks, moved (F20f, F38)
| What Storybook checked | Where it is checked now |
|---|---|
| axe, ≥ 48 px targets, nothing wider than 360, Amharic ≥ 13 px / 1.5 | `checkScreen()` in every route-state e2e test, en and am |
| Reduced motion (banner, skeleton, clock pulse) | am states run with `reduce`; any running animation outside `[data-essential-motion]` fails |
| Sheet focus trap, Escape, focus return | today's join sheet (F20f), then C1b (F27) |
| AmountChips on one line | today's top-up sheet (F20f), then G1's chips (F26) |
| Tabs arrow keys and End | today's Home (F20f), then G2 (F30) |
| BottomNav slots and `aria-current` | today's Home (F20f), then the 4-tab shell (F24) |
| `stories.test.tsx` state checks | each component's own Vitest test |
| Story screenshots | the per-state PNGs from the same e2e tests |

New checks the stories never had: no console error or missing message, no visible `TODO(am)` or raw key, and no full
phone number outside E1/E2.

## 6. Money copy
- [money-copy.md](money-copy.md) holds every line about money, entry fees and refunds, in en and am.
- The owner approves it once, before F27 merges.
- A task that needs a line not in it adds the line there and marks it `pending`. Pending lines ship only once
  approved.
