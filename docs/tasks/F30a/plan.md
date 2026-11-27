# F30a — plan (Me and the language sheet)

**Auto-approved** (chain mode, lane A, 27 Nov 2026). F30 split at its plan gate (the lead's scope: L, ~6 h, past the
~4 h rule): F30a here, F30b (handle sheet + My drops) after F23b merges. Board notes: `docs/tasks/F30/boards.md`.

## Understanding
The Me tab replaces V1's Settings. A signed-in player sees who they are (handle, their own masked number, how they
were verified, balance and stats), at most one smart button for the most urgent thing, and every account setting:
three switches that save to `/me/preferences` (server value shown, locked while saving, revert + toast on failure),
the language sheet that switches at once and saves, and links to My drops, wins, notifications, wallet, transactions,
How it works, Fairness and Help. `/settings` and its feature go; its subpages stay for F34 and point back to `/me`.

## Doc conflicts and decisions
- **D1 Smart button, phase 1** (spec vs money-copy §7): the owner approved `meSmartButton.demoLow` (→ Help &
  support) and `meSmartButton.find` (→ Drops) on 27 Nov as phase-1 priorities 3 and 4, after the spec was written.
  The newer owner decision wins: **claim > live outbid > demo low > find a drop**; top-up (handoff 3/4) only with
  `flags.topup` on and an approved line (none yet, so never). **Demo low's trigger** is the owner's existing "low"
  rule (27 Nov, F26a `cheapest-fee.ts`): the balance can't cover the cheapest open drop's entry fee
  (`isBalanceLow(wallet.balanceSantim, cheapestOpenFeeSantim(...))`); no open drop loaded → not low → find. Never
  `config.defaultDrop` (the owner) and never "ETB 10" (§2.13). Not a new product rule, so not asked.
- **D2 Claim colour:** the boards draw it mint; design-spec §2.17 (O41) follows 05-design-system: yellow-accented.
  Built as yellow tint `--c-yellow-tint` with `--c-yellow-text` (the winners pair, ≈ 4.9:1), trophy icon. Live outbid
  mint (board); demo low and find indigo (the board's 3/4 look), icons chat bubble (help) and drop (Drops tab).
- **D3 Verification:** `SMS` → `me.verification` "Verified by SMS" (approved); `TELEBIRR_KYC` → "Verified with
  telebirr" (`me.verified`, money-copy `hidden`, phase 2) only with `flags.telebirrLogin` on, else the SMS line is
  wrong too, so **no line**; field absent → no line.
- **D4 B22 fields absent** (live mode at 0.13.5): own mask falls back to `phoneMasked` (spec); `stats` absent → the
  Drops joined and Wins tiles are not drawn (Balance stays: `GET /wallet`); `pendingClaim` absent → no claim button,
  no My wins badge or sub; `unreadNotifications` absent → no badge.
- **D5 Switches** (spec vs board): the board draws chevron rows to V1 Settings; the spec's switches win (the board's
  target is deleted). Rows: icon tile + title + switch (V1 `Switch` look is V1; built in `features/me` on the row's
  layout, `role="switch"`, 48 px). Drop alerts = `newDropAlerts`; Show my phone = `showMaskedPhone` (sub = the
  board's example "Masked, e.g. +251 9•• ••• •42", a fixed sample, not the user's digits); Sound effects = F24's
  device-prefs `sound` (local, no PATCH). The board's state subs ("On · in the app and by SMS", "On") are dropped: the
  switch shows the state, and "by SMS" isn't what `newDropAlerts` promises.
- **D6 Language sheet:** kit `Sheet` (22 px title, as every V2 sheet; the board's 19 px) with the sub as its first
  line; a radiogroup (roving focus, ←/→/↑/↓, Home/End) with English and አማርኛ; Afaan Oromoo, ትግርኛ, Soomaali disabled
  with "Coming soon" (names in `--c-disabled-text`, not the board's muted grey under 4.5:1). Order as the board (am
  first). `?sheet=language` (router replace), Back/close/Escape removes it. The change is **immediate** (spec AC4;
  the locale isn't server state that money or the live room reads): store first, then `PATCH preferences.locale`; a
  failure keeps the choice and toasts. LocaleSync's after-consent send keeps its revert (its own `onError`).
- **D7 How it works** → `/how-it-works` (spec; the board's V2Story is F35's); sub `me.howSub` "3 short stories" is the
  story's, so the row takes no sub until F35.
- **D8 Hidden rows:** Play safe (`flags.saferPlay` off); Practice until `/practice` has a `headingKey` (F35); the
  Wallet row reads "Wallet" (`common` nav label) with `me.walletSub` (phase 1, approved) while `flags.topup` is off.
- **D9 Demo money:** `money.demo` "Demo money" labels the Balance tile while `/config` says the money is demo; `money.demoNote`
  shows under the stats row (the PM: "shown under the balance"). The demo signal is `config.money.demo` ("The balance is demo money
  (phase 1)", contract).
- **D10 Log out → F33:** the session has no sign-out (`lib/session.ts`, F33's file); a button that can't sign out is
  worse than none. Log out and its note come with F33 (follow-up). Not asked: the spec says "F33 puts POST
  /auth/logout behind it", and F33 owns the session.
- **D11 Footer:** "DROP · Terms · Privacy"; Terms/Privacy from `config.consent.termsUrl`/`privacyUrl`, opened only if
  `https:` (else plain text). No app version exists to show (no `version` field, nothing in next.config): the board's
  "v0.2" literal is dropped (follow-up).
- **D12 The ✎ edit button** comes with the handle sheet (F30b).
- **D13 Wins tile:** "Win" with 1; en ICU plural "Wins" otherwise; am "ድል" in both branches (no drafted Amharic).
- **D14 Outbid row's clock:** F26's followed-drop clock (`features/drops/live-clock.tsx`, `LiveSlotsProvider`, import
  only), never a REST snapshot (spec S5 of the scope). The row comes from `GET /me/drops?tab=active` (LIVE,
  `bidsUsed > 0`, `!isLeader`); a socket `closed` invalidates.
- **D15 Files outside F30's owns** (lead S4), now in F30a's spec: routes.ts and page-messages.ts rows, app-shell.test,
  e2e/settings.*, `v1-files.txt`, and the back links of how/limits/fairness (one line each; F34's files).

## Design
- Data (all existing): `meQuery` (`/me`), `walletQuery` (`GET /wallet`), `myDropsQuery(api, "active")` (the smart
  button), F26's `useCheapestOpenFee` (demo low), `configQuery` (flags, consent URLs). Invalidate `queryKeys.me` after
  every PATCH (never patch).
- `features/me/smart-button.ts` (pure): `smartButton({ me, activeRows, balanceSantim, cheapestFee, flags })` →
  `{ kind: "claim" | "outbid" | "demoLow" | "find", … } | null`.
- `features/me/use-save-preference.ts` (moved from settings): per switch, one Idempotency-Key per tap, locked until
  `/me` re-reads; failure → toast + the server's value (it never changed). Backlog F10a Q4/Q5: one failure per switch.
- `features/me/components/`: `profile-card.tsx`, `smart-button-link.tsx`, `switch-row.tsx`, `language-sheet.tsx`,
  `me-icons.tsx` (the board's ticket, receipt, globe, people, speaker, chat, drop paths).
- `features/me/me-screen.tsx`: AppHeader from the shell; ProfileCard; groups (kit RowGroup + RowLink; switch rows);
  footer; states (Skeleton, GenericError with retry, offline G-state, polite announcement); `LiveSlotsProvider` for the
  outbid clock; the sheet from `?sheet=language` (`useSearchParams` in `<Suspense>`).
- `features/locale/use-change-locale.ts`: immediate local change, then the PATCH.
- `app/me/page.tsx` → `PAGE_MESSAGES.me` = `{ me, meSmartButton, money, states, … }`.
- Copy (`me`, `meSmartButton`, additive, en + am from the handoff i18n and money-copy's approved lines, pasted from
  the files): profile, stats, groups, rows, language sheet, smart button titles/subs (claim, outbid as the board's
  V2MeStates; demoLow, find from money-copy §7).
- Delete `app/settings/page.tsx`, `features/settings/*`; repoint `/settings/` back links to `/me/`.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Me | `/me` | claim (default mock: pendingClaim) | default | me-claim |
| V2MeStates | `/me` | live outbid | db: no pendingClaim; galaxy outbid, live | me-outbid |
| V2MeStates | `/me` | demo low | db: no claim, no outbid; balance under the cheapest open fee | me-demo-low |
| V2MeStates | `/me` | find a drop | db: no claim, no outbid, balance covers | me-find |
| V2Me | `/me` | verified with telebirr | `TELEBIRR_KYC` + `flags.telebirrLogin` on | me-telebirr |
| V2MeLanguage | `/me?sheet=language` | sheet open | open the row | me-language |
| — | `/me` | loading | hold `/me` | me-loading |
| — | `/me` | error + retry | `me:SERVER` (or FORBIDDEN) | me-error |
| — | `/me` | offline | `me:NETWORK` | me-offline |
Each en + am at 360 × 800, `checkScreen()`.

## Files
- `apps/miniapp/app/me/page.tsx`; `app/settings/page.tsx` (deleted); `src/lib/page-messages.ts`; `src/routes.ts`.
- `apps/miniapp/src/features/me/**` (me-screen, smart-button + test, use-save-preference, components: profile-card,
  smart-button-link, switch-row, language-sheet, language-names, me-icons; me.test, language-sheet.test).
- `apps/miniapp/src/test/screen.tsx` (openScreen hands the route its locale store); `src/lib/acting-as.test.tsx`
  (the language case: the switch is immediate); `features/{how,limits,fairness}/*.test.tsx` (the back-link checks).
- `apps/miniapp/src/features/settings/**` (deleted); `features/locale/use-change-locale.ts` + `locale.test.tsx`.
- `features/how/how-screen.tsx`, `features/limits/limits-screen.tsx`, `features/fairness/fairness-screen.tsx`: back
  link `/settings/` → `/me/` only.
- `packages/i18n/src/messages/{me,meSmartButton}/{en,am}.json`.
- `e2e/me.spec.ts`; `e2e/settings.ts`, `e2e/settings.spec.ts` (Settings states out); `shell/app-shell.test.tsx`.
- `packages/ui/src/v1-files.txt` (the deleted files' lines).
- `docs/tasks/F30a/**`, `docs/tasks/F30b/spec.md`, `docs/tasks/F30/plan.md`.

## Acceptance criteria → tests
| AC | Test | How |
|---|---|---|
| 1 | `smart-button.test.ts` | each priority over the next; leading / zero-bid live rows never; top-up never with `flags.topup` off; demo low only when the balance < the cheapest open fee, none open → find |
| 2 | `e2e/me.spec.ts` | the table above, en + am, `checkScreen()` |
| 3 | `me.test.tsx` "own mask only"; `checkScreen()`'s phone check | the profile shows `phoneMaskedOwn`, else `phoneMasked`; the mock default `showMaskedPhone: false` reads off |
| 4 | `me.test.tsx` switches + language | locked (busy) until `/me` re-reads, then the server's value; a failed PATCH → toast, the switch back on the server's value; language: screen switches before the PATCH answers, a failure keeps it and toasts |
| 5 | `me.test.tsx` | no "Play safe" with `flags.saferPlay` off (shown with it on); no Practice row while `/practice` has no `headingKey` |
| 6 | `e2e/routes.spec.ts` or `me.spec.ts`: `/settings/` → not found; `rg "features/settings" apps` empty | command + test |
| 7 | `pnpm check`, build, size, e2e | gate |

## Risks
- Money: the balance from `GET /wallet` (`formatEtb`), demo low from the owner's cheapest-open rule, no top-up line.
- Live: the outbid clock from the followed drop (F26's slots), not REST.
- Privacy: only the own mask; `showMaskedPhone` from the server; external links `https:` only.
- LocaleSync vs the immediate switch: a failed save must not be overwritten by `/me`'s old locale in this visit
  (test with LocaleSync mounted).
- Bundle: `/me` gains the live client (the outbid clock) and the sheet: under 290 (size-limit).

## Out of scope
Handle sheet and ✎, My drops (F30b); Log out (F33); Wallet, Transactions, Help (F34); the inbox (F32); top-up lines.

## Sub-tasks
F30a (this) and F30b (`docs/tasks/F30b/spec.md`); the PM adds both to the README table.
