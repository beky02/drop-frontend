# F07a — report: the waiting room (B1)

## Review brief

- **What:** `/drop/wait?id=` (B1) built on `GET /drops/{id}` and the live socket. A countdown to the start on the server's
  clock, the joined count from `registered` events, a readiness card (core-ts `maxSpend − spent` against the balance;
  no Top up, plan gate Q2), the SMS switch, and a single `router.replace` to `/drop/live?id=` on `started`.
  Files: `apps/miniapp/src/features/wait/` (`wait-screen.tsx`, `readiness.ts`, `leave-for.ts` + tests),
  `app/drop/wait/page.tsx`, `routes.ts`.
- **Kit:** `packages/ui` `StartCountdown` (+ story, test). `packages/live`: `LiveClient.resync` / `useLiveResync` (the
  backlog's re-`sub` row) and `liveStory().scheduled`. `packages/i18n`: `wait.*` in en and am.
- **Where the risk is:** the gate's way out (`WaitGate`: sticky `leaving`, once-per-target ref, the registration rule
  D4 and its after-mount guard, D5's one `resync`); the card's numbers (`readiness.ts`); the countdown's offset.
- **The user's decisions (plan gate):** Top up hidden (Q2); the card copy as proposed (Q3); built on contract 0.10.0 (Q4).
- **Not done on purpose:** B2–B4 and any top-up; "Leave drop"; limit warnings and free bids in the card; REST polling at
  0:00; the live room's own routing.
- **Size:** about 2,100 added lines, of which roughly 1,250 are tests, e2e and docs.

## Automated gate

`pnpm verify` passed on the first run (`e00bec5` + docs), with the user's `pnpm dev` up on :3000 (it answered 200; the
gate reused its fake live server, scoped per test).

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), Vitest | PASS: api 444, core-ts 140 (golden rows unchanged), config 57, telebirr 15, i18n 19, ui 464, live 221, miniapp 811, scripts/e2e 118 = 2,289 | `pnpm check` |
| i18n keys | PASS: am has every en key with the same placeholders (the 1 `TODO(am)` is main's `admin.signInTitle`) | `node scripts/check-i18n.mjs` |
| contract types, Prettier, static export (source) | PASS | `pnpm check` |
| live build + static export (out) | PASS: one HTML per route | `pnpm build` |
| size-limit (live build) | PASS: `/drop/wait` **258.62 kB** gz (new screen; was the placeholder), `/drop/live` 267.77 kB (266.95 at F06g: +0.82 kB for `resync`), `/drop` 266.63, `/` 258.4; all under 300 kB | `pnpm size` |
| Playwright live build | PASS 14 | `playwright test --project=live` |
| Playwright mock build (smoke, axe, flows) | PASS 272, incl. the 28 waiting-room axe runs and `wait-room.spec.ts` | `playwright test --project=static` |
| Playwright dev | PASS 2 | `E2E_DEV=1 playwright test --project=dev` |
| Storybook (axe, 48 px, Amharic, 360 px) | PASS 242, incl. the 4 `StartCountdown` stories × am/en | `E2E_STORIES=1 playwright test --project=stories` |
| Screens | 28 `wait-*` + 8 `DesignSystem-StartCountdown-*` PNGs | `pnpm screens --grep "wait-\|StartCountdown"` |

No test passed only on a retry.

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

## Self-review

- **Server is right:** the card reads the server's `you` (else REST, the live room's `useRoomUser`), and shows no
  number before one answers. The way out waits for the server's status (`started`, a snapshot, REST), never the
  phone's 0:00. The SMS switch shows `/me`'s value or its own answer, and `/me` is invalidated, never patched.
- **Money:** santim end to end; `useFormatEtb` + `noBreak` only at render; no `/ 100`, `toFixed` or `parseFloat` (diff
  grep); max spend from core-ts `maxSpend` over the API's ladder and entry; no 168, 10 or 2 literal in app code.
- **Clock:** `StartCountdown` uses core-ts `remainingMs` with the socket's `serverOffsetMs` on the shared `useNow(250)`.
  Before the first pong it shows the date. No `Date.now()` in core-ts, no new `setInterval`.
- **Idempotency:** no chargeable action on the page. The SMS PATCH sends a new key per tap, which a test asserts.
- **New values:** `startAt` (snapshot, else drop) feeds both the product line and the countdown. The count is the
  snapshot's, else the drop's. Ladder and entry come from the snapshot, else the drop. Balance, spent and bids used
  come from the user state. The "Your balance" row shows the balance, "All N bids" shows `maxSpend − spent`, and the
  sentence shows `needed`: each place checked in `ReadinessCard`.
- **Async tests:** each assertion follows the run that delivers its data (`run(50)` after the reply, a held `/wallet`
  asserted before and after release, `fake.subs` read after the resync's reply).
- **Static export:** query param route, `useSearchParams` in `<Suspense>`, the page only renders `WaitRoute`; no Server
  Actions, cookies, middleware or rewrites (the gate's static-export check).
- **Boundaries and privacy:** no phone number shown. `packages/practice` untouched. `packages/ui` has no `api`/`live`
  import (lint).
- **Copy:** every string through `@drop/i18n` in en and am; no banned word (diff grep); no `TODO(am)`.
- **Screens:** 14 states × am/en at 360 × 800, plus the 4 `StartCountdown` stories. I looked at ready-some (am, en),
  days (am), starting (en), checking (am), ready-none (am), ready-error (en) and sms-error (en).
- **Docs:** plan's Files list (+ `playwright.config.ts`) and the AC → tests names match the code.
- **Found in this review and fixed (test first):** a cached `GET /drops/{id}/me` from before the join could send a just-
  joined user to Detail before the snapshot came. Now only an answer fetched after this page mounted counts (row in
  Tests proven). Polish: the SMS error moved inside its card (an empty status line left a double gap).
