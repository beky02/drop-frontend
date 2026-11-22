# F05f — plan

**Plan gate (22 Nov 2026): approved by the user,** who also accepted SEC4, C4 and CK1, and the three-reviewer pass. The user already chose the scope (22 Nov 2026): accept L3 and fix L1 only, in
about 30 minutes. One approach, nothing prototyped.

## Understanding

The ticket's 10 s timer looks at the session only when it fires, so token work that started and ended inside those
10 s counts as a dead network: a false `offline` (L1). F05e's attempt sampled every second, which missed short work
(LC1) and slowed recovery after a freeze (LC2). The fix is to be told when work begins and keep main's single timer.
When the identity changes, and all money code, stay exactly as they are.

## Doc conflicts and decisions

- **L3:** accepted by the user. design-spec §6 and §1.3 stay broken for that one case, recorded as a deviation.
- **SEC4, C4, CK1:** to be accepted as main's behaviour at this gate. SEC4 and C4 each released a cancelled top-up's
  order when fixed (F05e), so they wait for F04e part B.
- **X2 (approved in F05e):** a fresh 10 s after session work, 20 s without work in all.
- Contract stays 0.5.0. No design-spec §8 correction applies.

## Design

- `session.ts`: `onWork(listener)`, called by `track()` once the work is in flight. It publishes nothing: no snapshot,
  no identity change, no render.
- `live.tsx`: passes it to the client as `onSessionWork`, next to `waitForSession`.
- `client.ts` `connect()`: one timer of `min(10 s, 20 s − idle so far)`. Work at the start, or a call from
  `onSessionWork`, stops the timer and banks the idle time (`performance.now()`). When the latest work ends, it is
  armed again. No sampling and no counting of timer fires. The subscription ends with the attempt and with an abort.
- Without `onSessionWork`, work is seen at the attempt's start and when the timer fires, and the 20 s total still
  applies (corrected after the review, S-2).

## Screens and states

None new: `connecting`, `live` and `offline` (C10 / G3), asserted in tests.

## Files

| File | Why |
| --- | --- |
| `packages/live/src/client.ts`, `client.test.ts`, `README.md` | the timer |
| `apps/miniapp/src/lib/session.ts` | `onWork` |
| `apps/miniapp/src/lib/live.tsx`, `live.test.tsx`, `token-wait.test.tsx`, `README.md` | the wiring and its test |
| `docs/tasks/F05d`, `F05f`, `F06`, `README.md` | statuses: F05d done, F06 unblocked |

## Acceptance criteria → tests

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `client` it.each "work that ends at %i ms, then 9.9 s of network, connects" | 1, 300, 900, 7,000, 9,500, 9,999, 13,000 ms |
| 1 | `client` "a slow 401, a short refresh and a slow resend connects" | LC1's 6100/800/4000 and 9050/600/1000 |
| 1 | `client` "20 s idle in all", "a hung ticket: 10 s" | X2, literal times |
| 1 | `client` "throttled timers don't stretch the 10 s" | LC2: timers held to 2 s steps still abort at 10 s |
| 1 | `client` "an ended or closed attempt leaves no timer and no listener" | teardown, LC8 |
| 1 | `token-wait` "a short refresh between a slow 401 and a slow resend: live, never offline" | the real session through the app |
| 2 | this plan | L3, SEC4, C4 and CK1 accepted |
| 3 | `features/topup/refresh-handover.test.tsx` | unchanged and passing |
| 4 | F05d's spec, F06's note | statuses |

## Risks

- **Live:** a timer or listener outliving its attempt, or work announced during teardown. Both tested.
- **Money and security:** `onWork` carries no data and can't change the session. No money file changes.
- **Bundle:** a few hundred bytes, recorded from size-limit.

## Out of scope

L3, SEC4, C4, CK1, F04e, a sync, the e2e scope flake, and a device check of frozen timers (F12).

## Sub-tasks

None: about 40 lines of code and 120 of tests.

**Review:** one pass by live-clock, quality and spec. Money, security, contract and perf are skipped, with the user's
yes at this gate: no request, storage, identity, money or API change, and size-limit measures the bundle.
