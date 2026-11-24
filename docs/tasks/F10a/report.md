# F10a — report

## Tests proven
| Test | What was broken to see it fail |
| --- | --- |
| `store.test.ts` › "a raise at or below the pending one keeps its time; a new raise restarts the shared wait" | red before the fix: every raise restarted `pendingEffectiveAt` |
| `store.test.ts` › "a break never shortens the one already running" | red before the fix: a 24 h break replaced a 30-day one |
| `store.test.ts` › "amounts must be integer santim within the contract's range" (30001, 200001 added) | red before the fix: no maximum, 200 |
| `States.test.tsx` › "without a server clock: the end as a date and time in Addis, no timer and no ticker" (+ its Amharic twin) | the date branch replaced by the countdown on offset 0 (the phone's clock) |
| `States.test.tsx` › "an exclusion by DROP: the account is paused, its end or none" | the break's title shown for `excluded` |
| `LimitBar.test.tsx` › "amber from 80 % of the limit, red at it…" | `≥ 80 %` changed to `> 80 %` |
| `SettingsRow.test.tsx` › "a link named by its label, described by its subtitle…" | `aria-labelledby` removed (the name then includes the subtitle) |
| `join.test.tsx` › "ON_BREAK shows G6 with the problem's breakUntil as a date in Addis…" | the problem's `breakUntil` ignored (only `/me.breakUntil`, null) |
| `join.test.tsx` › "EXCLUDED shows the paused account with /me.excludedUntil, read again after the answer" (+ "without an end time") | the `/me` invalidation after `ON_BREAK` / `EXCLUDED` removed |
| `bid.test.tsx` › "EXCLUDED: G6 for a paused account, counted down to /me.excludedUntil" | `excluded={false}` in the live room |
| `settings.test.tsx` › "a tap saves with a new key and the switch moves only once the server answered and /me was read again" | (a) the switch shown flipped while saving (optimistic); (b) `onSettled` not waiting for the re-read |
| `settings.test.tsx` › "OFF for a new user…", "ON when the server says so…" | the switch's `checked` inverted from the server's value |
| `settings.test.tsx` › "no switch before /me has answered…" | defaults (`showMaskedPhone: false`…) shown while `/me` loads |
| `settings.test.tsx` › "a save that fails leaves the server's value and says so" | the switch's failure left out of the alert |
| `limit-input.test.ts` › "is the contract's maximum for each limit" | the monthly maximum changed to 300 000 |
| `limit-input.test.ts` › "with a pending raise: … at most the pending one keeps its time" | `≤ pending` changed to `< pending` |
| `limit-input.test.ts` › "\"2.5\" is not a whole amount" | decimals let through the parser |
| `limits.test.tsx` › "a raise shows the pending value and when it takes effect; the limit stays until then" | the pending raise shown as the limit in force |
| `limits.test.tsx` › "nothing changes before the server answers and /me is read again" | `onSettled` not waiting for the re-read (the sheet closed on the answer) |
| `limits.test.tsx` › "no answer: … the same key …" and "a break is taken only from its sheet, with one key (the same on Try again)…" | a new key on every confirm |
