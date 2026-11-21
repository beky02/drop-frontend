# F02c — report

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

## Contract requests

- [009 — the current consent version, `consentRequired`, `/me/consent`'s errors](../../contract-requests/009-consent-version.md)
  (new, plan gate Q3): needs a drop-backend task; until then A1 sends `CONSENT_VERSION = "2026-11-21"`.
