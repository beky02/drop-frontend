# F02c — report

## Review brief

- **A1 screen** (`apps/miniapp/src/features/welcome/{welcome-screen.tsx,use-accept-consent.ts}`, `app/welcome/page.tsx`):
  six rules, privacy note, 18+ checkbox, "Get started" → `POST /me/consent` (`CONSENT_VERSION`, `isAdult: true`); one
  Idempotency-Key per acceptance kept until a definitive answer; busy/locked until the `204`; inline offline/generic
  alert; language switch (local before consent, PATCHed after by F02b's `LocaleSync`).
- **Consent routing** (`src/lib/session-gate.tsx`, `session.ts`, `query-client.ts`, `app/providers.tsx`): consented or
  anonymous users on `/welcome` → `/`; `CONSENT_REQUIRED` from any query/mutation → `session.requireConsent()` → A1.
- **UI kit** (`packages/ui` `Checkbox`, `ToggleGroup` + stories/tests) and **i18n** (`welcome.*` am/en, `LOCALES`,
  `LOCALE_NAMES`, `useLocale`).
- **e2e** (`e2e/welcome.spec.ts`, `welcome.ts`, screens/a11y/smoke/live/routes): AC flows, every A1 state in am/en.
- **Risk:** the key policy and "consented only after the 204" (`use-accept-consent.ts`); the gate's new redirect;
  `CONSENT_VERSION` vs the backend (contract request 009).
- **Your decisions (plan gate):** the drafted copy (en + draft am), rule 1 "Join before the drop starts · each drop
  shows its entry fee", `CONSENT_VERSION = "2026-11-21"` + request 009, no contracts sync now; **at review** (C1):
  `CONSENT_VERSION = "2026-11-19"`, drop-backend B04's current version.
- **Changed after the gate:** the switch shows "አማርኛ | English" (axe: visible text must be the name), not "አማ | EN".
- **Not done:** Terms/Privacy links (no pages exist), a "return to" deep link after consent, frames (not exported).

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests | PASS | `pnpm check` (turbo) |
| repo-script tests | PASS (92) | `pnpm run test` |
| am/en key check | PASS (5 `TODO(am)` listed, none new) | `node scripts/check-i18n.mjs` |
| contract types, Prettier, static-export source guard | PASS | in `pnpm check` |
| live build: static export + mock-free | PASS | `pnpm build` |
| size budget | PASS — **231.53–231.74 kB** per route, **234.82 kB** on `/welcome`, of 300 kB | `pnpm size` |
| live-build e2e | PASS (14) | `playwright test --project=live` |
| mock build + static e2e (smoke, axe, mocks, session, welcome) | PASS (84) | `pnpm build:mock && playwright test --project=static` |
| dev e2e (reused your running `pnpm dev`, checked it answered 200) | PASS (2) | `E2E_DEV=1 playwright test --project=dev` |
| Storybook build + stories (axe, 48 px, Amharic, 360 px) | PASS (54) | `pnpm storybook:build && E2E_STORIES=1 playwright test --project=stories` |

**Attempt 1** failed in the stories project only: `DesignSystem/Checkbox › Unchecked|Checked|Disabled` (am, en) — "touch
targets are at least 48 × 48 px": the native input was 24 × 24 (the 48 px label row doesn't count). Fixed in 436aaf6
(the input is the transparent 48 × 48 target; the 24 px box is drawn beside it); the stories project then passed 54/54.
**Attempt 2:** `pnpm verify` PASS end to end; no test passed only on retry. Unit tests: core-ts 132 (golden rows
unchanged), config 44, telebirr 15, live 16, api 332, i18n 16, ui 108, mini-app 67, repo scripts 92 — **822**.

**Final run, after the review fixes:** `pnpm verify` PASS end to end (exit 0); no test passed only on retry. Unit tests:
core-ts 132, config 44, telebirr 15, live 16, api 332, i18n 16, ui 110, mini-app 69, repo scripts 92 — **826**; e2e
live 14, static 84, dev 2 (your running `pnpm dev`, which answered 200), stories 56. Size **231.54–231.75 kB** per
route, **234.94 kB** `/welcome`. `pnpm screens --grep "welcome|Checkbox|ToggleGroup"` re-taken after the fixes (20 PNGs).

**Size** for the next perf review: **231.54–231.75 kB** per route, **234.94 kB** `/welcome` (final run; F03:
228.73–228.94). Every
route grew ~2.8 kB: the A1 copy in both languages (messages ship in every route) and the shared session/gate/QueryClient
changes; `/welcome` adds the screen, `Checkbox`, `ToggleGroup`, `Button` and the consent hook (~3.1 kB).

## Self-review

- **Server is right:** the session is marked consented only on the `204` (test holds the request: busy, still
  `consentRequired`); `/me` is invalidated, never patched; a language chosen before consent changes only the screen
  and cache until `LocaleSync` PATCHes it after consent and follows the answer (F02b). No money is shown.
- **Money:** no amounts on A1 (gate Q2); no "ETB" in the new copy (the i18n test checks every message); no `/ 100`,
  `toFixed`, `parseFloat` in the diff.
- **Clock:** not touched; no `Date.now()` or `setInterval` in the diff.
- **Idempotency:** one key per acceptance, created at the first tap, re-sent after `NETWORK`/`LOST` (tests assert the
  same key in the mock log, and the replay), new after a coded refusal (test); the 401 re-send reuses it (F02b).
- **New values:** `CONSENT_VERSION` (only in the consent body), `requireConsent()` (only from the app QueryClient's
  `CONSENT_REQUIRED`), `LOCALE_NAMES` (only the switch's labels) — grep: each used where it belongs.
- **Async tests:** waits target the asserted data (the mock log entry, the session snapshot, the alert text); the two
  "nothing was sent" checks wait 50 ms first and are backed by the positive checks that follow.
- **Static export:** no server features; `/welcome` has no query params; `static export (source) OK`; the mock build
  writes one HTML per route.
- **Boundaries and privacy:** `packages/ui`'s new components import nothing but their own package (stories use
  `@drop/i18n`); no phone number on A1; the redirect target is fixed (`/` or `/welcome`), never read from the URL.
- **Copy:** every string through `@drop/i18n` in am and en (18 new keys, approved drafts); no banned word; no
  `TODO(am)` on A1.
- **Screens:** unchecked, checked, sending, error, offline in am and en; Checkbox (3) and ToggleGroup stories in am
  and en; all at 360 × 800, no scrolling on A1 in either language.
- **Docs:** the plan's Files and AC → tests match the code (updated for `query-client.ts`, `e2e/welcome.ts`, the
  full-name switch).

## Tests proven

Each listed test was seen failing against a deliberate break, then the code was restored.

| Test | What was broken |
| --- | --- |
| `Checkbox.test.tsx › disabled keeps its value and focus and ignores taps` | `onChange` called while disabled |
| `Checkbox.test.tsx › the value follows the prop, not the tap` | the input made uncontrolled (`defaultChecked`) |
| `ToggleGroup.test.tsx › a tap on the selected option does nothing` | the `!selected` guard removed |
| `ToggleGroup.test.tsx › disabled keeps the selection and focus and ignores taps` | the `!disabled` guard removed |
| `session.test.ts › requireConsent() stores and publishes consentRequired…` | the `write` removed (not stored); the "already required" guard removed (published twice) |
| `session.test.ts › requireConsent() without a session does nothing` | the `!tokens` guard removed |
| `session-gate.test.tsx › CONSENT_REQUIRED … › from a query`, `› from a write` | `requireConsent()` not called; the mutation cache without `onError` (only `› from a write` failed) |
| `session-gate.test.tsx › CONSENT_REQUIRED … › any other refusal doesn't` | every `ApiError` called `requireConsent()` |
| `session-gate.test.tsx › a consented user on /welcome is sent to /, and A1 never shows meanwhile`, `› after consent the user is sent from /welcome to /, and not back` | `toHome` for anonymous only; the route rendered while redirecting Home (`if (toWelcome) return null`) |
| `session-gate.test.tsx › without a session (outside telebirr) /welcome sends you to /` | `toHome` for signed-in users only |
| `welcome.test.tsx › shows the six rules… Get started is locked until the box is ticked` | `disabled={false}` |
| `welcome.test.tsx › sends POST /me/consent once… consented only after the 204` | `markConsented()` before the request (also fails the four retry tests); no `/me` invalidation; the switch, the box or the busy label not locked/set while sending (each failed it) |
| `welcome.test.tsx › after a network failure… same key`, `› after a lost answer… replay with the same key` | a new key on every tap |
| `welcome.test.tsx › after a refusal… a new key` | the key never cleared after a definitive answer |
| `welcome.test.tsx › a new tap clears the alert while it sends` | the last failure kept in a ref and shown while the retry sends. (A first break, `isPending ||` removed, stayed green: TanStack already clears `error` on a new attempt, so that branch was redundant and is gone.) |
| `welcome.test.tsx › a double tap is one request` | the Button's tap latch and `busy` both removed (either alone still holds) |
| `welcome.test.tsx › changes the screen at once before consent, and is sent with PATCH…` | the switch's `onChange` a no-op; its `value` fixed to `am` |
| `welcome.test.tsx › keeps the language when nothing differs from the server: no PATCH` | no `/me` invalidation (the test waits for the refetch) |
| `ToggleGroup.test.tsx › is a named group of toggle buttons, each named by what it shows…` | (rewritten after the axe finding: asserts no hidden `aria-label`) seen failing against the earlier `aria-label={option.name}` version |
| `e2e/welcome.spec.ts › a first-time user … accepts and lands on /…`, `› the language chosen on A1 is saved … survives a reload` | `markConsented()` not called after the 204 (mock build rebuilt): both stay on `/welcome` |


**Review fixes** (each seen failing against the break, then passing restored):

| Test | What was broken |
| --- | --- |
| `consent-version.test.tsx › CONSENT_VERSION › names the A1 text…` (C1, Q6) | one Amharic consent string changed (`welcome.adult` + "።"); `CONSENT_VERSION` set back to "2026-11-21" |
| `welcome.test.tsx › useAcceptConsent (review SEC1) › … accept(false) sends nothing` | the `isAdult !== true` guard removed (two requests) |
| `welcome.test.tsx › A1 — accepting (AC 1) › shows the six rules…` (A1, A2, A3) | no focus on the heading; `role="list"` removed; the acceptance line moved after the button (each failed it) |
| `e2e/welcome.ts › reachA1State` action-in-view check, via `a11y.spec.ts › A1 checked…` (D4) | a page made 384 px taller without the sticky action area → "below the screen" (am, en); with it → pass. A first version (scroll height ≤ screen) caught the real Amharic offline overflow after the spacing fixes, which led to the sticky bar; a second version stayed green under the break because `check()`/`click()` scroll into view — it now measures at scroll 0 |
| Q1, Q2, Q3, Q5 | test changes themselves: the alert test ends settled; the locked-tap check is now "one request in all" (no 50 ms wait); the e2e no-PATCH check reads the log before the reload; a test renamed |

## Contract requests

- [009 — let the client read the current consent version (and the Terms and Privacy links)](../../contract-requests/009-consent-version.md)
  (new; revised at review against drop-backend's 0.1.3 on `task/B04`, which already answers the wrong-version 422,
  the replayed 204, `AGE_RESTRICTED` and the write-only consent gate). Needs a drop-backend task (B04 is the natural
  home). Until then A1 sends `CONSENT_VERSION = "2026-11-19"`, equal to B04's default.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 — the mock bridge logs in and lands on `/welcome` the first time, `/` after consent | MET | `e2e/welcome.spec.ts › … accepts and lands on /; a reload and /welcome stay on /` PASS; `welcome.test.tsx › A1 — accepting (AC 1)` (7) + `useAcceptConsent (review SEC1)` PASS; `session-gate.test.tsx › /welcome is only for a user who hasn't consented` (4), `› CONSENT_REQUIRED from any request…` (3) PASS; `session.test.ts › requireConsent()…` (2) PASS; `consent-version.test.tsx` PASS |
| 2 — the language switch persists via `PATCH /me/preferences` and survives a reload | MET | `e2e/welcome.spec.ts › the language chosen on A1 is saved…` PASS (log `[POST /me/consent 204, PATCH /me/preferences 200 {locale:"en"}]`, English after reload from `/me`); `welcome.test.tsx › A1 — the language switch (AC 2)` (2) PASS |
| 3 — A1 matches the design (am/en, unchecked, checked, sending, error) | MET against design-spec (no frames exported — Gaps) | `welcome-{unchecked,checked,sending,error,offline}-{am,en}.png`; axe PASS on every state; design-match PASS (7 MINOR, 6 fixed) |

## Screens

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| A1 | unchecked | `welcome-unchecked-am.png` | `welcome-unchecked-en.png` | design-spec §4 + plan decision 10 (no frame) |
| A1 | checked | `welcome-checked-am.png` | `welcome-checked-en.png` | yes |
| A1 | sending | `welcome-sending-am.png` | `welcome-sending-en.png` | yes (§3 busy pattern; box and switch locked) |
| A1 | error | `welcome-error-am.png` | `welcome-error-en.png` | yes (alert with icon above the button) |
| A1 | offline | `welcome-offline-am.png` | `welcome-offline-en.png` | yes (action area pinned; fits) |
| DesignSystem | Checkbox unchecked / checked / disabled | `DesignSystem-checkbox-*-am.png` | `…-en.png` | new component (Deviations) |
| DesignSystem | ToggleGroup language / disabled | `DesignSystem-togglegroup-*-am.png` | `…-en.png` | new component (Deviations) |

## Review findings

Panel: spec-verifier PASS, quality PASS, security PASS, design-match PASS, a11y-i18n PASS, perf-budget PASS,
contract-keeper FAIL (C1) → fixed. No BLOCKER; no re-review needed (only BLOCKERs trigger one).

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| C1 | contract-keeper | MAJOR | `CONSENT_VERSION = "2026-11-21"`, but drop-backend B04 (0.1.3, `task/B04`) answers 422 to any version but its current one (`2026-11-19`): every user stuck on A1 | Fixed in 1c2331d — your decision: `"2026-11-19"`; moved to `consent-version.ts`, pinned to the A1 text by `consent-version.test.tsx` (fails on a text or version change) |
| C2 | contract-keeper | MINOR | 009's `Session.consentVersion` would clash with `Me.consentVersion` (accepted version) | Fixed in 1c2331d: `requiredConsentVersion`, `Me.consentVersion` described |
| C3 | contract-keeper | MINOR | B04 already answers parts of 009 (422, 204 replay, `AGE_RESTRICTED`, write-only gate) | Fixed in 1c2331d: 009 narrowed to the current version + Terms/Privacy links |
| C4 | contract-keeper | MINOR | the "from a query" `CONSENT_REQUIRED` test answers a read 0.1.3 says isn't gated | Fixed in 1c2331d: marked defensive (both caches share the handler) |
| SEC1 | security | MINOR | the hook hard-codes `isAdult: true`; a future caller could claim it | Fixed in 1c2331d: `accept(isAdult)`, test |
| Q6 | quality | MINOR | the copy can change without a new version; e2e repeats the version | Fixed in 1c2331d (with C1): the pin test; e2e imports `CONSENT_VERSION` |
| Q1 | quality | MINOR | "clears the alert" test ends with a request in flight | Fixed in 1c2331d: waits until settled |
| Q2 | quality | MINOR | real-time sleeps (latch 550 ms ×4, two 50 ms negative checks) | Partly fixed in 1c2331d: the negative checks became positive counts; the latch waits stay (follow-up: fake timers with MSW) |
| Q3 | quality | MINOR | e2e "no PATCH before consent" read after the reload emptied the log | Fixed in 1c2331d: read before the reload |
| Q4 | quality | MINOR | `holdRequests` is one-shot and sticky, undocumented | Fixed in 1c2331d: documented |
| Q5 | quality | MINOR | gate test name says A1 never shows | Fixed in 1c2331d: renamed |
| D1 | design-match | MINOR | the two alerts look alike, no icon | Fixed in 1c2331d: `WifiOffIcon` / `InfoIcon` |
| D2 | design-match | MINOR | the switch's track is invisible on paper | Fixed in 1c2331d: white track, `border-line` |
| D3 | design-match | MINOR | Amharic title leaves one word on line 2 | Fixed in 1c2331d: `text-balance` |
| D4 | design-match | MINOR | nothing asserts A1 fits; headroom ~10 px | Fixed in 1c2331d: action-in-view check in every state; the action area is a sticky bar (decision 10's fallback) after the check caught a real overflow |
| D5 | design-match | MINOR | the checkbox's 6 px radius is an arbitrary value | Follow-up: a named radius token is a design-system decision (styles.css, design-spec §3, asks first) |
| D6 | design-match | MINOR | locked checkbox dims only the box, the switch dims all | Fixed in 1c2331d: the whole checkbox row dims |
| D7 | design-match | MINOR | the ToggleGroup story is the same in am and en, no locked state | Fixed in 1c2331d: starts on the story's locale; `Disabled` story + STATE |
| A1 | a11y-i18n | MINOR | `<ol>` loses its list role in Safari | Fixed in 1c2331d: `role="list"` |
| A2 | a11y-i18n | MINOR | the acceptance line is read after the button | Fixed in 1c2331d: moved before the button |
| A3 | a11y-i18n | MINOR | focus lost when A1 replaces the route | Fixed in 1c2331d: the heading takes focus on mount |
| A4 | a11y-i18n | MINOR | `→`, `=`, `·` read badly aloud (design copy) | Follow-up for the copywriter pass |
| S1 | spec-verifier | MINOR | no Deviations section for the full-name switch; F2 differs | Fixed (this report: Deviations, Follow-ups) |
| S2 | spec-verifier | MINOR | plan Files missing `messages.test.tsx` | Fixed (plan) |
| S3 | spec-verifier | MINOR | AC table names paraphrased; 17 keys, not 18 | Fixed (plan) |
| P1 | perf-budget | MINOR | `/welcome` code loads only after sign-in → redirect (~2 round trips on 3G) | Follow-up: prefetch `/welcome` when consent is likely (needs the session to say "no stored session"; F12) |
| P2 | perf-budget | MINOR | both catalogs ship in every route (+0.43 kB here) | Follow-up (F02b's P2): lazy inactive locale |

Notes (no decision needed):
- A request in flight before the `204` that answers `CONSENT_REQUIRED` afterwards would send a just-consented user back
  to A1 (security note). Under 0.1.3 only writes answer it and A1 sends none before consent; the next consent ends it.
- After a 5xx (`INTERNAL` → `UNKNOWN`) the consent may already be recorded while A1 says "We couldn't save that"; the
  retry re-sends the same key, and 0.1.3 answers a repeated acceptance with 204 (contract-keeper note).
- A consented user who opens `/welcome` directly sees A1 briefly while the session signs in, then goes Home (perf note;
  the exported HTML shows A1 for first-time users on 3G).
- After consent `/me` is fetched once for the consent and once more after a language PATCH (perf note): background,
  nothing waits on it.
- Once 0.1.3 is synced, `AGE_RESTRICTED` at sign-in has no screen in design-spec §6 (F02b's session).

## Gaps

- **No design frames:** A1 was compared with design-spec §1–§4 and the approved plan only; the pixel match with the
  Claude Design frame is unverified until the frames are exported.
- **Contract 0.1.3 isn't synced:** the code follows our 0.1.1 copy; C1's version and the 0.1.3 answers come from
  reading drop-backend's `task/B04` branch, not from a sync or a live backend. `consent-version.test.tsx` pins the
  text, but nothing checks the server's `CONSENT_VERSION` setting (request 009).
- **A live build has no session yet** (F02b: telebirr bridge names), so A1 runs only against the mock bridge and API.
- **Amharic** (`welcome.*`) is a draft awaiting the native copywriter; any change needs a new consent version with
  drop-backend.
- Screenshots come from desktop Chromium (ADR-F07); Android's Ethiopic font and TalkBack/VoiceOver behaviour (the
  heading focus, the alert) are checked in F12's UAT.
- Nothing flaky: no test passed only on retry.

## What changed

- A1 Welcome at `/welcome`: six rules, a privacy note, an 18+ checkbox and "Get started" → `POST /me/consent`
  (`CONSENT_VERSION = "2026-11-19"`, pinned to the A1 text), one Idempotency-Key per acceptance until a definitive
  answer, locked until the `204`, inline offline/generic alerts, a pinned action area; the language switch
  ("አማርኛ | English") is local before consent and saved with `PATCH /me/preferences` right after it.
- Consent routing: a consented or signed-out user on `/welcome` goes Home; `CONSENT_REQUIRED` from any request sends
  the user back to A1 (`session.requireConsent()`, the app QueryClient).
- `packages/ui`: `Checkbox` and `ToggleGroup` with stories and tests; `packages/i18n`: the A1 copy in am and en,
  `LOCALES`, `LOCALE_NAMES`, `useLocale`.
- e2e: the first-launch flow and the language flow in a mock build; every A1 state screenshotted and axe-checked in
  am and en, each asserting the action is on screen.
- Contract request 009 (read the current consent version; Terms/Privacy links), revised against drop-backend's 0.1.3.

## Deviations from the design

- **No frame:** A1's layout is plan decision 10, built from design-spec §1–§4 and the F03a tokens; the copy is the
  draft you approved at the plan gate (design-spec §7 copy has no A1 strings).
- **Language switch shows full names, "አማርኛ | English"**, not "አማ | EN" (the gate's preview; design-spec §4 F2 says
  "Language (አማ/EN)"): with short labels and the full names as hidden labels, axe's `label-content-name-mismatch`
  (WCAG 2.5.3) failed. F10's Settings row inherits this (Follow-ups).
- **Rule 1 has no amount** ("Join before the drop starts · each drop shows its entry fee") instead of the design's
  "Pay {fee} to join": A1 has no drop, the fee comes from the API and may be 0 (design-spec §8.5; your Q2 answer).
- **No Terms or Privacy links:** no page or URL exists; A1 states the privacy point and the acceptance in text
  (request 009 asks for the URLs).
- **New components** not in design-spec §3: `Checkbox` (6 px corners, below the token radii — D5 follow-up) and
  `ToggleGroup`.
- **The action area is pinned** at the bottom (decision 10's fallback): Amharic with an alert needs a few pixels of
  scroll at 360 × 800.

## Follow-ups

- **drop-backend:** request 009 (a readable current consent version — `Session.requiredConsentVersion` or a public
  read — and Terms/Privacy URLs); B04's 0.1.3 also answers most of request 001 — update 001 when 0.1.3 is synced.
- **Contracts sync** (its own PR): drop-backend `main` is at 0.1.2 (a `balanceCapSantim` description), `task/B04` at
  0.1.3 (consent, `AGE_RESTRICTED`, declared 401/403/422, replay). After syncing 0.1.3: an `AGE_RESTRICTED` screen at
  sign-in (design-spec §6 has none), and A1 sends `requiredConsentVersion` once 009 lands.
- **Copy:** the native copywriter reviews `welcome.*` (all drafts) and the symbols read aloud (`→`, `=`, `·`, A4);
  any change to the consent text needs a new `CONSENT_VERSION` together with drop-backend's setting.
- **F10:** the Settings language row reuses `ToggleGroup` with the full names (design-spec F2 says "አማ/EN" — update
  the spec or the component; design-spec asks first) and links Terms/Privacy once 009 gives URLs.
- **Design system:** a named radius token for the checkbox (D5); list `Checkbox` and `ToggleGroup` in design-spec §3.
- **Perf:** prefetch `/welcome` while a first sign-in runs (P1, F12); load the inactive language lazily (P2, with
  F02b's P2).
- **Tests:** fake timers for the button's tap latch in `welcome.test.tsx` (Q2: ~2 s of real waits).
- **A "return to" deep link** after consent (a shared drop link lands on Home after A1), ROUTES-only if built.
- Export the Claude Design frames into `docs/design/frames/` so A1 can be compared pixel for pixel.

