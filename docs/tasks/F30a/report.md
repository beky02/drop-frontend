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

## Final gate (after the review fixes)
`pnpm verify` at `3bc74b8` (main `6d06f64` merged in, F27b included), under the shared lock, 20:19–20:25 on 27 Nov:
**PASS** (exit 0), no flaky retries.
- check (typecheck, lint, unit, golden, i18n keys, contract types, Prettier, static-export source): PASS
- build (live) + size-limit: PASS: `/me` **270.77 kB**, `/drop` 278.36, `/drops` 269.41, largest `/drop/live` 285.91;
  none over 290
- Playwright live 36 passed; mock build, static **700 passed** (me 25: 12 states × en/am + `/settings` gone); dev 2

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
| V2Me | Account group (scrolled), a switch saving, a failed save | me-account-*, me-saving-*, me-save-failed-* | | switch rows not drawn on the board (D5); saving dims the track |

## Decisions made while building (beyond the plan)
- D16 Language names are endonyms in code (`language-names.ts`, as `LOCALE_NAMES`); the board's English sub-lines
  ("Amharic", "Afaan Oromo"…) are dropped: no Amharic source, and drafting Amharic isn't allowed.
- D17 Me's money lines take the full `formatEtb` amount (`Balance {balance}` = "Balance ETB 85"): the i18n rule "no
  message writes ETB" (plan C2); the approved text renders the same.
- D18 Me reads the live and upcoming lists itself (the cache-only `useCheapestOpenFee` would leave a player who opens
  Me first without demo low); the button waits until they're in.
- D19 The language sheet stays open after a choice (the check moves; Back or × closes it).
- D20 "DROP" in the footer is the wordmark (a literal, as the header's logo).
- D21 money-copy's `money.demo` and `money.demoNote` ship as `me.demo` and `me.demoNote` (the task's own namespace; no
  shared `money` namespace exists); F34's wallet should share one key (follow-up).
- D22 Language saves run one at a time (`scope: me-locale`) and only the latest change's answer reaches the screen.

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
- The smart button waits for `/wallet` and both lists: if one fails, demo low and find don't show (claim and outbid
  do); tested since review M3.
- Language saves now run one at a time (`scope`): the harness holds requests on the client side, so the server-order
  half of the race isn't exercised; the screen half (the latest answer wins) is.
- A double failure in the language race (the first saved, the last fails) can leave `/me` on the first choice after
  its re-read: the toast says so; rare.

## Review findings
Panel (27 Nov): spec-verifier PASS, security PASS, contract-keeper PASS, design-match PASS, quality FAIL, money FAIL,
live-clock FAIL. Fixes in `cffc7ff`, each proven by a break (Tests proven); not re-reviewed.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality (+ security, spec, contract notes) | MAJOR | the busy switch lost its track colour (`bg-mutedopacity-60`): a white knob on a white card while saving | fixed: classes joined as a list (the formatter trims a leading space in a class string, twice); unit test + e2e `me-saving`, `me-save-failed` |
| Q2/L2 | quality, live-clock | MAJOR | the outbid button's socket behaviour had no unit test | fixed: `outbid-button.test.tsx` on the fake server (offset clock "0:52", leading, closed, ended after a reconnect, a gap) |
| L1 | live-clock | MAJOR | a snapshot already ended after a reconnect (the `closed` missed) left "you were outbid · 0:00" up | fixed: an ended status counts as over too; test |
| M1 | money | MAJOR | the demo-money button lines followed `flags.topup`, not `config.money.demo` (real money on prod would read "demo money") | fixed: `smartButton` takes `demo`; unit + screen test |
| M2/Q6 | money, quality | MAJOR | the money lines weren't asserted exactly | fixed: tile, label, note, Wallet row and find sub exact, en and am |
| M3/Q4 | money, quality | MINOR | a failed list read counted as known (demo low from one list, or "find" at ETB 0) | fixed: both lists must succeed; test (waits out the retries); Gaps line corrected |
| M4 | money | MINOR | the demo-low screen test couldn't tell the cheapest open fee from a literal | fixed: distinct fees, a joined drop's fee ignored |
| Q3 | quality | MINOR | V1 Settings' tests not ported (signed out, offline retry, no switch before /me, failed re-read) | fixed: the first three ported; a failed re-read keeps the page by the same code path (follow-up) |
| Q5/L6 | quality, live-clock | MINOR | two quick language changes: an earlier answer flipped the screen back | fixed: the latest change only applies its answer, invalidates and toasts; saves run one at a time; test |
| C2 | contract | MINOR | the language save didn't retry a short 429 | fixed: as the switches; test |
| SEC1 | security | MINOR | Me's switches missing from the hand-over write tests | fixed: added to both tables |
| SEC2 | security | MINOR | the footer's https-only rule untested | fixed: test |
| S3 | spec | MINOR | TELEBIRR_KYC with telebirr login off untested | fixed: test |
| L4 | live-clock | MINOR | a frozen value shown as a live clock on the button | fixed: `stale` → "–:––" |
| Q7 | quality | MINOR | the sheet opened by push, closed by replace: /me twice in history | fixed: the row opens it by replace |
| Q8 | quality | MINOR | the preferences body lost its contract typing | fixed: typed per field |
| D1 | design | MINOR | the phone sample broke inside the number | fixed: kept together |
| D2 | design | MINOR | stats tiles centred, values misaligned | fixed: top-aligned |
| D3 | design | MINOR | no globe in the language sheet | fixed: the kit Sheet's thumbnail (52 px, the kit's look) |
| D5 | design | MINOR | uneven footer separators | fixed: one flex gap |
| D6 | design | MINOR | the switches, Help and footer in no screenshot | fixed: `me-account` state (footer still below the fold) |
| D4 | design | MINOR | the board's English sub-lines in the language sheet dropped | kept (D16): the am message check rejects lines with no Amharic, and drafting is out; owner may accept names-only |
| S1 | spec | MINOR | the `/me` route row has no `headingKey` | kept: the tab routes' precedent (`/drops`, F26); the shell's AppHeader is the h1 |
| S2 | spec | MINOR | `money.demo`/`demoNote` ship as `me.demo`/`me.demoNote` | recorded (D21); follow-up for F34 to share one key |
| L3 | live-clock | MINOR | a leading row isn't followed, so a later outbid isn't seen while Me is open | follow-up |
| L5 | live-clock | MINOR | a PAUSED drop the user is outbid in doesn't show | rejected: the spec and the board say "only while the drop is live" |
| C1 | contract | MINOR | "1 prize to claim" when several wait | follow-up: a contract request for a count (owner ask) |
| C3 | contract | MINOR | contract drift to 0.13.9 | not this task: lane B's sync (nothing F30a reads changed) |

Notes: the e2e outbid state feeds a lobby stream (a bidder gets the room); the unit tests cover the room. "Demo money"
appears up to four times on the first screen in the find state (owner may trim). `me.txSub` still says "top-up" in
phase 1 (existing line).

## Money lines not shipped (pending in money-copy.md)
`meSmartButton.low`·`lowSub` and `meSmartButton.topup`·`topupSub` (phase 2, `flags.topup`); `me.wallet` "Wallet & top
up" and the handoff's `me.walletSub` "· telebirr" (hidden, phase 2).

## Follow-ups
- Log out and its note, once F33 gives the session a sign-out (and `POST /auth/logout`).
- The app's version in the footer (no source today: no `version`, nothing in next.config).
- Kit: a V2 Switch (52 × 32), a 52 px Avatar, a Sheet sub-line slot (built in the feature here).
- One list-states component for Home, Drops and Me (`useOnline`, loading / error / offline).
- A count of prizes waiting (contract: `pendingClaim` is one object): a contract request (review C1).
- Follow a leading live row too, so a later outbid shows while Me is open (review L3).
- One `money` namespace for `demo`/`demoNote`, shared by Me and F34's wallet (review S2).
- Port V1 Settings' "a save and the /me re-read both fail: the page stays" test (review Q3).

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
| outbid › the socket says leading: My drops read again, the button moves on (Q2) | the leading check removed → 1 failed |
| outbid › the drop closes / an ended snapshot after a reconnect (L1) | the ended check removed → 2 failed; the status check alone removed → 1 failed (L1) |
| outbid › a gap re-reads nothing | re-read whenever `you` isn't "not leading" → 1 failed |
| smartButton › real money: no demo line (M1) | — (unit) ; screen: demo forced on → 1 failed |
| Me › the money lines exact, en and am (M2) | the Wallet amount off by ETB 1 → 2 failed |
| Me › a failed list read: no demo-low or find (M3) | failed lists counted as known → 1 failed |
| Me › a joined drop's fee doesn't count (M4) | every drop's fee priced → 1 failed |
| Me › telebirr hidden while its login is off (S3) | the flag check removed → 1 failed |
| Me › footer https only (SEC2) | any URL linked → 1 failed |
| Me › the busy switch keeps its colour (Q1) | the class glued again → 1 failed |
| Me › offline, Try again reads /me again (Q3) | retry does nothing → 1 failed |
| Me › signed out: nothing read for a user (Q3) | /me read once the session settles → 1 failed |
| locale › two quick changes: the earlier answer doesn't put its locale back (Q5/L6) | every answer applied → 1 failed |
| locale › a short 429 sent again with the same key (C2) | no retry → 1 failed |
| acting-as › Me's switches: no write for the next identity, a 429 resend as the tapper (SEC1) | the identity middleware removed → 4 failed |
