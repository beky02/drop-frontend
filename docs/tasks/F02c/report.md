# F02c — report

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

## Contract requests

- [009 — the current consent version, `consentRequired`, `/me/consent`'s errors](../../contract-requests/009-consent-version.md)
  (new, plan gate Q3): needs a drop-backend task; until then A1 sends `CONSENT_VERSION = "2026-11-21"`.
