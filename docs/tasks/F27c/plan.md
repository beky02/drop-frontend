# F27c plan: You're in (C4) and the real-backend join flow

**auto-approved** (chain mode, lane B, 28 Nov 2026). The owner's answers came with the PM's message (27 Nov 2026,
README's owner's notes, `docs/v2/money-copy.md`). The lead's size: M, about 2 h, no split.

## Understanding
After a pay join, the player lands on You're in (`/drop/joined?code=`, else `?id=`). It confirms the server's answer
and nothing else. It shows the title, the sub, the product with its date line, and the countdown to the start on the
server-offset clock. It shows the entry the server says was paid (`GET /drops/{id}/me` `entryPaidSantim`) and the
balance from a wallet read made after the join, never the balance minus the fee. The sub says an SMS is coming only
when `Preferences.smsReminders` is on. Anyone the server doesn't list as joined goes back to Detail.
`e2e/live-backend.smoke.ts` also gets the same journey in the app's own screens against drop-backend: Detail, the
join, then You're in.

## Doc conflicts and decisions
- **D1: the sub.** The frame's `doneSub` sits under the title, and money-copy's `join.doneSub` "Replaces 'We'll remind
  you before it starts.'", which is that line. So with SMS on the sub is `join.doneSub` ("We'll text you 15 minutes
  before it starts."). With SMS off it is "The drop starts {when}." (the spec). The frame's reminder card (the
  `remindL` chips) is removed (O21; money-copy "removed"). The frame and money-copy settle this, so there is no owner
  question. The lead proposed keeping the sub and putting `doneSub` in the chips' place, but money-copy's "Replaces"
  rules that out.
- **D2: only fresh reads decide.** `useJoin` invalidates `wallet` and `dropAll(id)` fire-and-forget (`use-join.ts`
  onSettled), so C4 can mount with the pre-join `wallet` and `dropMe` still in the cache. C4 reads both with
  `refetchOnMount: "always"` and uses them only once `isFetchedAfterMount` is true. "You're in!", the entry paid and
  the "not joined" redirect wait for a `dropMe` read that landed after C4 opened. The balance row shows a placeholder
  until a wallet read lands after C4 opened (AC 2: a stale balance never shows). If an invalidation's refetch is
  already in flight, TanStack shares it. That fetch started after the 201, so it is fresh too.
- **D3: where C4 sends a player it can't show.**
  - Not joined (`dropMe.isRegistered` false) or signed out → `replace` to Detail (the spec).
  - Joined and LIVE or PAUSED (at open, or the socket says it started) → `replace` to the room (`/drop/live/?id=`,
    as Detail's links do until F28).
  - Joined and ended or cancelled → Detail, whose bar says "See the result".
  - Not found → the not-found state (EmptyState + "See upcoming drops"), as Detail's.
  - Error → G3, offline → the offline state, each with a back link and Try again.
  - Loading → a skeleton with the sr-only page title.
  These are routing calls, not product rules (the lead's proposal, trimmed to one rule per case).
- **D4: the page's h1** while C4 loads or can't show the drop is the sr-only `detail.title` ("Drop details"), as on
  Detail. It never says "You're in!" before the server does (rule 2). Loaded, the h1 is "You're in!". The routes row
  gets `headingKey: "detail.title"`: the route loop opens `?id=demo-drop`, which is not available.
- **D5: the clock.** Starts-in is core-ts `remainingMs` on the shared `useNow()` ticker (250 ms), with the offset from
  `useLiveDrop(drop.id, { lifecycleOnly: true })`'s pong. Before the first pong it uses the phone's clock
  (`?? 0`), exactly as Detail does (F27b gap L6, already in the backlog). The socket's start, pause, end or move
  re-reads the drop (Detail's pattern, review L2).
- **D6: the copy.** New group `join.joined.*` (as F27b's `join.sheet.*`). The V1 keys `inTitle`, `inBody`, `r15`,
  `r1` and `sms` still serve the unrouted V1 hosts.
  - Money lines (`paidL`, `balNow`, `doneSub`) are pasted from money-copy.md (`existing` / `approved`).
  - The rest comes from the handoff's `join` namespace (`doneTitle` → `title`, `startsIn`, `toRoom` → `toWaiting`,
    `other`, `invite`).
  - `sub` reuses today's `inBodyNoReminders` text ("The drop starts {when}." / "ጨረታው {when} ይጀምራል።").
  - Close is `common.close`.
  - `doneSub`'s Amharic keeps TODO(am-review) in the report (JSON has no comments).
  - No pending line ships: `join.notCharged` is not on C4.
- **D7: "Invite a friend"** uses the kept native share (`features/drop/use-share.ts`, imported) with Detail's toasts
  (`detail.copied`, `detail.shareFailed`). F31 builds the sheet.
- **D8: files outside `owns`** (for the PM: one is lane A's):
  - `apps/miniapp/src/features/drop/drop-detail.tsx`: pay success goes to `/drop/joined` (F27b plan D9 says "F27c
    switches it"), plus its test `drop-detail.test.tsx`. Lane B's own F27b files.
  - `e2e/detail.ts`: C4's helpers beside Detail's (lane B's own F27b file).
  - `e2e/live-demo.spec.ts` (**lane A's**, F28a): after "Pay ETB 10 & join" the demo journey now lands on You're in,
    so it waits for "You're in!" and taps "Go to waiting room" (client navigation: a reload resets the mock). About
    3 lines at `:329-333`. The PM resolves this against F28a at merge.
- **D9: a postponed drop on C4** shows the new time in the date line and the countdown, but not the moved line. The
  spec doesn't ask for it (follow-up). A free drop shows "Entry paid ETB 0", the M5 question, still the owner's.
- **D10: the smoke** signs in by seeding `sessionStorage["drop.session"]` with the API login's tokens (the app's own
  session store: phone login's screens are F33). Then it runs `/drop/?id=` → Join → the tick (decided from `GET /me`'s
  `entryFeeAcknowledged`) → Pay → C4 in the live build. It checks the 201, that the tap's `Idempotency-Key` is a v4
  UUID, that "Entry paid" equals the 201's fee and that "Balance now" equals `GET /wallet` afterwards, all through core-ts
  `formatEtb`. drop-backend's seed has one open drop, so the app's join replaces F25's API join (as built, review S1).
  The API then replays the app's own key and body: the stored 201 comes back and nothing more is charged. If the API is
  still down at the final verify, the run goes under Gaps (the PM's instruction).
- **D11: after the review (Q1, L2, L3, Q4).**
  - A read that landed after C4 opened stays on screen: a later refetch that fails (focus, the socket's re-read) never
    hides it. `useAnsweredHere` latches on the query's `dataUpdateCount` since the page opened.
  - The read states (offline, G3, not found) show only while there is nothing to show.
  - The socket's own LIVE or PAUSED goes to the room, even before the drop's re-read agrees.
  - The Detail redirect waits for the drop's read and replaces the page once.
  - A failed wallet read offers Try again (`common.tryAgain`), never the cached balance (M1, Q2).
## Design
- Route `app/drop/joined/page.tsx` → `<WithMessages add={PAGE_MESSAGES.joined}>` → `features/join/joined-screen.tsx`
  `JoinedRoute`:
  - `<Suspense>` + `useDropId()`. Resolving → loading; error → offline; none or unavailable → not found.
  - `useSettledSession`.
  - `dropQuery(api, id, signedIn)`.
  - `dropMeQuery(api, id)` and `walletQuery(api)`, each with `refetchOnMount: "always"` and gated on
    `isFetchedAfterMount` (D2).
  - `meQuery(api)` for `preferences.smsReminders`. Until `/me` answers, no sub; on an error, the SMS-off sub.
  - `useLiveDrop(id, { lifecycleOnly: true })` for the offset and the lifecycle (D5).
- Screen (V2Joined):
  - A 52 px bar with close × (48 px) → `/`.
  - The mint check disc, the h1 and the sub.
  - A white card:
    - the product row: thumb 52 px on the stage, name, and `useDateLine(startAt, serverNow)`;
    - "Starts in" with `CountdownBoxes`;
    - a divider, then "Entry paid" ✓ `etb(entryPaidSantim)` in green and "Balance now" `etb(balanceSantim)` (a
      placeholder until fresh).
  - Pinned at the bottom: primary "Go to waiting room" → `/drop/wait/?id=` (V1 room until F29), then quiet "See other
    drops" → `/drops/` and quiet "Invite a friend" with the share icon (native share).
  - Page background paper, the card white.
- Amounts: `entryPaidSantim` (server), `balanceSantim` (the fresh wallet), both through `useFormatEtb()`. No
  arithmetic.
- Query keys: unchanged (`queryKeys.wallet`, `dropAll(id)` ⊃ `dropMe`, `me`). No new invalidation.
- Idempotency: C4 has no chargeable action. The join's key stays F27a's.
- Error codes: drop `NOT_FOUND`/`VALIDATION` → not found; `NETWORK` → offline; else G3 (Detail's mapping). A `dropMe`
  error → the same states.
- i18n (en + am), `join.joined.*`: `title`, `sub`, `doneSub`, `startsIn`, `paidL`, `balNow`, `toWaiting`, `other`,
  `invite`.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
| --- | --- | --- | --- | --- |
| V2Joined | /drop/joined | SMS off | e2e: Detail `?sheet=join` → Pay (MSW), `me.preferences.smsReminders` false | joined-sms-off-{en,am} |
| V2Joined | /drop/joined | SMS on | the same, `smsReminders` true | joined-sms-on-{en,am} |
| — (D4) | /drop/joined | not available (route loop, `?id=demo-drop`) | routes.spec.ts | route-drop-joined-{en,am} |
| — (D3, D11) | /drop/joined | loading (held `dropMe`), not joined, signed out and ended → Detail, LIVE → room (at open and on the socket's start), offline, G3, a failed wallet read (Try again), a failed refetch after showing | unit tests (`joined-screen.test.tsx`) | — |

## Files
- `apps/miniapp/app/drop/joined/page.tsx`: the page renders `JoinedRoute`.
- `apps/miniapp/src/features/join/joined-screen.tsx`: C4 (new).
- `apps/miniapp/src/features/join/joined-screen.test.tsx`: AC 2 (new).
- `apps/miniapp/src/routes.ts`: the `/drop/joined` row (`headingKey`, task F27c).
- `apps/miniapp/src/lib/page-messages.ts`: the `joined` row (`join`, `detail`).
- `packages/i18n/src/messages/join/{en,am}.json`: `joined.*`.
- `apps/miniapp/src/features/drop/drop-detail.tsx`, `drop-detail.test.tsx`: pay success → C4 (D8, outside owns).
- `e2e/detail.ts`: `JOINED_STATES`, `reachJoinedState` (D8, outside owns).
- `e2e/detail.spec.ts`: C4's states.
- `e2e/live-demo.spec.ts`: the journey through C4 (D8, lane A's file).
- `e2e/live-backend.smoke.ts`: the app's join flow.
- `docs/tasks/F27c/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | test | how it proves it |
| --- | --- | --- |
| 1 | `e2e/detail.spec.ts` `joined-sms-off-{en,am}`, `joined-sms-on-{en,am}` | `checkScreen()` at 360×800 after a real pay join in the mock build |
| 2 | `joined-screen.test.tsx` "the balance is a wallet read made after You're in opened, never the cached one" | the cache holds the pre-join balance and the server the new one: the old one never renders, the new one does |
| 2 | … "entry paid is the server's" | `dropMe.entryPaidSantim` set apart from the drop's fee: the row shows the server's |
| 2 | … "the SMS line only with smsReminders on" | on → `doneSub`, no "The drop starts"; off → the reverse |
| 2 | … "not joined → back to Detail" (and a stale cached `isRegistered: false` doesn't bounce a joiner) | `replace` called with Detail's href; with a stale cache and a joined server, no replace |
| 2 | … "a running drop goes to the room" | LIVE → `replace('/drop/live/?id=')` |
| — | `drop-detail.test.tsx` "… a pay join lands on You're in" | `push('/drop/joined/?code=…')` |
| 3 | `pnpm smoke` output in report.md (or Gaps) | the live build against drop-backend |
| 4 | `pnpm verify` summary in report.md | — |

## Risks
- **Money:** a stale balance or a "joined" before the server says so. Covered by D2's tests: each is broken once
  (`isFetchedAfterMount` dropped) and must fail. No arithmetic on amounts.
- **Live and clock:** Starts-in through core-ts with the pong offset; one shared ticker, no `setInterval`.
- **Privacy:** C4 shows no phone number.
- **Bundle:** C4 doesn't import the join sheet or `use-join`. `/drop/joined` stays under 290 KB (`pnpm size`).
- **Cross-lane:** `e2e/live-demo.spec.ts` (D8). It's a small hunk, named for the PM.

## Out of scope
- The moved line on C4 (D9).
- The share sheet (F31).
- The V2 waiting room (F29).
- The bid in the smoke (B20).
- "Today" capitalised mid-sentence in `useDateLine` (F27b D9 follow-up; `packages/i18n/src/format.ts` is outside owns).
- The bare-amount formatter.
- The "Free" line.

## Sub-tasks
None (M, about 2 h).
