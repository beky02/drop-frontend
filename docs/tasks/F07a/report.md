# F07a — report: the waiting room (B1)

## Tests proven

Each test was seen failing against the break, then passing once restored.

| Test | What was broken |
| --- | --- |
| `client.test.ts` › resync › "one more sub on the open socket…" | `resync` without the "a `sub` is still waiting" guard: 3 subs instead of 2 |
| `react.test.tsx` › "useLiveResync asks the followed drop's channel…" | the hook called `resync` only for a `null` drop: 1 sub instead of 2 |
| `readiness.test.ts` › "every bid covered, exactly or more…" + "matches core-ts for every ladder…" | the coverage loop's `<=` → `<` (a balance that exactly pays a bid covered one fewer) |
| `readiness.test.ts` › "matches core-ts…" + "a spend above the drop's maximum…" | `remaining = maxSpend − entry` instead of `− spent` |
| `StartCountdown.test.tsx` › "counts down … the offset is applied" | the server offset replaced by 0 |
| `StartCountdown.test.tsx` › "at the start: 0:00 and Starting now…" | `starting` always false |
| `wait-room.test.tsx` › AC 2 "started (twice…) replaces the page once" | no once-per-target guard (the test's router is a new object per render, as a re-render could be): 2 `replace` calls |
| `wait-room.test.tsx` › AC 2 "started (twice…)" (the late SCHEDULED snapshot) | the way out not sticky (`target` instead of `leaving`): the waiting room came back |
| `wait-room.test.tsx` › AC 2 "wait → live on one app…" | the live channel released at once between routes (no 1 s linger): the live room opened a new channel, whose `sub` this test's fake answers with the old SCHEDULED room, and sent the user back to `/drop/wait/`. It proves the room is on the waiting room's channel with `started` applied. The same break left `e2e/wait-room.spec.ts` green, as it should: there a later `sub` gets the started drop, as from a real server. |
| `wait-room.test.tsx` › D5 "the socket says spectator, REST says joined…" + "asks once per visit…" | no `resync()` call: 1 sub instead of 2 |
| `wait-room.test.tsx` › D5 (both) | D4 decided from the socket alone: sent to Detail though REST said joined |
| `wait-room.test.tsx` › "a cached not-registered answer from before the join doesn't send a joined user away" | written red against the first version (found in my own review): REST's cached `isRegistered: false` from before the join sent a just-joined user to Detail before the snapshot came; green once only an answer fetched after mount counts |
| `e2e/wait-room.spec.ts` › "started opens the live room once, with no waiting room after it" | `router.push` instead of `replace`: history grew from 2 entries to 3 (Back would land on a waiting room for a started drop). Chromium, mock build |
