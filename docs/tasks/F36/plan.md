# F36 plan: V2 acceptance pass and V1 removal

> **auto-approved** (chain and lane mode, lane B, the PM, 29 Nov 2026). One task, no split, in the PM's order: (1) the
> acceptance pass now; (2) V1's removal once lane A's F38 (Storybook out) is merged — the PM says when.

## Understanding
V2 is checked against the handoff's own checklist (06-acceptance §1–§6, §8, §9), each box with a named proof, the
whole journey runs in en and am on the fake server, the bundle stays under 290 kB, and F12's non-device checks are
answered. A box that fails is fixed here when it takes under an hour, else it becomes a BACKLOG row for the PM. After
F38 merges, V1 leaves `packages/ui` (components, token aliases, the barrel), unused keys go, and the placeholders go
where every route has its heading.

## Doc conflicts and decisions
- **D1 Corrections that win** (design-spec §2): English is the default and a saved language wins (§8's first line);
  targets ≥ 48 px (§8's last); no refund or return to telebirr (O1, §6's last); "not charged" only after a definite
  refusal (§2.14, O26: §9's slow-network row).
- **D2 Out, with the decision:** telebirr one-tap sign-in and the telebirr rows (phase 2, `flags.telebirrLogin`);
  top-ups, presets and the low-balance top-up rows (phase 2, `flags.topup`); the limit meter and safer play (O20/P5);
  the starter card, step 3 and the starter link (O2); self-exclusion's return to telebirr (O1).
- **D3 Proof types:** a named test (unit or e2e) or a `checkScreen()` screenshot (en and am, 360×800); "drop-backend"
  where only the server can prove it (the 3-try lock, the 5-minute expiry, the SHA-256 from real logs, the automatic
  refund credit, the reminders firing), with the client's half proven here.
- **D4 The journey in two halves:** "Run a drop" resets the mock to its sample data and user (F06h D1), so a new account
  can't carry into the live drop. `acceptance.spec.ts` signs a new number up to Home's first visit, then plays a drop
  as the sample user from Home to the claim. The mock's sign-up now makes the new account (it kept the sample user's
  drops, so Home after sign-up read as a return): a mock fix, `mocks/areas/auth`.
- **D5 Fixed here (each under an hour):** §1 the two missing proofs (a number with and without an account alike; Call
  me sends a voice code); §2 Home's order; §8 becoming the leader announced to screen readers (only outbid was); §6 no
  withdraw control (asserted); §5 H6's timeline moving when the claim's status changes, the bid log's server times.
- **D6 To the PM (BACKLOG rows or the owner's):** §2 the Get started practice step never ticks (and what a ticked card
  does: a product call); §9 "You were outbid while away" (new copy without Amharic, and its behaviour); §9 a signed-out
  visitor on the V2 Detail gets no bar (no way to log in or join: the board has no state for it); §8 a general
  cut-off / two-line check in `checkScreen()`; §5 the share card's link-preview image and §9 the share page outside
  telebirr (drop-backend B23's `/d/<code>`); §3 the 1-minute reminder (not in the contract: one in-app DROP_STARTING at
  15–10 min and one SMS at T−15).
- **D7 The owner's, listed, not blocking:** the Amharic native review (every `TODO(am-review)` draft in the tasks'
  copy records; none in the shipped messages), any CLAUDE.md rule still unamended.
- **D6a The owner's answers (29 Nov 2026, via the PM, board fc2e4b6):** (1) Get started's practice step ticks once a
  round is finished on this phone (a local flag the practice result sets, through `state/storage.ts`), the card goes at
  2 of 2 and Home reads as a return; no new copy. (2) "You were outbid while away": en from 06-acceptance §9, am drafted
  TODO(am-review); once, after the room's resync, only if leading when the page hid and outbid by the server's state
  now. (3) A signed-out visitor on Detail: the bar's "Log in or sign up" (the board's `phTitle`, pasted by script) →
  `/welcome/?next=<the drop's path>`. (4) The two-line check: BACKLOG. (5) The share preview and `/d/<code>`:
  drop-backend B23. (6) The 1-minute reminder: out. The mock sign-up making a new account: fine. My drops against the
  real backend: F30d (contract 0.13.24 not synced here; `features/my-drops/**`, `your-drops.tsx`, `home-data.ts` left
  to it).
- **D8 Budget:** `.size-limit.js` already measures every exported route; its limit goes from 300 to 290 kB (the gate).
- **D9 Spec fixes (the lead):** a11y-i18n and perf-budget are tests now (the owner, 26 Nov), perf-budget only for
  +3 kB or a route over 290; the TODO grep is `packages/i18n/src/messages` without admin; `owns` adds
  `scripts/check-i18n.mjs`, `apps/miniapp/src/**` (class renames, the fixes above), `packages/api/src/{queries,mocks}`,
  `e2e/{v1-exempt,check-screen}.ts`; `/drop/joining` (phase 2) and `IdRoute` (B19) decide the placeholders' fate.

- **D10 Part 2's decisions (29 Nov 2026, after F38's merge, main 254e302):**
  - **V1 Detail stays unrouted** (`features/drop/{detail-screen,detail-content}.tsx`, `features/join/join-sheets.tsx`,
    `use-share.ts`, `drop-badge.tsx`, `use-sms-reminders.ts`) as the host of its 158 money tests (join, kept-order,
    money-actions, detail, refresh-handover: rule 5's top-up-then-join, a money action held to its identity, one order
    per hand-over), which have no V2 host while top-ups are off (phase 2): the PM's option (a), main 7dd5927, until
    F04g. So the `@drop/ui` components only it uses stay (`ActionBar`, `FeeTable`, `PhaseBadge`, `ProductPhoto`,
    `Toast`, `Switch`, `buttonClass`), beside those safer play (`LimitBar`, the V1 `Button`, `Sheet`) and the top-up
    sheet (`AmountChips`, `Sheet`, `SheetRows`) use behind their flags, the shared `States`, hooks, icons and helpers.
    The two entries stay (`@drop/ui` beside `@drop/ui/kit`) until those move to the kit.
  - **Tokens:** every V1 token, theme entry and utility goes. A use left takes the handoff's name with the same value
    where there is one (`v1-secondary` → `text-3`, `v1-body` → `text-2`, `text-small` → `text-caption`, `phase-4` →
    `red`, `rounded-card` → `rounded-lg`, `rounded-chip` → `rounded-md`, and every alias: `surface` → `stage`,
    `outbid(-bg)` → `amber-text`/`amber-tint`, …), else the nearest (`text-display` → `text-h1`, `text-title` →
    `text-v2-title`, `text-body` → `text-v2-para`, `rounded-btn` → `rounded-v2-btn`, `shadow-v1-sheet`/`-toast` →
    `shadow-sheet`, `scrim` → `overlay`, `toast` → `indigo`, `mint-busy` → `mint-pressed`, `phase-1…3` → `green-text`,
    `yellow-strong`, `amber-text`). Only the V1 code that stays reads them; Amharic gains its 1.5 line-height there.
    The four `v2-` names (`rounded-v2-card`, `rounded-v2-btn`, `text-v2-body`, `text-v2-title`) keep their prefix:
    renaming every V2 file would collide with lane A for no change on screen.
  - **Guards:** `tokens.test.ts`' V1 pins and `v1-files.txt` give way to one scan: no source file uses a V1 name.
    `checkScreen()` loses `v1-exempt.ts`: best practice on every page; the mock build's demo tab, the one exemption that
    wasn't V1 type, is a named dev-tooling skip (`DEMO_TAB`).
  - **Keys:** `scripts/check-i18n.mjs`' `unusedKeys` in `pnpm check` (its rules in the script). 117 keys and the `how`
    namespace (27) go; tests that borrowed V1 copy take live keys. The empty handoff namespaces (`starter`, `realityCheck`,
    `telebirrHandover`, `liveRoomEdgeCases`) stay: V2's, not filled yet.
  - **Placeholders:** `/drops` and `/me` get their headings (the AppHeader's). `RoutePlaceholder`, `IdPlaceholder` and
    `IdRoute` (its Suspense wrapper) stay: `/drop/joining` (V2Joining) is still a placeholder (phase 2). `code` is
    required since 0.13.23, but removing the `?id=` fallback (`lib/links.ts`, `lib/use-drop-id.ts`) is over the hour
    (the rooms' links, ~40 e2e opens, links already shared): a BACKLOG row. `/me/limits` keeps its `titleKey` (it
    sends to Me in phase 1). The `/drop/live` and `/drop/result` rows name V2's frames and builders.

## Design
- `e2e/acceptance.spec.ts`: the two halves, `checkScreen()` at each step (names `acceptance-*`), selectors from
  `MESSAGES[locale]`, the amounts and the bid bar's data attributes.
- Fixes: `features/live` (the leading line in a polite live region, once per change), tests in `features/wallet`,
  `features/claim`, `features/bid-log`, `features/auth`, `features/home`.
- `deploy/nginx/miniapp.conf`: serves `out/` with `try_files $uri $uri.html $uri/ =404`, the 404 page, long caching for
  hashed assets and none for HTML.
- Part 2 (after F38): delete the unused `packages/ui` components and their tests, the V1 aliases in `tokens.css` (rename
  what uses them), the barrel's V1 exports, F35's practice variants left in V1, `v1-files.txt` and its guard,
  `e2e/v1-exempt.ts`; an unused-key check in `scripts/check-i18n.mjs`; the placeholders where every row has its heading.

## Screens and states
Every state already has its `checkScreen()` shots (the V2 tasks); new: the journey's `acceptance-{welcome,phone,code,
profile,home-first,home,join,joined,waiting,live,result,claim,visitor-detail}-{en,am}` (the last: a signed-out
visitor's Detail bar, D6a 3). The practice tick's 2 of 2 is Home as a return (`home-returning`); the outbid-while-away
line is the shared toast (its look shot by the toast's own states), its hide-and-return proven by `room.test.tsx`.

## Files
`e2e/acceptance.spec.ts`; `packages/api/src/mocks/areas/auth/{handlers.ts,handlers.test.ts}`; the tests and fixes in
D5; `.size-limit.js`; `deploy/nginx/miniapp.conf`; `docs/tasks/F36/**`. Part 2's files after F38.

### Outside the spec's `owns` (for the PM to check against lane A)
- `packages/api/src/mocks/areas/auth/{handlers.ts,handlers.test.ts}`: the mock's sign-up makes the new account (D4;
  approved by the PM).
- Tests only: `features/{auth/login-screen,auth/code-screen,home/home-screen,wallet/wallet,claim/claim,bid-log/bid-log}
  .test.tsx` (D5's proofs).
- `features/live/{room-screen.tsx,room.test.tsx,use-outbid-away.ts}`: the leading announcement (D5) and outbid while
  away (D6a 2).
- `features/practice/{practice-done.ts,practice-room.tsx,practice-room.test.tsx}`, `features/home/{get-started.tsx,
  get-started.test.tsx}`, `state/storage.ts` (one new `StoreKey`, `drop.practiceDone.v1`): the practice tick (D6a 1).
  Not `your-drops.tsx` or `home-data.ts` (F30d's).
- `features/drop/{detail-bar.tsx,drop-detail.tsx,drop-detail.test.tsx}`: the signed-out bar (D6a 3).
- `packages/i18n/src/messages/{dropDetail,live}/{en,am}.json`: `dropDetail.signIn`, `live.outbidAway` (`copy.md`).
- Part 2 (D10): `apps/admin/app/login/SignInPlaceholder.tsx` (one class rename: the admin reads the same theme);
  `packages/i18n/src/{all-messages,app-config}.ts` (the `how` namespace's two lines) and
  `packages/i18n/src/{provider,with-messages}.test.tsx` (a removed placeholder key); every messages folder's
  `{en,am}.json` (removed keys, home's included: it merges cleanly with `task/F30d-my-drops-live`, checked with
  `git merge-tree`). Not `features/my-drops/**`, `your-drops.tsx` or `home-data.ts`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | report.md's table: every box of §1–§6, §8, §9 with its test or screenshot, or "out" with its decision |
| 2 | `e2e/acceptance.spec.ts` en and am, its 26 screenshots |
| 3 | part 2: the greps, the unused-key check, `RoutePlaceholder` gone or its reason |
| 4 | `pnpm size` at 290 kB, each route printed with its change since F35 |
| 5 | axe in every `checkScreen()`; the TODO and banned-word greps; no pending money key shown in phase 1 |
| 6 | the final `pnpm verify`; the panel |

## Risks
- **Live:** the journey's live half takes ~2.6 min a locale (the fast drop); run it when lane A isn't verifying.
- **a11y:** dropping `v1-exempt` (part 2) turns best-practice rules on everywhere: new violations may surface.
- **Money:** removing the V1 aliases must not change a money screen's colours (`tokens.test`).
- **Bundle:** part 2 should only shrink routes.

## Out of scope
New screens or product changes; safer play (P5), the starter drop (O2), top-ups (phase 2), the admin app (F11); device
profiling, the telebirr UAT and the real-backend journeys (F12).

## Sub-tasks
None (the PM). If part 1 runs past ~3 h, part 2 can become F36b after F38.
