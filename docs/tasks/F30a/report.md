# F30a — report

## Review brief
- **Me** (`features/me/me-screen.tsx`, `app/me/page.tsx`): profile card (`components/profile-card.tsx`: own mask
  `phoneMaskedOwn` else `phoneMasked`, verification SMS / telebirr only with `flags.telebirrLogin`, stats tiles,
  `money.demo` label + note from `config.money.demo`), groups on kit RowGroup/RowLink, three switch rows
  (`components/switch-row.tsx`: alerts and phone PATCH `/me/preferences`, sound on device prefs), footer (Terms and
  Privacy `https:` only), states (skeleton, G-states with retry, polite announcement).
- **Smart button** (`smart-button.ts`, pure; `components/smart-button-link.tsx`): claim > live outbid > demo low >
  find (the owner's 27 Nov phase-1 lines); demo low = balance under the cheapest open fee (F26a's rule); outbid follows
  its drop on F26's slots and clock and re-reads My drops when the socket says leading or ended.
- **Language** (`components/language-sheet.tsx`, `features/locale/use-change-locale.ts`): `?sheet=language`; the
  change is immediate, then saved; a failure keeps it and toasts in the new language. `lib/acting-as.test.tsx`'s
  language case rewritten for it; `test/screen.tsx` hands routes the locale store.
- **Removed:** `/settings` (page, feature, its e2e states); `/settings/*` back links → `/me/`.
- **Risk:** the immediate language vs LocaleSync (tested with LocaleSync mounted); the switches' server value; only the
  own mask; demo low's trigger; files outside F30's owns (spec lists them).
- **Not done:** Log out (F33: no session sign-out yet), handle sheet and ✎, My drops (F30b), app version in the footer.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `smart-button.test.ts` (8): each priority over the next, leading / zero-bid / not-live rows never, nothing after 1–2 with top-ups on, waits for unknown inputs; `me.test.tsx` claim / find / demo low on screen |
| 2 | PASS | `e2e/me.spec.ts`: claim, outbid, demo-low, find, telebirr, language, loading, error, offline × en/am, each `checkScreen()` |
| 3 | PASS | `me.test.tsx` own mask only (and the public-mask fallback); "Show my phone" off by default; `checkScreen()`'s phone check on every Me screen |
| 4 | PASS | `me.test.tsx` switch locked then the server's value, failed save toasts; `language-sheet.test.tsx` page changes before the save answers, failure keeps it + toasts; `locale.test.tsx` the same with LocaleSync mounted |
| 5 | PASS | `me.test.tsx`: no Play safe with `flags.saferPlay` off (shown with it on), no Practice row |
| 6 | PASS | `e2e/me.spec.ts` "AC6: /settings is gone" (404 + not-found heading); `rg "features/settings" apps` → nothing |
| 7 | see Gate | |

## Size and gate (lean, before review)
| Check | Result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` (live) | PASS |
| `pnpm size` | PASS: `/me` **269.65 kB** (the placeholder 255.9: the live client for the outbid clock, the sheet), `/drops` 268.46, largest `/drop/live` 284.95; none over 290 |
| e2e (mock build, static) | PASS: 710 (me 19, limits, routes, shell, home, drops…) |

## Screens
`e2e/screenshots/me-<state>-<en|am>.png` at 360 × 800 (not committed), each through `checkScreen()`.

| frame | state | en | am | matches? |
|---|---|---|---|---|
| V2Me | claim | me-claim-en | me-claim-am | yes; claim yellow-accented (design-spec §2.17, the board draws mint) |
| V2MeStates | live outbid | me-outbid-en | me-outbid-am | yes (mint, the followed drop's clock) |
| V2MeStates | demo low | me-demo-low-en | me-demo-low-am | approved line, not drawn: indigo as the board's 3/4 |
| V2MeStates | find a drop | me-find-en | me-find-am | approved line, not drawn: indigo |
| V2Me | verified with telebirr | me-telebirr-en | me-telebirr-am | yes (with `flags.telebirrLogin` on) |
| V2MeLanguage | sheet | me-language-en | me-language-am | yes; no English sub-lines (D16), names at 16/24 |
| — | loading / error / offline | me-loading-*, me-error-*, me-offline-* | | as Home's states |

## Decisions made while building (beyond the plan)
- D16 Language names are endonyms in code (`language-names.ts`, as `LOCALE_NAMES`); the board's English sub-lines
  ("Amharic", "Afaan Oromo"…) are dropped: no Amharic source, and drafting Amharic isn't allowed.
- D17 Me's money lines take the full `formatEtb` amount (`Balance {balance}` = "Balance ETB 85"): the i18n rule "no
  message writes ETB" (plan C2); the approved text renders the same.
- D18 Me reads the live and upcoming lists itself (the cache-only `useCheapestOpenFee` would leave a player who opens
  Me first without demo low); the button waits until they're in.
- D19 The language sheet stays open after a choice (the check moves; Back or × closes it).
- D20 "DROP" in the footer is the wordmark (a literal, as the header's logo).

## Self-review
- Server is right: switches show `/me`'s value, locked while saving, `/me` invalidated (never patched); the smart
  button from server reads; outbid re-read on the socket's word. The language is immediate by the spec (not money or
  live state).
- Money: balance from `GET /wallet` through `formatEtb`; demo low from the cheapest open fee (never a literal, never
  `defaultDrop`); no top-up line (pending ones out).
- Clock: the outbid time from `useCardClock` (the live client's offset, the shared ticker); no new timer.
- Idempotency: one key per switch tap (asserted), one per language change (locale tests).
- New values: walletSub and findSub read the wallet balance; the demo label `config.money.demo`.
- Async tests: each waits for its data (`findByText(handle)`, `waitFor` on the PATCH log or attributes).
- Static export: `useSearchParams` inside `<Suspense>`; no server features.
- Privacy: own mask only; external links `https:` only, `noopener noreferrer`.
- Copy: `me`, `meSmartButton` in en + am, generated from the handoff, the board and money-copy's approved lines.
- Screens: 9 states × 2 locales.

## Gaps
- **Real backend not run** (drop-backend's `make dev` is down). In live mode at 0.13.5 the B22 fields are absent:
  the fallbacks (public mask, no stats tiles, no claim button or badges) are unit-tested, not run against a server.
- Several prizes waiting read as one ("1 prize to claim", yellow "1"): `Me.pendingClaim` is the oldest only, no count.
- The smart button waits for `/wallet` and the lists: if one fails, demo low and find don't show (claim and outbid do).

## Money lines not shipped (pending in money-copy.md)
`meSmartButton.low`·`lowSub` and `meSmartButton.topup`·`topupSub` (phase 2, `flags.topup`); `me.wallet` "Wallet & top
up" and the handoff's `me.walletSub` "· telebirr" (hidden, phase 2).

## Follow-ups
- Log out and its note, once F33 gives the session a sign-out (and `POST /auth/logout`).
- The app's version in the footer (no source today: no `version`, nothing in next.config).
- Kit: a V2 Switch (52 × 32), a 52 px Avatar, a Sheet sub-line slot (built in the feature here).
- One list-states component for Home, Drops and Me (`useOnline`, loading / error / offline).
- A count of prizes waiting (contract: `pendingClaim` is one object).

## Tests proven
| Test | Broken to see it fail |
|---|---|
| smartButton › a leading, zero-bid or not-live row is never urgent | zero-bid rows counted → 1 failed |
| smartButton › top-ups on: nothing after 1 and 2 | the top-up guard removed → 1 failed |
| smartButton › waits for what it doesn't know yet | no wait on unloaded rows → 1 failed |
| smartButton › 3. demo low / equal covers it | equal counted as low → 2 failed |
| locale › the screen changes at once, then the PATCH (AC4) | no immediate switch → 2 failed |
| locale › a failed save keeps the choice; /me's old locale doesn't undo it (AC4) | revert to the previous locale on error → 2 failed |
| Me › a switch is locked until the server answers, then the server's value (AC4) | the requested value shown while saving → 1 failed; no lock → 1 failed |
| Me › a failed save toasts, the switch stays on the server's value (AC4) | no toast → 1 failed |
| Me › only the own mask (AC3) | the public mask on the own screen → 1 failed |
| Me › Play safe hidden; no Practice before F35 (AC5) | Play safe always → 1 failed; Practice always → 1 failed |
| language sheet › a failed save keeps the choice and toasts | the toast worded in the language tapped from → 1 failed |
| acting-as › language: a 200 after a hand-over changes nothing | the answer applied without the identity check → 1 failed |
| acting-as › language: a 401 after a hand-over changes nothing | onError called without the identity check → 1 failed |
