# F03c — plan

Branch `task/F03c-nav-cards-states` (from `main` at `e0daa23`).

**Plan gate (21 Nov 2026): approved** as written — Q1: G6 drops the duration (no contract request); Q2: G4's retry
reads "Try again · ETB 100" (`states.pfRetry`); Q3: contract drift (0.1.1 → 0.2.0) left for its own
`contracts: sync` PR; Q4: the copy drafts as listed.

## Understanding

F03c finishes the design-system kit that Home, Wallet, Claim and every edge state are composed from, so F04, F07,
F09 and F10 wire data into tested parts instead of styling screens. It adds the segmented `Tabs` (WAI-ARIA tabs,
arrow keys), the floating `BottomNav` (links injected, so `packages/ui` never imports Next), the `DropCard` with its
price on the button, `LedgerRow` with signed amounts, the claim `Stepper`, and one `States` component that renders
G1–G7 with every button as a callback. Like F03a, everything is presentational: props in, amounts in santim
formatted with `useFormatEtb()` at render, fixed copy from `packages/i18n`, every state a Storybook story checked
by the F03a harness (axe, 48 px targets, Amharic text, 360 px) in am and en. G6 is the one component with a
running time: it counts down to `breakUntil` through core-ts and the shared `useNow` ticker.

## Doc conflicts and decisions

**To answer at the gate:**

- **Q1 — G6 "{duration}" (spec note).** `states.breakBody` is "You chose a {duration} break…", but `/me` (0.1.1
  and drop-backend's 0.2.0) carries only `breakUntil`, not the break's length; in 0.2.0 `breakUntil` also covers
  the 6-month self-exclusion, and §6 sends `EXCLUDED` (set by operations, not chosen) to G6 too, where "You chose"
  is wrong. **Proposal:** G6's body drops the duration — en "You can't join or bid until your break ends.", am
  "እረፍትዎ እስኪያልቅ መቀላቀልም መጫረትም አይችሉም።" (the existing Amharic sentence's second half) — and the countdown
  below it says how long is left. Alternative: a `/contract-request` for the break's kind on `/me`, keeping the
  design sentence (G6 then needs it as a prop).
- **Q2 — G4 "Try again" vs rule 7.** G4's retry starts the telebirr payment again: a chargeable action, so rule 7
  wants its amount on the button; the design's button is "Try again" (the amount sits in the "Top-up ETB 100" row
  above it). **Proposal:** "Try again · ETB 100" — new key `states.pfRetry` "Try again · {amount}" / "እንደገና
  ይሞክሩ · {amount}" (the existing translated words). Alternative: keep "Try again" as designed.
- **Q3 — Contract drift.** `contracts/` is 0.1.1; drop-backend is at 0.2.0 (`openapi.yaml`). F03c calls no API
  (`touches_api: false`); none of its props depends on 0.2.0's changes. **Proposal:** leave it for its own
  `contracts: sync 0.2.0` PR, as F03a did.
- **Q4 — New copy (drafts for the native copywriter, listed in `packages/i18n/README.md`).** None is about money
  except `states.pfRetry` (Q2):

  | Key | en | am (draft) | Why |
  | --- | --- | --- | --- |
  | `home.joinedBtn` | Joined | ተቀላቅለዋል | DropCard's "Joined" button (spec note; `detail.joinedLabel` is the stat label) |
  | `states.closedTitle` | Joining has closed | መቀላቀል ተዘግቷል | G5's title (spec note); the am is `closedBody`'s first sentence |
  | `states.breakBody` | You can't join or bid until your break ends. | እረፍትዎ እስኪያልቅ መቀላቀልም መጫረትም አይችሉም። | replaces the `{duration}` text (Q1) |
  | `states.breakEnds` | Your break ends in | እረፍትዎ የሚያበቃው በ | G6's countdown label |
  | `states.breakLeft` | `{days, plural, =0 {{clock}} one {# day · {clock}} other {# days · {clock}}}` | `{days, plural, =0 {{clock}} other {# ቀን · {clock}}}` | G6's countdown, days for long breaks (decision 12) |
  | `states.pfRetry` | Try again · {amount} | እንደገና ይሞክሩ · {amount} | Q2 |
  | `common.stepDone` | Done | ተጠናቋል | Stepper: what a done step is, read to screen readers |
  | `wallet.credit` | +{amount} | +{amount} | LedgerRow's credit sign (added in Phase 2, decision 5) |

  And `home.joined` becomes `{count, number} joined` / `{count, number} ተቀላቅለዋል`, so the card reads "2,140
  joined" (plain `{count}` prints `2140`).

**Settled by a higher source or by precedent (no question):**

- **No frames exported** (`docs/design/frames/` is missing). As approved for F03a (F03 plan, C1): build from
  design-spec §2–§4, list every value chosen without the frames under Deviations in report.md, and `design-match`
  re-checks once DesignSystem, DesignSystem2 and States are exported.
- design-spec §8.5: entry 0 → "Join · Free" on the card (`home.joinFree`), never "ETB 0".
- §8.4 / rule 9: G7 shows the phone string it is given and nothing else; the caller passes the user's **own
  masked** number (`maskMsisdn(contactPhone)` or `/me` `phoneMasked`) — G7 is not E1/E2, so never a full number.
- TDD §9's `/drop/:id` routes and Preact are superseded (ADR-F01); TDD §9's status colours by design-spec §2 (F03
  plan, C2).

**Decisions and assumptions:**

1. **`Tabs({ label, items, value, onChange, children })`** — `role="tablist"` (named by `label`), one
   `role="tab"` per item with `aria-selected` and `aria-controls`, roving `tabIndex` (only the selected tab is in
   the Tab order), ←/→ wrap, Home/End; **automatic activation** (an arrow selects, as a segmented control does —
   the panel shows G1 while its list loads). One `role="tabpanel"` holds `children`, labelled by the selected tab.
   Look: `bg-surface` track, selected tab white with indigo bold text, others `text-text-2`; each tab ≥ 48 px.
2. **`BottomNav({ current, hrefs, Link? })`** — the three fixed items (Drops · Wallet · Settings, `common.nav.*`)
   with icons; `hrefs` and `Link` come from the app (`Link` defaults to `<a>`; the mini-app passes `next/link`), so
   `packages/ui` knows no routes and imports no Next. Floating: fixed, 16 px from the sides, above the safe area,
   white, rounded, `shadow-sheet`. **Active = indigo pill with icon + label** (`aria-current="page"`); the others
   show the icon only, with the label as their accessible name (design-spec §3 "active = indigo pill with label";
   recorded under Deviations until the board is exported). Every item ≥ 48 × 48.
3. **`DropCard({ name, imageUrl, badge, live?, joinedCount, entryFeeSantim, action, onAction, busy? })`** — image
   well (`bg-surface`, plain `<img alt="">`, `loading="lazy"`: the name is right below it) with the time badge on
   it (`badge` is the caller's node — "Starts 8:00 PM" or a live clock is F04's; `live` adds the red dot), the name
   (`text-title`), "2,140 joined", and one `md` button: `action: "join"` → "Join · ETB 10" from `entryFeeSantim`,
   or "Join · Free" when it is 0; `"enter"` → "Enter live"; `"joined"` → "Joined" with a check, still a button
   (the caller sends it to the waiting room). Join and enter are `primary`; joined is the new `secondary` look.
4. **`Button` gets `variant="secondary"`** (`bg-surface`, indigo text) for "Joined": the one addition to an F03a
   component, with its own story and coverage row.
5. **`LedgerRow({ label, amountSantim, meta? })`** renders an `<li>` (the caller's `<ul>`): the API's localised
   `label` (`LedgerEntry.label`), an optional `meta` line (the caller's formatted time, `text-micro`), and the
   signed amount — `formatEtb` already prints `−ETB 8` for a debit; a credit reads `+ETB 100` through the new
   message `wallet.credit` "+{amount}" (core-ts README: "a credit's '+' goes in the message, for an amount > 0") in
   the `leading` green; 0 prints `ETB 0`.
6. **`Stepper({ steps, current })`** — an `<ol>`; steps before `current` are done (mint check, an sr-only "Done"
   from `common.stepDone`), `current` gets `aria-current="step"` and the indigo marker, the rest are to do (grey
   number). `current = steps.length` means all done (E3 delivered). Labels and optional detail lines are props.
7. **`States`** is one component with a `state` discriminant, each variant with only its own props, every button a
   callback, every async one with its `…Busy` flag (rule 2: the button locks until the server answers):
   - `loading` (G1): `count` card skeletons shaped like `DropCard`; the shimmer is `motion-safe:animate-pulse`
     (still under reduced motion); the wrapper is `aria-busy`; `slow` shows `states.loadingSlow` inside an
     always-mounted polite `status` region (the caller decides when the network is slow).
   - `empty` (G2): `onAlerts` "Turn on drop alerts" (`alertsBusy`; omitted → no button, e.g. alerts already on),
     `onPractice` "Try a practice drop" (text button).
   - `offline` (G3): `onRetry` "Try again" (`retryBusy`). Copy never says "you weren't charged".
   - `paymentFailed` (G4): a `Sheet` (`open`, `onClose`), danger icon, "Payment didn't go through", the body, a
     summary row "Top-up · ETB 100" from `amountSantim`, `onRetry` "Try again · ETB 100" (Q2; `retryBusy` also
     keeps the sheet from closing), `onChangeAmount` "Change amount".
   - `joinClosed` (G5): `states.closedTitle` (Q4), the body, `onWatch` "Watch live", `onUpcoming` "See upcoming
     drops".
   - `onBreak` (G6): `breakUntil` (ISO, from `/me` or the `ON_BREAK` problem), `serverOffsetMs` (required — 0 only
     where no time sync runs), optional `onLimits` "See my limits"; decision 12 for the countdown.
   - `unreachable` (G7): `phoneMasked` (decision 13), `onCallAgain` "Call me again" (`callBusy`), `onChangePhone`
     "Change phone number".
   Layout: icon in a 64 px circle, `text-title` title, `text-body` `text-text-2` body, then the buttons (one
   `primary` `lg`, one `text`); G4 is the same inside the sheet.
8. **Icons added** (drawn, like F03a's — Deviations): `DropsIcon` (parcel), `SettingsIcon`, `ClockIcon`,
   `BellIcon`, `LockIcon`, `PauseIcon`, `PhoneMissedIcon`, `AlertIcon`. All `aria-hidden`, `currentColor`.
9. **Story names follow the frames**: `DesignSystem/States` › `G1Loading`, `G1Slow`, `G2Empty`, `G3Offline`,
   `G4PaymentFailed`, `G4Retrying`, `G5JoinClosed`, `G6OnBreak`, `G6OnBreakDays`, `G7Unreachable`; the coverage
   table's `STATE` checks assert each one's DOM (busy flags, `aria-current`, `aria-selected`, the dialog).
10. **Images in packages/ui**: a plain `<img>` (no `next/image` in a package; the mini-app is
    `images.unoptimized`). Stories use an inline SVG data URI — no network in Storybook or the tests. If
    `@next/next/no-img-element` fires on `packages/ui`, it is turned off for `packages/ui/**` in
    `packages/config/eslint.mjs` with that reason (not an `eslint-disable`).
11. **Numbers in copy**: `home.joined` uses `{count, number}` (grouping per locale: `2,140`).
12. **G6 countdown**: `remainingMs({ deadlineMs: Date.parse(breakUntil), clientNowMs: useNow(1000),
    serverOffsetMs })` from core-ts, then a new core-ts **`countdownParts(ms) → { days, clock }`**: whole days and
    the rest as `h:mm:ss` (hours always shown when there are days, so "6 days · 5:00:00" never reads as five
    minutes), rounding up like `formatCountdown` (`0:00` only at the end), unit-tested in `clock.test.ts`. A
    7-day break reads "6 days · 23:59:59", the last day "23:59:59", the last hour "59:59". `useNow(1000)`: the
    shared ticker at one second (a seconds display; 250 ms is the live clock's). `role="timer"`,
    `aria-live="off"`. At 0 it shows `0:00`; ending the break is the caller's (`/me` again).
13. **G7's number**: the prop is `phoneMasked: string`, shown exactly as given inside `states.urBody`; its spaces
    become no-break spaces so the number never splits across lines at 360 px. `packages/ui` never masks or
    validates a number itself.
14. **Merge with F02c** (`task/F02c-welcome-consent`, verified, not merged): it also adds exports to
    `packages/ui/src/index.ts`, rows to `COVERAGE` and keys to the messages. Whichever branch merges second resolves
    those (additive, no overlap in behaviour).

## Design

No API, no live socket, no idempotency keys, no query keys and no error codes are handled in F03c: `packages/ui`
is presentational (lint bans fetch and data libraries there). Where the screens will plug these in:

- **Error code → state** (design-spec §6, used by F04/F07/F09/F10): network → `offline` (G3); `JOIN_CLOSED` →
  `joinClosed` (G5); `ON_BREAK` / `EXCLUDED` → `onBreak` with `breakUntil` (G6); telebirr `FAILED` →
  `paymentFailed` (G4); claim `UNREACHABLE` → `unreachable` (G7); loading → `loading` (G1); an empty list →
  `empty` (G2).
- **ETB amounts shown** (all from santim props, `useFormatEtb()` at render): `DropCard` "Join · {fee}" ←
  `entryFeeSantim` (0 → "Join · Free"); `LedgerRow` ← `amountSantim` (signed); G4 row and retry button ←
  `amountSantim`. Stories pass sample santim (1000, −800, 10000).
- **Time**: only G6 — core-ts `remainingMs` + `countdownParts`, `useNow(1000)`, `serverOffsetMs` from the caller.
- **i18n keys** — new: `home.joinedBtn`, `states.closedTitle`, `states.breakEnds`, `states.breakLeft`,
  `states.pfRetry`, `common.stepDone`, `wallet.credit`; changed: `home.joined` (`{count, number}`), `states.breakBody` (no
  `{duration}`, Q1). Used: `home.tabs.*`, `home.join`, `home.joinFree`, `home.enter`, `common.nav.*`,
  `common.tryAgain`, `states.*` (incl. `states.callAgain`), `claim.editPhone`, `live.dailyLink`, `claim.s1–s3` (stories).

## Screens and states

Frames DesignSystem, DesignSystem2 and States (G1–G7) — not exported; checked against design-spec §3–§4. Each row
is reached by its story (`designsystem-<component>--<state>`); screenshot
`e2e/screenshots/DesignSystem-<component>-<state>-{am,en}.png` (360 × 800, `pnpm screens --grep DesignSystem`).

| Frame | Component / sheet | State | Story id | Screenshot |
| --- | --- | --- | --- | --- |
| DesignSystem | Tabs | Live now selected | `designsystem-tabs--live` | `DesignSystem-tabs-live` |
| DesignSystem | Tabs | Results selected | `--results` | `DesignSystem-tabs-results` |
| DesignSystem | BottomNav | Drops active | `designsystem-bottomnav--drops` | `DesignSystem-bottomnav-drops` |
| DesignSystem | BottomNav | Wallet active | `--wallet` | `DesignSystem-bottomnav-wallet` |
| DesignSystem | BottomNav | Settings active | `--settings` | `DesignSystem-bottomnav-settings` |
| DesignSystem | DropCard | join "Join · ETB 10" | `designsystem-dropcard--join` | `DesignSystem-dropcard-join` |
| DesignSystem | DropCard | free "Join · Free" | `--join-free` | `DesignSystem-dropcard-join-free` |
| DesignSystem | DropCard | live "Enter live" | `--enter` | `DesignSystem-dropcard-enter` |
| DesignSystem | DropCard | joined | `--joined` | `DesignSystem-dropcard-joined` |
| DesignSystem | DropCard | joining (busy) | `--busy` | `DesignSystem-dropcard-busy` |
| DesignSystem | LedgerRow | history (bid −ETB 8, entry −ETB 10, top-up +ETB 100) | `designsystem-ledgerrow--history` | `DesignSystem-ledgerrow-history` |
| DesignSystem | Stepper | E2 (first step current) | `designsystem-stepper--first` | `DesignSystem-stepper-first` |
| DesignSystem | Stepper | E3 (one done, one current, one to do) | `--middle` | `DesignSystem-stepper-middle` |
| DesignSystem | Stepper | all done | `--done` | `DesignSystem-stepper-done` |
| DesignSystem | Button | secondary | `designsystem-button--secondary` | `DesignSystem-button-secondary` |
| States | G1 | loading skeleton | `designsystem-states--g-1-loading` | `DesignSystem-states-g-1-loading` |
| States | G1 | slow network note | `--g-1-slow` | `DesignSystem-states-g-1-slow` |
| States | G2 | empty | `--g-2-empty` | `DesignSystem-states-g-2-empty` |
| States | G3 | offline | `--g-3-offline` | `DesignSystem-states-g-3-offline` |
| States | G4 | payment failed (sheet) | `--g-4-payment-failed` | `DesignSystem-states-g-4-payment-failed` |
| States | G4 | retrying (busy, can't close) | `--g-4-retrying` | `DesignSystem-states-g-4-retrying` |
| States | G5 | joining closed | `--g-5-join-closed` | `DesignSystem-states-g-5-join-closed` |
| States | G6 | on a break, under a day | `--g-6-on-break` | `DesignSystem-states-g-6-on-break` |
| States | G6 | on a break, days left | `--g-6-on-break-days` | `DesignSystem-states-g-6-on-break-days` |
| States | G7 | couldn't reach you | `--g-7-unreachable` | `DesignSystem-states-g-7-unreachable` |

(Story ids come from the export names; the exact ids are checked against `storybook-static/index.json` in Phase 2
and this table corrected if Storybook spells them differently.)

## Files

| File | Why |
| --- | --- |
| `packages/ui/src/tabs/Tabs.tsx` + `.stories.tsx` + `.test.tsx` | new: segmented WAI-ARIA tabs |
| `packages/ui/src/bottom-nav/BottomNav.tsx` + `.stories.tsx` + `.test.tsx` | new: floating nav, injected links |
| `packages/ui/src/drop-card/DropCard.tsx` + `.stories.tsx` + `.test.tsx` | new: the drop card |
| `packages/ui/src/ledger-row/LedgerRow.tsx` + `.stories.tsx` + `.test.tsx` | new: wallet history row |
| `packages/ui/src/stepper/Stepper.tsx` + `.stories.tsx` + `.test.tsx` | new: claim steps |
| `packages/ui/src/states/States.tsx` + `.stories.tsx` + `.test.tsx` + `.render.test.tsx` | new: G1–G7 (the render test added in review: a G6 tick re-renders only the countdown) |
| `packages/ui/src/button/Button.tsx`, `Button.stories.tsx`, `Button.test.tsx` | `secondary` variant + story + test; `describedBy` (review A6) |
| `packages/ui/src/sheet/Sheet.tsx`, `Sheet.test.tsx` | review A1: the primary's `busyLabel` passes to its button (G4's retry is announced) |
| `packages/ui/src/icons.tsx` | the new icons (decision 8) |
| `packages/ui/src/index.ts` | exports |
| `packages/ui/src/stories.test.tsx` | `COVERAGE` and `STATE` rows for the new components |
| `packages/ui/README.md` | the new components |
| `packages/core-ts/src/clock.ts`, `clock.test.ts`, `index.ts`, `index.test.ts`, `README.md` | `countdownParts` (decision 12) |
| `packages/i18n/src/messages/en.json`, `am.json` | the keys in Q4 / Design |
| `packages/i18n/README.md` | the new drafts for the copywriter |
| `scripts/check-i18n.mjs`, `check-i18n.test.mjs` | added in Phase 2: a message with no words (only a sign and placeholders, `wallet.credit` "+{amount}") needs no Amharic; words outside placeholders still do |
| `e2e/stories.spec.ts` | G1's shimmer under reduced motion; Tabs' arrow keys and the floating BottomNav fully on screen (and current) in Chromium |
| `packages/config/eslint.mjs` | only if `no-img-element` fires on `packages/ui` (decision 10) |
| `.claude/skills/frontend-patterns/SKILL.md` | "Strings, tokens, layout": compose from the new parts and `States` (asks first) |
| `docs/tasks/F03c/spec.md`, `docs/tasks/README.md` | status |
| `docs/tasks/F04/spec.md`, `F07/spec.md`, `F09/spec.md`, `F10/spec.md` | review notes for the screens that wire these parts |
| `docs/tasks/F03c/plan.md`, `report.md` | this plan; the report |

## Acceptance criteria → tests

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 every state, am + en | `packages/ui/src/stories.test.tsx` › "every state in the coverage table has a story" + "<title> › <story> renders in am / en" (+ `STATE` checks) | a missing story, a render error, a `TODO(am)` on screen or a story whose DOM isn't its state fails |
| 1 screenshots | `e2e/story-screens.spec.ts` → the PNGs in the Screens table | looked at against design-spec §3–§4 (report › Screens) |
| 2 axe | `e2e/stories.spec.ts` › "<title> › <story> in <locale>" › "no axe violations" | WCAG 2.2 A/AA in Chromium, every new story |
| 3 targets, Amharic | same test › "touch targets are at least 48 × 48 px" / "Amharic text is at least 13 px…" / "nothing is wider than the 360 px screen" | tabs, nav links, card and state buttons; every Ethiopic text node |
| 4 DropCard | `DropCard.test.tsx` › "join shows the entry fee from santim: Join · ETB 10" / "an entry of 0 is Join · Free, never ETB 0" / "enter and joined call onAction; busy locks the button" | exact strings from `entryFeeSantim` |
| 4 LedgerRow | `LedgerRow.test.tsx` › "a debit reads −ETB 8 and a credit +ETB 100" / "cents and grouping come from formatEtb" | exact strings from signed santim |
| 4 G4 amount | `States.test.tsx` › "G4 shows the top-up amount in its row and on the retry button" | `ETB 100` from 10000 santim |
| 4 G6 countdown | `States.test.tsx` › "G6 counts down to breakUntil in server time" / "G6 shows days for a long break" / "two G6 countdowns share one interval"; `clock.test.ts` › "countdownParts …" | fake timers, a fixed offset; `vi.getTimerCount()`; exact `days`/`clock` per case |
| 5 G7 phone | `States.test.tsx` › "G7 shows the phone string it is given and no other number" | the body is the message with exactly that string; no other digit run on screen |
| Tabs | `Tabs.test.tsx` › "arrow keys, Home and End move and select; only the selected tab is tabbable" / "the panel is labelled by the selected tab"; `e2e/stories.spec.ts` › "Tabs follow the arrow keys in <locale>" | `aria-selected`, `tabIndex`, focus, `onChange` |
| BottomNav | `BottomNav.test.tsx` › "the current item is aria-current=page with its label shown; the others are named links" / "links come from the app…"; `e2e/stories.spec.ts` › "BottomNav floats fully on screen in <locale>" | injected `Link` receives the hrefs; every link inside 360 × 800 |
| Stepper | `Stepper.test.tsx` › "done steps say Done, the current step is aria-current=step" | |
| States buttons | `States.test.tsx` › one test per state: each button calls its callback; busy flags lock it; G4 can't close while retrying; G1 is `aria-busy` and announces the slow note | |
| reduced motion | `e2e/stories.spec.ts` › "G1 skeleton shimmer with prefers-reduced-motion: no-preference / reduce" | `animation-name` in Chromium |

## Risks

- **Money:** DropCard's fee, LedgerRow's signed amounts and G4's amount come from santim props through
  `useFormatEtb()` only; no amount literal in `packages/ui`; "Join · Free" for 0 (§8.5); tests assert exact
  strings. G4's retry carries its amount (Q2). `money-reviewer` (`touches_money`).
- **Live/clock:** G6 is the only timer: core-ts `remainingMs` + the new `countdownParts`, the shared `useNow`, no
  `setInterval` of its own, offset from the caller. A phone with a wrong clock shows a wrong countdown when the
  caller passes 0 — F10 must pass a real server offset outside the live room (follow-up). `live-clock-reviewer`
  runs (core-ts clock code).
- **Privacy/security:** G7 renders only `phoneMasked` from its caller; `packages/ui` never masks or sees a full
  number. No storage, no network, no `dangerouslySetInnerHTML`; `BottomNav` hrefs come from the app, never from
  data. `security-reviewer` (`touches_security`).
- **Accessibility:** APG tabs pattern; nav `aria-current`; Stepper `aria-current="step"`; G1 `aria-busy` + an
  always-mounted status region; G6 `role="timer"`; reduced motion; contrast pairs from F03a's rules (`offline`
  never as text). axe in Chromium on every story.
- **Bundle:** no app imports the new parts yet; `sideEffects` keeps them out of the JS. The CSS grows a little
  (Tailwind scans `packages/ui/src`). Last figure from F03a's report; `pnpm size` records the new one.
- **Size of the PR:** ~1,600 changed lines with tests and stories, all one area (the rest of the F03 kit), so no
  further split.

## Out of scope

The screens that use these parts (F04 Home/G1–G3/G5, F07 G4, F09 Stepper/G7, F10 Wallet/G6); the card's live
clock (the caller's `badge`); a results-tab card with the winner; the recent-winners strip; G6 copy for an
operations exclusion or the 6-month self-exclusion (F10, with the 0.2.0 contract); calling back when a break ends;
exporting the frames; visual-regression baselines.
