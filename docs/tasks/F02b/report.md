# F02b — report

## Tests proven

Each new acceptance test was seen failing against a deliberate break, then the code was restored.

| Test | What was broken |
| --- | --- |
| `check-i18n.test.mjs › fails on an en key missing from am, and names it`, `› fails on arrays that differ…` | the missing-key branch disabled (`if (false)`). First version stayed green (the key was still named, as invalid ICU): assertions now name the reason (`am live.leading: missing`) |
| `check-i18n.test.mjs › fails on a placeholder that differs in type`, `› collects argument names and types…` | arguments compared by name only |
| `check-i18n.test.mjs › passes the real messages and lists their TODO(am) keys`, `› allows TODO(am) but reports it…` | TODO(am) keys not collected |
| `check-i18n.test.mjs › fails on a message that isn't valid ICU` | parse errors swallowed (`args: []`). First version stayed green (reported as differing placeholders): now asserts `not valid ICU` |
| `check-i18n.test.mjs › fails on an am key that en doesn't have…` | the extra-am-key check disabled |
| `provider.test.tsx › maps the contract's locales…` | `toAppLocale` mapped `om` to English |
| `provider.test.tsx › notifies subscribers only when the locale changes` | every `setLocale` notified; then none did (also fails `› follows setLocale…`) |
| `provider.test.tsx › caches the locale and nothing else`, `› follows setLocale…` | the cache write removed |
| `messages.test.tsx › renders in English / Amharic with amounts from formatEtb` | `useFormatEtb` returned `String(santim / 100)` |
