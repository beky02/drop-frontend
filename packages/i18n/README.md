# @drop/i18n

Messages and the locale for both apps. English (`en`) is the default (ADR-F08): what anyone without a saved
language reads. Amharic (`am`) is the other language, complete; a saved one always wins (CLAUDE.md rule 8, ADR-F05).

| Export | What |
| --- | --- |
| `useT(namespace?)` | use-intl's `useTranslations`, typed: keys are checked against every `messages/<ns>/en.json` at compile time |
| `@drop/i18n/messages/<ns>` | one namespace's `messages` (`{ en, am }`), its own module (package `exports` pattern, no barrel) |
| `type Messages` | every namespace's English messages: the shape each locale has (`app-config.ts`) |
| `useFormatEtb()` | `etb(santim)` → `ETB 1,250` (core-ts `formatEtb`) in the current locale |
| `useFormatNumber()` | `num(2140)` → `2,140` in the current locale: a count shown on its own (A3's "Joined" stat, F04b), never money |
| `useFormatDate()` | `formatDate(iso, "startsAt")` → `Nov 21, 8:00 PM`, `"day"` → `Nov 21`, in the current locale and always in Addis time (F04a); never a countdown |
| `I18nProvider` | use-intl's provider with the root's namespaces (`messages`, both languages), Addis Ababa time and the locale from `localeStore`; keeps `<html lang>` in step. `locale="en"` fixes it (the admin) |
| `WithMessages` | a page's own copy (F21d): `<WithMessages add={{ live, detail }}>` merges those namespaces into the nearest provider for the current locale (a namespace already loaded is kept) |
| `type Namespaces` | some namespaces as their folders export them, `{ live, detail }`: what `I18nProvider` and `WithMessages` take |
| `@drop/i18n/testing` | tests only: `ALL_NAMESPACES` (every folder) for a mount that renders any screen, and `throwOnMissing` (an `onError` that fails on a missing message) |
| `localeStore`, `createLocaleStore` | the app's locale: set only from `/me` and `PATCH /me/preferences` answers (the mini-app's `LocaleSync` and `useChangeLocale`, F02b) — screens use `useChangeLocale`; cached in `localStorage["drop.locale.v2"]` (the locale only) for the next first paint; `isSet()` tells a language that was set from the default |
| `LOCALES`, `LOCALE_NAMES` | the languages with messages, and each one's own name (`አማርኛ`, `English`) for a language switch — code, not messages: the same in every locale, read with `lang` set to that language |
| `useLocale()` | use-intl's current locale (`am` / `en`) |
| `toAppLocale(serverLocale)` | the contract's `am` / `en` / `om` → a locale with messages (`om` → `am` until it has its own) |

```tsx
const t = useT("live");
const etb = useFormatEtb();
<button>{t("bid", { fee: etb(feeSantim) })}</button>; // "Bid · ETB 2" / "ይጫረቱ · ETB 2"
t("detail.rules.0", { fee: etb(entryFeeSantim) }); // lists are numbered keys
```

**One folder per namespace** (F21b): `src/messages/<ns>/en.json`, `am.json` and `index.ts` (`export const messages =
{ en, am }`); each JSON file holds that namespace's keys (`live/en.json` is `{ "bid": … }`). There are 47: V1's 20 and
the handoff's 34 (`docs/handoff/i18n`), 7 of them shared (`common`, `home`, `join`, `result`, `wallet`, `fairness`,
`limits`: V1's copy until that screen's task replaces it); the handoff's others are `{}` until their screen task fills
them. A screen task edits only its own folders. **A new namespace** is a folder with all three files, one line in
`app-config.ts` (its type) and one in `all-messages.ts` (the test-only set; typecheck and `messages.test.tsx` fail
without them).

**Each page loads its own copy** (F21d). The mini-app's root loads only what its shell reads on every route — `common`,
`session` (the failed sign-in) and `states` (G1–G7) — from `apps/miniapp/src/lib/root-messages.ts`; the admin's loads
`common` and `admin`. Each mini-app `page.tsx` wraps its screen in `<WithMessages add={PAGE_MESSAGES.<page>}>`
(`apps/miniapp/src/lib/page-messages.ts`): every namespace the screen and its components read, by `useT("<ns>")` or a
dotted key from `useT()`. `page.tsx` is a server component, so a page's namespaces reach the browser in that page's
payload only; never import `page-messages.ts` from a client component (it would bundle every page's copy). Both
languages ride with each page (the owner, 26 Nov 2026; loading only the active locale is F12's). A namespace a page
leaves out typechecks (`Messages` types every namespace) but shows its raw key and logs `MISSING_MESSAGE`:
`e2e/messages.spec.ts` checks every route in both languages, and the Detail and room test mounts load only their page's
set and throw on a missing message. `packages/ui`'s `States` reads `live.dailyLink` (G6 with a limits link) and
`claim.editPhone` (G7): a page that renders those variants loads `live` / `claim`.

**Messages** (then two files, `src/messages/{am,en}.json`) were seeded in F02b from `docs/design/copy/` with three changes:
every `ETB {x}` became `{x}` (amounts are passed already formatted, so one formatter prints every amount —
grouping, decimals, the minus sign); `common.etb` was dropped; lists (`detail.rules`, `detail.phases`,
`live.introFacts`) became objects with numbered keys (`rules.0` … `rules.5`) so each item interpolates. Plain
`{count}` prints a number as is — use `{count, number}` or pass a formatted string where grouping matters.

**Rules:** every visible string lives in both files with the same keys and placeholders. `pnpm check` runs
`scripts/check-i18n.mjs` on every folder: it fails on a folder name that isn't camelCase letters and digits, a folder without `en.json`, `am.json` or `index.ts`, an `index.ts` that isn't the one template (`INDEX_TS`), a file wrapped in its own namespace (`{ "live": { … } }` in `live/en.json`), a JSON file that isn't an object, a JSON file at the top of `messages/` (the old layout), a key missing from either language, a placeholder that differs in name or
type, invalid ICU or a non-string leaf, and lists every `TODO(am): <English>` string (allowed until a native
copywriter translates it). Never write "ETB" in a message.

**For the native copywriter** (design-spec §7): every `TODO(am)` string (`pnpm check` lists them), and these
drafts written without a design source — `session.errorTitle`, `session.errorBody` (F02b, the sign-in error);
`home.balanceChip` (F03a, "Balance {amount}", the balance chip's spoken name, reusing `wallet.balance`'s word);
F03c: `home.joinedBtn` (the card's "Joined" button), `states.closedTitle` (G5's title, `closedBody`'s first
sentence), `states.breakBody` (G6 without the break's length: `/me` has only `breakUntil`), `states.breakEnds` (G6's
countdown label), `states.breakLeft` (days + clock, plural), `states.pfRetry` (G4 "Try again · {amount}"),
`common.stepDone` (a done claim step, read to screen readers, with its comma), `common.busy` ("Please wait…", read to screen readers while a button waits for the server), `states.urBodyNoPhone` (G7 when no masked number can be shown); `states.breakEnds` was redrafted after review ("Time left in your break": the first draft ended on a stranded "በ"). `wallet.credit` "+{amount}" has no words, so it needs
no translation (the key check allows a message of only a sign and placeholders).
F03b: `live.clockLabel` ("Time left", the clock's spoken name), `live.agoMin` ("{n} min ago", from `live.ago`'s words),
`live.topupAmountBtn` ("Top up {amount} to bid", C9a with its price — approved at the F03b plan gate), and
`live.allUsedBtn`, `live.allUsedStatus`, `live.sheetBids` and `live.bidsLabel` as `{count, plural, …}` (the ladder can
have 1–10 bids; "10ሩንም" carries a suffix that depends on the number; English has a `one` form, Amharic `other` only;
`allUsedBtn` now uses the accusative ሁሉንም, review A4). `live.phaseBadge`, `live.spentOf` and `live.seq` have no
words. F02c: all of `welcome.*` (A1: English and Amharic drafted
without a design frame and approved at the F02c plan gate; `welcome.rules.1–5` repeat `detail.rules.1–5`). F04a (Home, drafted without a frame, approved at the F04 plan gate):
`home.title`, `home.startsAt` ("Starts {time}", a date and time), `home.live`, `home.paused`, `home.endedOn`,
`home.cancelled`, `home.noWinner`, `home.result` ("See result"), `home.winnersTitle`, `home.alertsOn`,
`home.alertsError`, `states.emptyBodyNoAlerts` (G2 without the alerts button: the first sentence of `emptyBody`),
`common.errorTitle`, `common.errorBody` (the generic error). **A decision for the copywriter or product:** how start
times read in Amharic — CLDR prints an 8:00 PM Addis start as "8:00 ከሰዓት" ("afternoon") with Gregorian month names
("ኖቬም 21"), and a bare "8:00" can be read on the Ethiopian clock (6 hours offset); choose a 24-hour clock, an explicit
marker or Ethiopian time, then `useFormatDate` follows (F04a review A6).
F04b (Detail, A4, A4b, Joined; drafted without a frame, approved at the F04b plan gate — the money lines `join.errorBody`,
`join.topupPending` and `join.noteFree` by name): `detail.title` (the sr-only `h1` while a drop loads), `detail.notFound`,
`detail.specsTitle`, `detail.ctaFree` ("Join drop · Free", design-spec §8.5), `detail.closesFree`, `detail.opensAt`,
`detail.rulesFree`, `detail.feeBid`, `detail.feeCol`, `detail.totalCol`, `detail.postponed`, `detail.copied`,
`detail.shareFailed`, `detail.openInTelebirr`, `join.freeTitle`, `join.noteFree`, `join.range` ("{from} to {to}": two
amounts, a11y A7), `join.balanceAfter` ("{before} → {after}" with the arrow hidden from screen readers and the word in
`<sr>` read in its place, A7), `join.inBodyNoReminders`, `join.monthlyStatus` (mirrors `live.dailyStatus`),
`join.limitFallback`, `join.failed`, `join.errorBody`, `join.topupPending`, `join.topupError`, `home.postponed`,
`home.details`. Changed: `detail.rules.4` takes `{first}` and `{last}` from the drop's phases (it said "5:00 → 0:30").
F06b's own drafts (`live.unknown*`, `live.flagOff*`, `live.failedTitle`, `live.toastBodyNoTime`, `live.feeChanged`)
are listed in `docs/tasks/F06b/report.md`. F13 (paid bids only, ADR-F09, 24 Nov 2026) deleted every key about bid tokens in both
catalogues (the list is in `docs/tasks/F13/plan.md`, Design), the old rule `how.bidding.4` (the next one renumbered)
and the token clause of `how.cancel.0` (deletions approved at the F13 plan gate). The free-*entry* keys stay (§8.5). F06f (the ended room's app
bar, English approved at the F06f plan gate, G2; Amharic built from `home.endedOn` and `live.liveSub`):
`live.endedSub`. F08a (D1–D4, drafted without a frame; English approved at the F08a plan gate, Q3, money lines
included; Amharic drafted, the winner's line built as "the {product}'s winner: {handle}" so it needs no gender): all
of `result.*`. F09 (E1, E3, the forfeited and "only the winner" states, drafted without a frame; English approved at
the F09 plan gate, Q2; Amharic drafted, drops called ጨረታዎች as on Home): every `claim.*` key but E2's `title`, `body`,
`s1`–`s3`, `from`, `never`, `status` and `editPhone` (the design's). F10a (F2, F5, G6, drafted without a frame; English approved at the
F10a plan gate, Q3, the limit and break lines included; Amharic drafted): all of `limits.*`, `settings.showPhoneSubOff`,
`settings.saveFailed`, `settings.signedOut`, `states.breakEndsAt`, `states.excludedTitle`, `states.excludedBody`,
`states.excludedEnds`, `states.excludedEndsAt` (G6 for an exclusion by DROP's operations: "Your account is paused").
F07b (B2–B4, drafted without a frame; English approved at the F07b plan gate, money lines included; Amharic drafted):
all of `topup.*` and `wait.topup`. `topup.custom` was reworded after the gate ("Or type your own amount": a message
can't write "ETB"); `topup.paidWaiting` promises a credit the contract doesn't guarantee for an order telebirr refunded
(F07b review C4, M5: product copy and a contract request pending).

**Built in:** F01a (provider, cache, placeholder strings); F02b (seeded copy, `useT`, `useFormatEtb`, the locale
store, the key check); F02c (`welcome.*`, `LOCALE_NAMES`); F04a (`useFormatDate`: dates in Addis time, the Home copy); F04b (`useFormatNumber`, the Detail and join copy).
