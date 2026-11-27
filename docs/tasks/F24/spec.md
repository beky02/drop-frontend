---
id: F24
title: "V2 kit, app shell, zustand"
status: in_progress # split: F24a, F24b
depends_on: [F21] # never beside F20e: F24 edits e2e/home.spec.ts, which F20e creates
lane: A
backend: []
owns:
  - packages/ui/src/kit/**
  - packages/ui/src/index.ts
  - packages/ui/package.json
  - packages/i18n/src/messages/common/*
  - packages/i18n/src/messages/dropCard/*
  - packages/i18n/src/messages/states/* # G3's "Wi-Fi" only
  - packages/i18n/src/format.ts
  - packages/core-ts/src/ethiopian-date.ts
  - packages/core-ts/src/ethiopian-date.test.ts
  - apps/miniapp/src/shell/**
  - apps/miniapp/src/state/**
  - apps/miniapp/package.json # adds zustand
  - pnpm-lock.yaml
  - e2e/shell.spec.ts
  - e2e/home.spec.ts # moving F20c's BottomNav test out to shell.spec.ts only
frames: ["V2Home", "V2HomeFirst", "V2Drops", "V2Winners", "V2Me", "V2Detail", "V2Live", "V2Waiting", "States"] # the kit as these boards draw it; 05-design-system wins over DesignSystem*.dc.html
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer (the clock components only display the time they are given)
touches_ui: true # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: true # true → security-reviewer (MaskedPhone: the phone masks every V2 screen shows; the device-prefs storage)
---
# F24 — V2 kit, app shell, zustand

**Split** (the owner's speed-up, 26 Nov 2026: past ~4 h, kit first, then shell): [F24a](../F24a/spec.md) the kit,
its tokens, copy and dates (ACs 1–6, 9, 10's kit part) → [F24b](../F24b/spec.md) the shell, zustand and
`e2e/shell.spec.ts` (ACs 7, 8, 10's shell part). Plan: `plan.md`.

**Design frames:** the kit as V2Home, V2Drops, V2Winners, V2Me, V2Detail and V2Live draw it; ChecklistCard as
V2HomeFirst (Get started) and V2Waiting (Get ready) draw it; G1–G7 from `States`  
**Depends on:** F21 (V2 tokens, i18n per namespace, every route as a placeholder, `links.ts`)  
**Read first:** CLAUDE.md, docs/design/design-spec.md §2 (2, 5, 12, 17), docs/handoff/05-design-system.md §1–§6,
[ADR-F11](../../decisions/ADR-F11-client-state-zustand.md), docs/v2/plan.md §3–§5, docs/tasks/F04f/spec.md (A13)

## Goal
Every V2 screen task builds from one kit and one shell. When this is done the four tab screens (Home · Drops · Winners
· Me) carry the AppHeader and the 4-tab BottomNav, toasts and device preferences live in small zustand stores, and each
shared component is proven state by state in Vitest, so F26–F35 only compose.

## Scope
- **The kit** in `packages/ui/src/kit/<component>/`, exported through its own entry `@drop/ui/kit`
  (`packages/ui/src/kit/index.ts`). The V1 components and `@drop/ui` stay untouched for the V1 screens still on main;
  F36 merges the entries. Tokens only (F21), no raw hex; Amharic ≥ 13 px / 1.5; every hit area ≥ 48 px.
  - **Chrome:** AppHeader (`title?`, logo when empty; bell with a red count, `aria-label` with the count; WalletChip),
    WalletChip (`balanceSantim`, `hidden` → "ETB •••", `low` → amber ring, mint `+`, links to `/me/wallet`), BackBar
    (`title`, `backTo`, `right?`), BottomNav (4 items, active indigo with the mint indicator, `aria-current="page"`,
    `aria-label="Main"`, safe-area inset).
  - **Actions:** Button (`primary` mint 56 px, `strong` indigo, `secondary`, `quiet`, `danger-text`, `link`; default,
    loading with spinner and locked label, disabled), reusing `use-tap-latch`; StickyActionBar (from V1 ActionBar).
  - **Drops:** StatusPill (LIVE red, UPCOMING indigo, ENDED grey); CountdownBoxes (`remainingMs`; days hidden at 0;
    tabular nums); PhaseLabel and ClockPanel (`size` card 30 px | live 60 px, `remainingMs`, `phaseKind`, `resetS`:
    white/paper with indigo digits, red with white digits for `FINAL` and `LAST` only, the word from the kind, never
    the index); DropCard (`variant` live | upcoming | joined, CTA label and href passed in, whole card → detail);
    MiniDropCard (`stateLine`); PrizeCard (thumb, name, "Prize worth", optional code + "Details ›"; the live room,
    the waiting room, You're in).
  - **Feedback:** Sheet (header with thumbnail, title, close ×; overlay token; focus trap, Escape, focus return; grab
    handle); Toast and the ToastHost (top, `role="status"`, 4 s); Banner (info | warn | error | offline, `action?`);
    EmptyState; Skeleton (no animation under reduced motion).
  - **Lists and people:** RowLink + RowGroup; SupportRow ("Problem with this drop?": copies the code it is given,
    then opens `/help`; Detail and the result); Avatar (initial on a palette colour hashed from the nickname);
    MaskedPhone (`phoneMask | null` → the mask through `shownMask`, else "Verified · number hidden"); FilterChips (36 px
    pill, 48 px hit area, `aria-pressed`); SearchField; TextField; PhoneField (`+251` cell, clear ×, error ring);
    ChecklistCard (title, rows that are done ✓, to do or amber, each with an optional sub-line and link; an optional
    fold toggle and footer action), in the kit because Home's Get started (F26, lane A) and the waiting room's Get
    ready (F29, lane B) both use it.
  - **Rebuilt from V1:** Button, Sheet, Toast, Banner, BottomNav, DropCard, Avatar, ClockCapsule → ClockPanel,
    StartCountdown → CountdownBoxes, PhaseBadge/PhaseBar → PhaseLabel, SettingsRow → RowLink, ActionBar →
    StickyActionBar. **Reused as they are:** `use-tap-latch`, `useNow`, `use-reduced-motion`, `haptics`,
    `phone-mask`, ProductPhoto, `noBreak`, `cx`, icons, States (G1–G7), Switch, Checkbox, Tabs.
- **Dates:** `packages/core-ts/src/ethiopian-date.ts` (pure Gregorian → Ethiopian conversion) and a `dateLine` format
  in `packages/i18n/src/format.ts`: relative word (Today · Tomorrow · Yesterday, else the date) + 12-hour time, and
  the Ethiopian date when asked ("Hidar 17, 2019 E.C." / "ኅዳር 17 ቀን 2019 ዓ.ም."), in Addis time, "now" passed in
  from the server-offset clock. Detail, the join sheet, the waiting room and the result use it.
- **Copy:** the kit's own strings (phase words included) in `common`, which the root loads on every route; `dropCard`
  filled whole here (every sample value a slot, "Last call" added) and only read by F26/F27, whose pages add it with
  `WithMessages`.
- **The shell** (`apps/miniapp/src/shell/app-shell.tsx`, F21's `<AppShell>` slot): AppHeader + BottomNav on `/`,
  `/drops`, `/winners`, `/me` (Drops and Winners titled, Home the logo); no chrome elsewhere, where the screen places
  its own BackBar. F21's slot in `providers.tsx` already renders `<AppShell>`, so F24 doesn't edit `providers.tsx`.
  Bell count from `Me.unreadNotifications` (hidden when absent), balance from the wallet query, both only with a
  session (signed out: the logo alone). The V1 Home and Settings stop rendering their own BottomNav.
- **zustand** (v5) in the mini-app, per ADR-F11: `src/state/toasts.ts` (push, dismiss, auto-hide) and
  `src/state/device-prefs.ts` (`sound`, `hideBalance`; persisted) over `src/state/storage.ts`, the never-throwing,
  versioned wrapper (`drop.devicePrefs.v1`, shape-checked on read, defaults on any failure).
- **G3's "Wi-Fi"** stays whole when the offline line wraps (F04f A13): a non-breaking hyphen in `states.offBody`, en
  and am; `welcome` and `claim` get the same when F33 and F32 rewrite their copy.
- **Moved checks (plan §5):** the BottomNav real-browser checks (fixed slots, `aria-current`) run on the 4-tab shell.

Out (do not build here):
- One-feature components (plan §3: ProfileCard, SmartButton, NotificationRow, ShareCard, OtpInput, LeaderBlock,
  CostCard, BidButton) — their screen tasks build them in `features/<area>/components/`.
- `/config` and `useConfig()` (F25). WalletChip's `low` is wired by F26 from `defaultDrop.entryFeeSantim`.
- Deleting V1 components or exports (F36); the Me toggles that write the prefs (F30).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Every kit component has `packages/ui/src/kit/<name>/<Name>.test.tsx` with one case per state listed above
   (Button: each variant × default, loading, disabled; Banner: each tone with and without an action; DropCard: each
   variant; StatusPill: each kind; ChecklistCard: each row state, folded and open, with and without its footer
   action).
2. ClockPanel: for each of WARMUP, HEATING, HOT, FINAL, LAST in both sizes, the panel is red only for FINAL and LAST,
   the label is the kind's word (LAST = "Last call") with "resets to m:ss" from `resetS`, and digits are tabular
   (`ClockPanel.test.tsx`).
3. MaskedPhone renders the API's mask only, "Verified · number hidden" for null, and hides a value with more digits
   than a mask keeps (`MaskedPhone.test.tsx`, security-reviewer).
4. Avatar's colour is the same for the same nickname and spreads over the palette (`Avatar.test.tsx`).
5. Sheet traps focus, closes on Escape and on ×, and returns focus to its opener (`Sheet.test.tsx`).
6. `ethiopian-date.test.ts`: 2026-11-26 → Hidar 17, 2019; 2026-09-11 → Meskerem 1, 2019; 2027-09-11 → Pagume 6, 2019
   (a leap year); `dateLine` gives Today/Tomorrow/Yesterday against the given "now" in Addis time, not the phone's zone.
7. Stores: `toasts.test.ts` (push, 4 s auto-hide with fake timers, dismiss); `device-prefs.test.ts` (defaults, a
   saved value restored, a throwing storage, a v0 or malformed value → defaults, never a throw), each reset with
   `getInitialState()`.
8. `e2e/shell.spec.ts`: each tab route shows one AppHeader and one BottomNav with `aria-current` on its own tab, in
   fixed slots, fully on screen; `/drop?code=` shows neither; `checkScreen()` passes and writes the screenshots at
   360×800 in en and am for `/`, `/drops`, `/winners`, `/me`.
9. G3 at 360×800 in en and am shows "Wi‑Fi" on one line (`checkScreen()` screenshot; a messages test finds no plain
   "Wi-Fi" in `common` or `states`).
10. `pnpm size` before and after in `report.md`: first load per route, zustand's share (≈ 1 KB), no route over 290 KB.

## Notes
- **The owner, 26 Nov 2026 (plan §2 speed-up):** F20f is dropped, so F24 writes the BottomNav real-browser checks
  (fixed slots, `aria-current`) itself in `e2e/shell.spec.ts`, on the 4-tab shell. One task, no 2-hour split.
- The separate `@drop/ui/kit` entry is decided here (25 Nov 2026) so V1 screens keep compiling until their tasks
  delete them; plan §3's barrel rule covers both entries.
- "Tonight" on the boards is shown as "Today" until the owner asks for a fourth word.
- "Last call" in Amharic is new copy: draft it in en + am in `common` and list it for the owner's copy review.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from docs/v2/money-copy.md (pending lines don't ship).
