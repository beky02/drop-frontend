# F02c — plan

Branch `task/F02c-welcome-consent`.

**Plan gate (21 Nov 2026): approved** as written — Q1 the draft copy below (en + draft am), Q2 "Join before the drop
starts · each drop shows its entry fee", Q3 `CONSENT_VERSION = "2026-11-21"` + contract request 009, Q4 no contracts
sync in this task; decisions 1–10.

## Understanding

A first-time user opens the mini-app inside telebirr, is signed in silently (F02b), and lands on A1 at `/welcome`.
A1 explains drops in six short rules, says how their data is used, asks them to confirm they are 18 or older, and
"Get started" records that with `POST /me/consent`. The button stays locked until the `204`; only then is the
session marked consented, `/me` refetched and the user taken to Home — and from then on `/welcome` never shows
again (a consented user who opens it is sent to `/`). Before consent the user can switch between Amharic and
English; the server refuses writes until consent, so the choice is local (screen + cache) and is saved with
`PATCH /me/preferences` right after the `204` (F02b's C3, already built in `LocaleSync`), so it survives a reload.

## Doc conflicts and decisions

**Frames:** `docs/design/frames/` is not exported, and `docs/design/copy/` has no A1 strings. A1 is built from
design-spec §1–§4 (6 rules, 18+ checkbox, "Get started" → `POST /me/consent`), PRD §5.2 A ("one-time consent
screen (age 18+, rules summary, privacy)") and the tokens/components of F03a. design-match compares against the
design-spec only (Gaps).

**Conflicts and open points (asked at the gate):**

- **Q1 — A1 copy.** No design copy exists. **Proposed:** the draft below (English, with draft Amharic written for
  the native copywriter's review, listed in the i18n README like F02b's drafts), or you export the frames first.
  `welcome.rules.1–5` repeat `detail.rules.1–5` word for word (the design-spec's "6 rules" on A1 and A3).
- **Q2 — money in the rules.** The design's first rule is "Pay {fee} to join", but A1 has no drop and so no
  `entryFeeSantim` (design-spec §8.5: the fee comes from the API and may be 0 → "Free"); PRD §4.1 says "Join for
  free", TDD §0 #1 says ETB 10 configurable, can be 0. **Proposed:** "Join before the drop starts · each drop shows
  its entry fee" — true for free and paid drops, no amount invented. Copy about money → your call.
- **Q3 — consent version.** `POST /me/consent` needs `version` (example `2026-11-19`); the contract has no way to
  learn the current one, and doesn't say how `consentRequired` follows from it. If the backend compares versions,
  a wrong constant would send every user back to A1 on the next sign-in. **Proposed:** `CONSENT_VERSION =
  "2026-11-21"` (the date this A1 text is approved) in the welcome feature, next to the keys it names, plus
  contract request 009 asking drop-backend how `consentRequired` is decided, to publish the current version, and
  what `/me/consent` answers to a bad body (it declares only `204`).
- **Q4 — contracts drift.** `../drop-backend/contracts` is at 0.1.2; the only change is a description on
  `Wallet.balanceCapSantim` (refunds may push the balance above the cap). Nothing in A1 reads it. **Proposed:** no
  sync in this task; `contracts: sync 0.1.2` is its own PR whenever you like (F10's wallet needs it).

**Decisions (no source conflict; listed so you can veto):**

1. **Language switch:** a two-option segmented toggle at the top right of A1 (F10's Settings row can reuse it). New
   `ToggleGroup` in `packages/ui`: `aria-pressed` buttons in a labelled `group`, each ≥ 48 px. The options are the
   languages' own names, **"አማርኛ | English"** — the same in both locales, each rendered with its own `lang` — from
   `LOCALE_NAMES` in `packages/i18n` (code, not messages: the key check requires Amharic in every `am` message). *Changed
   during implementation:* the gate's preview showed "አማ | EN" with the full names as hidden labels; axe's
   `label-content-name-mismatch` (WCAG 2.5.3: the visible text must be part of the name) refused that, so the full names
   are shown instead (report › Deviations). The toggle calls `useChangeLocale()`: before consent the change is local
   and `LocaleSync` sends it right after consent (F02b C3).
2. **Terms and privacy:** no Terms or Privacy page or URL exists (contract, `ROUTES`, F2's rows have no target).
   A1 shows a one-line privacy note and an acceptance line in text, no links; links are a follow-up for when the
   pages exist (F10 / legal). Both lines are part of the Q1 copy.
3. **18+ checkbox:** new `Checkbox` in `packages/ui` (native `<input type="checkbox">` inside its `<label>`, the
   whole row ≥ 48 px). "Get started" is disabled (`aria-disabled`, still focusable) until it is ticked; the body
   sends `isAdult: true` only (the contract's `const`).
4. **Consent write:** `useAcceptConsent()` in `src/features/welcome/`. The Idempotency-Key is created at the first
   tap and kept in the mutation variables; every later tap re-sends the **same** key until a definitive answer (a
   `2xx` or a coded problem); after a coded problem the next tap is a new action with a new key (frontend-patterns,
   "An action ends only on a definitive answer"). No automatic retry: the contract documents no replay for
   `/me/consent`. While sending, the button is busy (spinner, `aria-busy`, busy label read to screen readers) and
   the checkbox and the language toggle are locked. On `204`: `session.markConsented()`, then `["me"]` is
   invalidated (never patched). Nothing changes before the `204`.
5. **Errors:** `NETWORK` → an inline alert "You're offline…" (`welcome.errorOffline`); anything else (`UNKNOWN`,
   5xx, a coded problem) → the generic `welcome.error`. The alert sits above the button (`role="alert"`), the
   rules and the tick stay, and "Get started" is the retry. (The full-screen G3 would hide the rules the user is
   accepting.)
6. **Routing (AC 1):** `SessionGate` also sends a consented user — and anyone without a session (outside
   telebirr, C4: nothing to consent with) — from `/welcome` to `/` (`router.replace`), rendering nothing meanwhile.
   After the `204` this is what takes the user Home: one place owns consent routing. The redirect target is fixed
   (`/`); no "return to" for deep links (AC 1 says `/`; follow-up). While the session signs in, `/welcome` shows A1
   (the exported HTML already has it, for 3G); a tap then waits for the token (`getToken()` waits for the
   sign-in).
7. **`CONSENT_REQUIRED` from any request → A1** (design-spec §6; deferred to F02c by F02b): the QueryClient's query
   and mutation caches call `session.requireConsent()` on that code, which stores and publishes
   `consentRequired: true`, so the gate sends the user to `/welcome`. The contract declares the code on no
   operation (001), so MSW can't answer it; the unit test answers it through `bootApp({ answer })`.
8. **A1's rules have their own keys** (`welcome.rules.0–5`), not `detail.rules`: the text a user consents to changes
   only together with `CONSENT_VERSION` (a comment ties them).
9. **`ROUTES`:** `/welcome` gets `task: "F02c"` and `headingKey: "welcome.title"` (new optional field: the real
   screen's `h1`). e2e's `titleFor` prefers it; the screens placeholder loop skips routes with a real screen; smoke,
   a11y and session tests open `/welcome` as a first-time user (`FIRST_TIME_USER` preset), since a consented one is
   now sent to `/`.
10. **Layout (no frame):** paper background; top row with the toggle on the right; `text-display` title and a
    `text-body` subtitle; a white `rounded-card` titled "How drops work" with the six rules as a numbered list
    (indigo number badges); the privacy note (`InfoIcon`, `text-small`); then the checkbox, the alert slot, the
    56 px mint "Get started" and the acceptance line. Fits 360 × 800 without scrolling in both languages (checked in
    the screenshots); if Amharic overflows, the button area becomes a sticky bottom bar.

**Draft copy (Q1):**

| Key | English | Amharic (draft) |
| --- | --- | --- |
| `welcome.title` | Welcome to DROP | እንኳን ወደ DROP በደህና መጡ |
| `welcome.subtitle` | Live product drops, right inside telebirr. | በtelebirr ውስጥ የቀጥታ የዕቃ ጨረታዎች። |
| `welcome.rulesTitle` | How drops work | ጨረታዎች እንዴት ይሰራሉ |
| `welcome.rules.0` | (Q2) Join before the drop starts · each drop shows its entry fee | ጨረታው ከመጀመሩ በፊት ይቀላቀሉ · እያንዳንዱ ጨረታ የመግቢያ ክፍያውን ያሳያል |
| `welcome.rules.1–5` | = `detail.rules.1–5` | = `detail.rules.1–5` |
| `welcome.privacy` | Your number stays private: other bidders never see it in full. | ቁጥርዎ የግል ነው፤ ሌሎች ተጫራቾች ሙሉ ቁጥርዎን አያዩም። |
| `welcome.adult` | I'm 18 or older | ዕድሜዬ 18 ወይም ከዚያ በላይ ነው |
| `welcome.cta` | Get started | እንጀምር |
| `welcome.sending` | Saving… (busy label, read to screen readers) | በማስቀመጥ ላይ… |
| `welcome.accept` | By tapping Get started you accept these rules. | «እንጀምር»ን ሲጫኑ እነዚህን ደንቦች ይቀበላሉ። |
| `welcome.error` | We couldn't save that. Please try again. | ማስቀመጥ አልቻልንም። እባክዎ እንደገና ይሞክሩ። |
| `welcome.errorOffline` | You're offline. Check your mobile data or Wi-Fi, then try again. | ከመስመር ውጭ ነዎት። የሞባይል ዳታዎን ወይም Wi-Fi ያረጋግጡ፣ ከዚያ እንደገና ይሞክሩ። |
| `welcome.language` | Language (the toggle group's name) | ቋንቋ |

## Design

```
POST /me/consent ── api.POST (packages/api client, unwrap) ── useAcceptConsent()  ┐
PATCH /me/preferences ── useChangeLocale() (F02b) ── LocaleSync sends it after consent ├─ WelcomeScreen (A1)
GET /me ── meQuery (["me"]) ── invalidated after the 204                           ┘   app/welcome/page.tsx
session: markConsented() after the 204 · requireConsent() on CONSENT_REQUIRED · SessionGate routes /welcome
packages/ui: Checkbox, ToggleGroup (+ Button, InfoIcon)   packages/i18n: welcome.*, LOCALES, LOCALE_NAMES, useLocale
```

- **Contract → client:** `POST /me/consent` (`version`, `isAdult: true`, `Idempotency-Key`) → `204`. No query hook
  (a write); `["me"]` (`queryKeys.me`) is invalidated after it. `PATCH /me/preferences` unchanged (F02b).
- **MSW:** the existing handler (stores `consentVersion`; the browser mock writes it back to
  `drop.mocks.user`, so it survives a reload) and scenarios `consent:NETWORK`, `consent:LOST`; no new handler,
  fixture or field. A generic failure and `CONSENT_REQUIRED` are answered by the test (`bootApp({ answer })`, the
  e2e fetch hold) because the contract declares neither.
- **Feature module** `apps/miniapp/src/features/welcome/`: `use-accept-consent.ts` (`CONSENT_VERSION`, the mutation,
  the key kept until a definitive answer), `welcome-screen.tsx` (A1), `welcome.test.tsx`.
- **Route:** `/welcome` (no query params, no `useSearchParams`); `page.tsx` renders `<WelcomeScreen />`.
- **Error codes handled:** `NETWORK` → offline alert; `UNKNOWN` / any other → generic alert; `CONSENT_REQUIRED` (any
  request) → A1 via the session; 401 → the session's refresh (F02b).
- **Idempotency keys:** consent — created at the first tap (`newIdempotencyKey()`), reused on every re-tap until a
  definitive answer; the 401 re-send reuses it (F02b). Locale — F02b's (one per change; the post-consent PATCH its
  own).
- **ETB amounts shown:** none (Q2 keeps amounts off A1).
- **i18n keys added (am + en):** `welcome.title`, `.subtitle`, `.rulesTitle`, `.rules.0–5`, `.privacy`, `.adult`,
  `.cta`, `.sending`, `.accept`, `.error`, `.errorOffline`, `.language` (18). `LOCALE_NAMES` (code, not messages).
- **Live:** none.

## Screens and states

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| A1 | `/welcome` | unchecked (first open) | `drop.mocks.user` = `{"consentVersion": null}` | `welcome-unchecked-am.png`, `-en.png` |
| A1 | `/welcome` | checked | tick "I'm 18 or older" | `welcome-checked-am.png`, `-en.png` |
| A1 | `/welcome` | sending | `POST /me/consent` held by a fetch wrapper (init script) | `welcome-sending-am.png`, `-en.png` |
| A1 | `/welcome` | error (generic) | the held request answered with a 500 problem | `welcome-error-am.png`, `-en.png` |
| A1 | `/welcome` | error (offline) | `drop.mocks` = `["consent:NETWORK"]` | `welcome-offline-am.png`, `-en.png` |
| DesignSystem | Storybook | Checkbox unchecked / checked / disabled | stories | `DesignSystem-checkbox-*-am/en.png` |
| DesignSystem | Storybook | ToggleGroup (language switch) | story | `DesignSystem-togglegroup-language-switch-am/en.png` |

The "after the switch" state is the `-en` set (the user is first-time and English); the switch itself is
asserted in e2e (AC 2).

## Files

- `apps/miniapp/app/welcome/page.tsx` — renders A1 instead of the placeholder.
- `apps/miniapp/src/features/welcome/welcome-screen.tsx` — A1: rules, privacy, checkbox, toggle, errors, button.
- `apps/miniapp/src/features/welcome/use-accept-consent.ts` — `CONSENT_VERSION`, `POST /me/consent`, key policy.
- `apps/miniapp/src/features/welcome/welcome.test.tsx` — AC 1, AC 2, the states, keys, errors.
- `apps/miniapp/src/features/README.md` — the welcome feature.
- `apps/miniapp/src/lib/session.ts`, `session.test.ts` — `requireConsent()`.
- `apps/miniapp/src/lib/session-gate.tsx`, `session-gate.test.tsx` — `/welcome` → `/` for a consented or
  anonymous user; the `CONSENT_REQUIRED` tests.
- `apps/miniapp/src/lib/query-client.ts` — `createAppQueryClient(session)`: the shared defaults + QueryCache and
  MutationCache `onError` → `CONSENT_REQUIRED` → `session.requireConsent()` (shared by the providers and the tests;
  replaces the planned handler inside `session-gate.tsx`).
- `apps/miniapp/app/providers.tsx` — uses `createAppQueryClient()`.
- `apps/miniapp/src/routes.ts` — `/welcome`: `task: "F02c"`, `headingKey`.
- `packages/ui/src/checkbox/{Checkbox.tsx,Checkbox.stories.tsx,Checkbox.test.tsx}` — the 18+ checkbox.
- `packages/ui/src/toggle-group/{ToggleGroup.tsx,ToggleGroup.stories.tsx,ToggleGroup.test.tsx}` — the switch.
- `packages/ui/src/index.ts`, `stories.test.tsx` (COVERAGE, STATE), `README.md` — exports and docs.
- `packages/i18n/src/messages/{am,en}.json` — `welcome.*`.
- `packages/i18n/src/locales.ts`, `index.ts`, `README.md` — `LOCALE_NAMES`, `useLocale` re-export, copywriter list.
- `e2e/welcome.spec.ts` — AC 1 and AC 2 in a mock build (new; added to the `static` project).
- `e2e/welcome.ts` — A1 helpers shared by the screens, axe and flow tests: `openWelcome`, `reachA1State`,
  `holdRequests()` (the fetch wrapper).
- `playwright.config.ts` — `welcome` in the static project's `testMatch`.
- `e2e/routes.ts` — `titleFor` prefers `headingKey`; `FIRST_TIME_USER`, `userFor(route)`.
- `e2e/screens.spec.ts`, `e2e/a11y.spec.ts`, `e2e/smoke.spec.ts` — A1 states; `/welcome` opened as a first-time
  user. `e2e/live.spec.ts` — a live build (no session) on `/welcome` lands on Home. (`e2e/session.spec.ts` needed no
  change: `titleFor` now gives A1's heading.)
- `docs/contract-requests/009-consent-version.md` — if Q3 is approved.
- `.claude/skills/frontend-patterns/SKILL.md` — Session section: consent is built (asks first).
- `docs/tasks/F02c/{spec,plan,report}.md`, `docs/tasks/F02/spec.md` (F02 done once F02a–c are), `docs/tasks/README.md`.

## Acceptance criteria → tests

| AC | Test file › test name | How it proves it |
| --- | --- | --- |
| 1 | `welcome.test.tsx › Get started is locked until the box is ticked` | no request on a tap while unticked; `aria-disabled` |
| 1 | `welcome.test.tsx › sends POST /me/consent once with the version and isAdult, and the user is consented only after the 204` | request held: button busy, `consentRequired` still true, no `markConsented`; released → consented, `/me` refetched; one request, UUID v4 key |
| 1 | `welcome.test.tsx › a double tap is one request` | two taps → one log entry |
| 1 | `welcome.test.tsx › after a network failure the retry re-sends the same key` | `consent:NETWORK` once → offline alert; tap → same Idempotency-Key, 204 |
| 1 | `welcome.test.tsx › after a lost answer the retry gets the replay with the same key` | `consent:LOST` → generic/offline alert; tap → same key, replayed 204 |
| 1 | `welcome.test.tsx › after a refusal the next tap is a new action with a new key` | `answer` 422 VALIDATION → generic alert; tap → a different key |
| 1 | `session-gate.test.tsx › a consented user on /welcome is sent to /`, `› without a session /welcome sends you to /`, `› after consent the user is sent from /welcome to / and not back` | `router.replace("/")` once; never `/welcome` again |
| 1 | `session.test.ts › requireConsent stores and publishes consentRequired`; `session-gate.test.tsx › CONSENT_REQUIRED from any request sends the user to /welcome` | `answer` 403 CONSENT_REQUIRED on a query → `replace("/welcome")` |
| 1 | `e2e/welcome.spec.ts › a first-time user signs in with the mock bridge, lands on /welcome, accepts and lands on /; a reload and /welcome stay on /` | URL, A1 heading, mock log (`POST /me/consent` 204 with `isAdult: true`), reload |
| 2 | `welcome.test.tsx › the language switch changes the screen at once before consent, and is sent with PATCH /me/preferences right after the 204` | English at once, no PATCH; after consent one PATCH `{locale:"en"}` after the consent entry |
| 2 | `e2e/welcome.spec.ts › the language chosen on A1 is saved after consent and survives a reload` | switch to EN → reload (still EN, from the cache, before consent) → accept → PATCH in the log → reload → English from `/me` |
| 3 | `e2e/screens.spec.ts › welcome-{unchecked,checked,sending,error,offline}-{am,en}` | the PNGs, compared with design-spec by design-match |
| 3 | `e2e/a11y.spec.ts › /welcome has no axe violations in <locale>`, `› A1 <checked,sending,error,offline> has no axe violations in <locale>` | axe on every A1 state in am and en |
| 3 | `Checkbox.test.tsx`, `ToggleGroup.test.tsx`, `stories.test.tsx › STATE` | states, `aria-pressed`, ≥ 48 px rows, controlled values |

## Risks

- **Privacy / security:** no phone number on A1 (the note only says it is private). The redirect target is fixed
  (`/`); no URL-driven redirect, so no open redirect. `consentRequired` in `sessionStorage` stays UX only (the
  backend gates writes, 001). security-reviewer.
- **Server is right:** consent is marked only after the `204`; the locale is saved only after consent and follows
  the server's answer (F02b); no optimistic state. A bad `CONSENT_VERSION` could loop users back to A1 — Q3's
  contract request asks how the backend decides.
- **Idempotency:** one key per acceptance, kept across re-taps until a definitive answer; tests assert it in the
  mock log (NETWORK, LOST, refusal).
- **Accessibility:** native checkbox in a label; the toggle's pressed state and group name; the busy button keeps
  focus (`aria-disabled`) and has a busy label; the alert is `role="alert"`; axe in am/en per state; Amharic ≥ 13 px,
  line-height ≥ 1.5. a11y-i18n.
- **Bundle:** A1 is one route; two small components, ~18 strings × 2 languages: about +2–3 kB gz on `/welcome`, less
  elsewhere (shared chunks). Expect ~230 kB of 300 kB (F02b: 226.90–227.10). perf-budget.
- Money, live/clock: not touched (no amounts on A1 by Q2).

## Out of scope

- Settings (F10) and its language row (it reuses `ToggleGroup` and `useChangeLocale`).
- Terms and Privacy pages or links (decision 2), a "return to" deep link after consent (decision 6).
- The design frames' pixel match (not exported); the native copywriter's Amharic review.
- `contracts: sync 0.1.2` (Q4).

## Sub-tasks

None: about 900–1,200 changed lines (half tests and e2e), one screen and its two components.
