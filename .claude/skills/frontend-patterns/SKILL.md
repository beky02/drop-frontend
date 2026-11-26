---
name: frontend-patterns
description: House patterns for the DROP mini-app and admin — contract-typed API calls and query hooks, chargeable actions with one idempotency key, live state from useLiveDrop, the server-offset clock, error codes to screens, money in santim, routing under static export, i18n, privacy and tests. Use when writing or reviewing feature code.
user-invocable: false
---

# Frontend patterns

Follow these unless the task's plan records a reason not to. They are written from CLAUDE.md, KICKOFF §3,
TDD §6/§9 and the F01–F05 specs. **When F01–F05 land, the task that builds each layer updates this file
with the real paths and points at its code as the worked example** (F04 Home is the first full slice).

## Layers (read path)

```
contracts/openapi.yaml ──pnpm contract:sync──▶ packages/api/src/schema.d.ts   (generated, never edited)
contracts/ws-events.schema.json ──────────────▶ packages/live/src/ws-types.ts  (generated, never edited)
packages/api      createApiClient({ baseUrl, getToken }) · unwrap() · toProblem()/ApiError ·
                  newIdempotencyKey()/idempotencyHeader() · shouldRetryQuery/shouldRetryMutation · query hooks
apps/miniapp/src/features/<area>/   hooks that compose packages/api + packages/live; no fetch here
packages/ui       presentational components; props in, no data fetching
apps/miniapp/app/<route>/page.tsx   "use client"; reads ?id= with useSearchParams inside <Suspense>
```

Worked example of the API layer: `packages/api/README.md` and `packages/api/src/client.test.ts` (F01b). Worked
example of a screen on queries: Home, `apps/miniapp/src/features/home/` (F04a) — shared keys in
`packages/api/src/queries.ts` (`dropsQuery` keyed by tab and session, `walletQuery`), nothing fetched before the
session settles (`useHomeSession`), each state from `States`, card actions as links, and `home.test.tsx` against the
shared mock through the app's real wiring.

- The mini-app's client is `api` from `apps/miniapp/src/lib/api.ts` (F01d): in mock mode it waits for the MSW
  worker and talks to `MOCK_BASE_URL`. Never import `msw` or `@drop/api/mocks*` in the mini-app outside
  `src/lib/mocks.ts` (lint): a static import would ship the mocks in a live build. Playwright picks scenarios with
  `sessionStorage["drop.mocks"]` before load or `window.__dropMocks.use(…)` (`packages/api/README.md`).
- Every request goes through the generated client. No hand-written `fetch`, no hand-written DTOs: types
  come from `Schemas["DropDetail"]` etc. Wrap every call in `unwrap()` so queries and mutations throw an
  `ApiError` (its `.problem` is what screens read). The `QueryClient` default (`apps/miniapp/app/providers.tsx`)
  retries queries only on `NETWORK` or a 5xx.
- TanStack Query keys include every input (drop id, status tab, locale). Server data stays in the query
  cache or the live snapshot; never copy it into component state or a context.
- Routes are static: link with `{ pathname: "/drop/live", query: { id } }`; never a dynamic segment. From
  F21, build drop links with `apps/miniapp/src/lib/links.ts` (`?code=`, falling back to `?id=`), and see the
  V2 routes in `docs/v2/routes.md`.
- **Client state (ADR-F11):** zustand only for what the client owns:
  - toasts, device prefs (sound, hide balance), UI memory (a filter, a fold);
  - one small store per concern, in `features/<area>/` or `src/state/` when shared, read through selectors;
  - never server data or anything derived from it (use the query), never a token, key, phone or handle;
  - persisted only through the never-throwing, versioned storage wrapper;
  - addressed sheets (`?sheet=`) stay in the URL;
  - the session, tab and locale stores are not migrated.
- **Fake server:** MSW handlers, fixtures and queries live per area (from F22), and the house order for a new
  operation is: contract → query in `packages/api/src/queries/<area>.ts` → MSW handler in its area file →
  feature. In live mode nothing marked `x-implemented: false` is called or sent (from F23).

## Session and telebirr (F02b)

- `apps/miniapp/src/lib/api.ts` builds `api` and `session` together: every request carries the session's access
  token, and a 401 triggers one shared `POST /auth/refresh` and one re-send of the same request (same
  Idempotency-Key), only for the same identity. After a hand-over (F02d), the 401 comes back and the screen shows its
  error. Features never read tokens, never call `/auth/*`, never refresh themselves.
- **The wait for a token is bounded (F05d),** so don't add a timer around it: refresh and exchange end within 20 s
  each, telebirr's `getAuthCode()` within 60 s (`SESSION_TIMING`), so a wait can be 80 s, or 100 s after a refused
  refresh. A refresh without a usable answer spends its token, so the next 401 is a telebirr sign-in, which is a
  hand-over as it begins: expect the route to remount. Don't move that hand-over later: money reads "identity still
  current" as "no sign-in has begun" (a cancelled top-up's release; F05e's review). Automatic sign-ins stop at 3 in 15
  minutes with the sign-in error (F05e).
- `useSession()` (`src/lib/session-gate.tsx`) → `{ status, consentRequired }`. `status` is `anonymous` outside
  telebirr (a browser): public reads only. `SessionGate` (in `providers.tsx`) owns consent routing — a first-time
  user goes to `/welcome` (A1), anyone else on `/welcome` goes to `/` — and shows a failed sign-in with a retry.
  A1 (`src/features/welcome/`, F02c) calls `session.markConsented()` on the `204` of `POST /me/consent`. A
  `CONSENT_REQUIRED` answer to any query or mutation calls `session.requireConsent()` (`createAppQueryClient`,
  `src/lib/query-client.ts`), so screens never map that code themselves. Use the app's QueryClient in tests that need
  it.
- Tokens live in memory and `sessionStorage["drop.session"]` only — never `localStorage`, a cookie, the URL or a
  log. The telebirr bridge comes from `loadTelebirr()` (api.ts): chosen at build time, never from `isInTelebirr()`.
  `pay(payload)` gets the top-up order's `telebirrPayload` unchanged and returns the sheet's outcome only — then poll
  `GET /wallet/topups/{orderId}` for the money (TDD §2.2).
- Shared query keys and options live in `packages/api/src/queries.ts` (`queryKeys.me`, `meQuery(api)`).
- **Whose data (F02d).** `useSession().identity` changes once when the session hands over to another identity: a
  refused refresh or a spent refresh token's 401, the automatic sign-ins' limit, a fall to `anonymous`, or a sign-in
  after `anonymous` or an error. It doesn't change on the first sign-in, a refresh or consent. On that change the app
  removes every query answered for the user's token
  (`isUserScopedKey`, next to `queryKeys`) and rebuilds the live client. A new key in `queryKeys` gets a row in
  `queries.test.ts`. A key that isn't a spectator's read counts as the user's. A user-scoped read is enabled by
  `useSettledSession().signedIn`, so the same publish re-renders it onto an empty query. Never keep a user's data
  outside the query cache (a module variable, `localStorage`) where a hand-over can't reach it. The exception is what
  money mustn't forget (F04d: a top-up's record, a join's key and open sends): `sessionStorage`, named by `Me.userId`
  and read only for that user.
- **On a hand-over the route remounts (F02e).** `SessionGate` keys its route on `identity`, so a screen's own state
  (a finished `useMutation`, refs, an open sheet) starts fresh for the next identity. A component above
  `SessionGate` (in `providers.tsx`) that keeps per-user state must reset it on `identity` itself, as `LocaleSync`
  does.
- **Spectator reads send no token (F02e).** A query whose key says `signedIn: false` is a factory in
  `packages/api/src/queries.ts` that strips the token (`asSpectator`, internal to the package), as `dropsQuery` and
  `dropQuery` do. The answer cached for spectators is then never one user's, even when a retry lands after a sign-in.
- **A tap is its identity's (F04c).** The session protects one request: after a hand-over its 401 comes back (F02d
  D9, F02e E6). It can't protect the action: a retry, a poll or the step after an `await` is a new request and takes
  whoever is signed in then. So every write does it itself: `const acting = useActingAs(session)` at render
  (`src/lib/acting-as.ts`), `as: acting` in the mutation's variables, `middleware: as.middleware` on each request.
  Before starting anything after an `await`, check that the screen is still mounted and `acting.current()`.

## Writes that charge (join, bid, top-up, return)

- Create the key (`newIdempotencyKey()`) **when the user taps**, keep it with the action (in the mutation
  variables), send it with `params: { header: idempotencyHeader(key) }`, and send the **same** key on every
  retry of that action: `useMutation({ retry: shouldRetryMutation })` retries once on `NETWORK` with the same
  variables.
- **An action ends only on a definitive answer**: a 2xx or a coded problem. After `NETWORK` or `UNKNOWN`
  (`isOutcomeUnknown(error)`: no usable answer, a gateway 504, an unreadable 2xx body) the server may have
  done it. Keep the key; "Try again" on G3 or the generic error re-sends the same variables
  (`mutate(mutation.variables)`), never a new tap — a new key there can return money twice. Only after a
  definitive answer is the next tap a new action with a new key. Never word G3 as "you weren't charged".
- Join after a low-balance top-up (A4b → telebirr → back) reuses the original join key. The page may reload
  on return from telebirr, so keep the pending key in `sessionStorage`, keyed by owner and drop id, restored with
  `isIdempotencyKey()`. Keep it through `NETWORK`, `UNKNOWN`, 429, `INSUFFICIENT_FUNDS`, the top-up and a 401/403
  (the session and consent checks run before the replay, so they don't say the first attempt didn't charge). Keep
  "may have charged" with the key, from the moment a send leaves (`markSent`, F04c): while it is there a 403, a
  FLAG_OFF or a 404 reads as unknown (F04d) and nothing but a 200/201 clears the key, across taps, Back and reloads. Otherwise clear it on 200/201 or
  any other coded answer (`JOIN_CLOSED` → G5). Whether telebirr reloads or relaunches the WebView is still unconfirmed
  (drop-backend `docs/telebirr.md`): the stored key covers a reload, and a relaunch only if it keeps `sessionStorage`.
- **Worked example: the join (F04b).** `useJoin` (`apps/miniapp/src/features/join/use-join.ts`) owns the mutation, the
  key (`join-key.ts`: `sessionStorage["drop.join.<userId>.<dropId>"]`) and the resends; the page (`features/drop/detail-screen.tsx`)
  owns which sheet or page shows (`JoinView`, from the server's answers via `viewAfterJoinError`), so a sheet can come and
  go without losing the lock or the key. A4b's top-up is `useTopup` (`features/topup/use-topup.ts`) with its own new
  key, then `join()` again — which picks the stored key. `join.test.tsx` is the test pattern: `mock.log` keys, `held`
  requests for the busy state, `join:LOST`/`join:NETWORK` for the replay, a reload as a second render on the same storage.
  `money-actions.test.tsx` is the pattern for Back and a hand-over mid-action (`leave()`/`back()`, `handOver`).
- **Never two top-ups telebirr may both pay (F04d).** One record per owner (`pendingTopups.of(userId)`): `begin()`
  before sending, `open()` before telebirr's sheet; not saved → not sent, no sheet. A button without an amount only
  checks: it never orders, opens a sheet or joins. Label and amount come from the record or the running create, never
  component state. PENDING, no answer, 401, 403, 429, 5xx → keep. FAILED, EXPIRED, a cancelled sheet, the owner's 404 →
  release (contract request 014 asks whether the first three are final).
- Join keys and open sends are kept per owner and drop: `joinKeys.of(userId)` (F04d).
- Steps of one flow are one `Sheet` with `step` (A4 → A4b → Joined): focus moves to each new title and never falls to
  the page. Its primary is the same `<Button>` throughout, so its 500 ms tap latch carries over: a double tap on "Pay"
  can't also tap "Top up" or "Go to waiting room" (tests wait `TAP_LATCH_MS` before the next step's tap).
- Auto-retry (`shouldRetryMutation`) is safe only where the contract documents a replay for a repeated key:
  join (0.3.0: a same-key retry returns the stored 201; a 200 is `ALREADY_JOINED` from another key — treat both as
  joined). Bids replay their first decision, 201 **or** 409 (0.4.0); top-ups and returns opt in once drop-backend
  documents it (F01b report, Contract requests).
- 429 `RATE_LIMITED` (0.4.0) changed nothing: resend the same variables (the same key) after `Retry-After`, the
  button busy throughout, never shown as the action failing — `retry: shouldRetryRateLimited`, `retryDelay: (_, e) =>
  rateLimitDelayMs(e) ?? 0` (`toProblem` puts the header on the problem as `retryAfterS`; waits over 10 s are left to
  the user). Worked example: `useDropAlerts()` in `apps/miniapp/src/features/home/use-home.ts`.
- The button shows the price (`Bid · ETB 2`, `Pay ETB 10 & join`) and goes to `sending` with
  `aria-busy="true"` until the server answers. It can't fire twice: `<Button busy={mutation.isPending}>` (F03a)
  ignores taps while busy and latches a double tap until `busy` changes; a `Sheet`'s `primary.busy` also stops
  Escape and the scrim from hiding the answer. The `QueryClient` runs with
  `networkMode: "always"` (`queryClientConfig()`), so an offline tap fails fast. A retry still pauses while the page
  is hidden and is sent when it shows, so it can fire late: that is why it carries its tap's `Acting`.
- No optimistic update. On `201`, invalidate the affected queries (me/wallet, the drop, registrations) —
  and on an unknown outcome too (`onSettled`), since the server may have charged; in the live room the `you`
  event is the truth.
- First bid in a drop shows the max-spend sheet (C1) once per drop; max spend comes from the API, never
  computed from constants.

## Live room

- Components read `useLiveDrop(dropId)` (`@drop/live`, F05a — every field in `packages/live/README.md`) under the
  mini-app's `AppLiveProvider` (`src/lib/live.tsx`, F05b); nothing else opens a socket. `useLiveDrop(null)` opens
  nothing. The provider already refetches `GET /drops/{id}/me` and `GET /wallet` after snapshots and on a cancelled or
  postponed drop (`queryKeys.dropMe`), and swaps the client when the session's identity changes (F02d): read the
  user's state from `you` when it is there, else from `dropMeQuery`; never refetch it per message yourself.
- The clock: `remainingMs(now)` from the hook (core-ts with `serverOffsetMs`, frozen while paused), driven by the
  one shared `useNow(250)` ticker — or `ClockCapsule` with `snapshot.deadlineAt` and `serverOffsetMs`. `remainingMs`
  is a function, so `useLiveDrop` never re-renders on a tick; only the clock capsule and bottom bar do.
  `serverOffsetMs` is `null` until the first pong: show the placeholder, never a countdown from the phone's clock.
  A screen that doesn't follow the drop's socket has no server clock (contract request 010): show a date and time in
  Addis with `useFormatDate()` (`@drop/i18n`: "Starts Nov 21, 8:00 PM"), never a countdown (F04 plan Q1). The waiting
  room follows it, so it counts down to `startAt` with `StartCountdown` (`@drop/ui`, F07a) and the socket's
  `serverOffsetMs`, showing the date until the first pong.
- `connection`: `stale` (nothing for 3 s) → C10, bid button `off`; `offline` with no snapshot → G3; `connecting` → G1.
  `0:00` greys the button, but the server's `TOO_LATE` (with `lateByMs`) is still shown when it comes.
- `bidsUsed`, `spent`, `nextFee`, `balance`, `isLeader`, `todaySpent`/`dailyLimit` come from `you` (the private
  `you` events) only. It is `null` after every resubscribe until the next one (contract request 005): keep the button
  locked meanwhile; the app's `onSnapshot` refetch (`GET /drops/{id}/me`, `GET /wallet`) is the stopgap.
- Compose the bar and feed from the F03b kit in `@drop/ui` (`packages/ui/README.md`): `ClockCapsule` (`mode`,
  `deadlineAt`, `serverOffsetMs`), `PhaseBar`/`PhaseBadge`, `StatusLine`, `SpendBar`, `BidButton` (one place in the
  tree for every state, `sending` from `mutation.isPending`), `FeedRow` in a `<ul>`, `LeaderRow`, `haptic()` on the
  server's answer. They take santim and the API's `phoneMask`; the state comes from the server, never the tap. The
  "send or show 0:00" check on tap uses a fresh `Date.now()` (F06 spec note).

## Errors

```ts
const problem = toProblem(error); // typed `code` from the contract (packages/api/src/problem.ts)
switch (problem.code) {
  case "INSUFFICIENT_FUNDS": return showLowBalance(problem.shortfallSantim); // A4b / C9a (may be undefined)
  case "TOO_LATE":           return toastTooLate(problem.lateByMs);           // C8
  case "JOIN_CLOSED":        return showState("G5");
  case "NETWORK":            return showState("G3");                          // C10 in the live room
  case "UNKNOWN":            return showGenericError();                       // status/rawCode if the server answered
  // …every row of design-spec §6
}
```

Network and stale socket → G3 (C10 in the live room). Unknown codes show the generic error with a retry.
Switch on `code`, never on the message. The extra fields exist only on their own code, and are optional:
handle `undefined`.

## Money, numbers, privacy

- Santim integers end to end; `formatEtb(santim, locale)` only at render (`ETB 1,250`). No `/ 100`, no
  floats, no literals for fees or max spend. An amount inside wrapping text (a sheet row, a stat, a note) goes through
  `noBreak()` (`@drop/ui`) so "ETB" never ends one line with the number on the next; a one-line button label doesn't
  need it. Two amounts read "{from} to {to}" (`join.range`), never a bare "–" (a11y A7).
- The maths is in `@drop/core-ts` (F02a, `packages/core-ts/README.md`): `feeFor`/`nextFee`/`cumulativeSpend`/
  `maxSpend` from the API's `ladderSantim` and `entryFeeSantim` (prefer the API's `maxSpendSantim`, `nextFeeSantim`
  and `spentSantim` where it sends them), `limitCheck` for display only, `newDeadline`/`phaseIndex`/`nextPhaseAt`
  for the practice engine, and `remainingMs` + `formatCountdown` for every countdown (rounds up: `0:00` only at
  the deadline). `nowMs` is always `serverNowMs({ clientNowMs, serverOffsetMs })`; while PAUSED, the pause's
  server time. Bad input throws `RangeError` — never catch it to show a number anyway.
- Phone numbers: `phoneMask ?? t("…numberHidden")` ("Verified telebirr user · number hidden"). Only the
  user's own number, on E1/E2, is ever shown in full. `maskMsisdn` (first national digit + last 2) is only for
  the user's own number; other users get the API's `phoneMask` only, and a `null` from either means the
  numberHidden copy — never the input.

## Strings, tokens, layout

- Every string through `useT()` (typed: a key not in `en.json` fails typecheck) with keys in `packages/i18n` for `am`
  and `en`; ICU `{placeholders}`, never concatenation. `TODO(am)` is allowed while a native copywriter reviews, and
  `pnpm check` (`scripts/check-i18n.mjs`) reports it and fails on a missing key or a differing placeholder.
- Amounts in copy: messages never write "ETB"; pass the formatted amount —
  `const etb = useFormatEtb(); t("live.bid", { fee: etb(feeSantim) })` → `Bid · ETB 2`. Lists are numbered keys
  (`t("detail.rules.0", { fee })`).
- The locale is the user's `/me` preference (`LocaleSync`); change it with `useChangeLocale()`
  (`src/features/locale/`), which PATCHes and applies the server's answer — never `setLocale` directly from a
  screen.
- Never use: bet, chance, luck, jackpot, win big (design-spec §7).
- Tailwind utilities from the `packages/ui` tokens, never a raw hex: Tailwind's default palette is removed, so
  only token colours exist (table in `packages/ui/README.md`). V2 code uses the handoff's names (`bg-stage`,
  `text-text-2`, `text-h1`, `rounded-pill`, `shadow-card`), with `rounded-v2-card`, `rounded-v2-btn`,
  `text-v2-body` and `text-v2-title` for the four V1 still holds; V1 code keeps the `v1-*` names
  (`text-v1-secondary`, `shadow-v1-sheet`) and its own until F36. `src/tokens.test.ts` fails a file that mixes
  them. Compose screens from `@drop/ui` (`Button`, `Sheet` + `SheetRows`, chips, `Switch`, `Toast` in a `ToastSlot`, `Banner`, `Tabs`, `BottomNav` with `next/link` as its `Link`, `DropCard`, `LedgerRow`,
  `Stepper`) before styling anything by hand. Every edge state is `<States state=…>` (G1 `loading`, G2 `empty`,
  G3 `offline`, G4 `paymentFailed`, G5 `joinClosed`, G6 `onBreak` with the live room's real `serverOffsetMs` or `null`
  elsewhere (its end as a date in Addis, F10a D2) and `excluded` for `EXCLUDED` (`/me.excludedUntil`), G7 `unreachable`
  with the user's own masked number): its buttons are callbacks and its `…Busy` flags come from the mutation. Amharic ≥ 13 px, line-height ≥ 1.5
  (`text-small`/`text-micro` switch to 13/20 under `lang="am"`). Touch targets ≥ 48 px; check 360 × 800.

## Practice drop

`packages/practice` imports only `core-ts`, `ui`, `i18n`. Bots are labelled ("Practice bot", `Bot_1`…), the
purple "Practice drop · no money, no prize" banner is always shown, and it never touches `api` or `live`.

## Tests

- `core-ts`: Vitest parametrised over the golden CSVs, every row, 0 skipped, exact integers — read with
  `readGolden(name, columns)` (`packages/core-ts/test/golden.ts`), which fails when the backend adds a column the
  test doesn't check; worked example `packages/core-ts/src/clock.test.ts`.
- Components: Testing Library; assert visible text and exact amounts (`"ETB 1,250"`), states and
  `aria-busy`.
- API behaviour: the shared mocks, never hand-written handlers or fixtures —
  `const mock = setupMockServer()` (`@drop/api/mocks/node`; `listen`/`reset`/`close` in the hooks), a client on
  `MOCK_BASE_URL`, the sample data by `FIXTURE_IDS` (Selam_42, ETB 85, live Galaxy A17, upcoming LG 55" TV, D1–D4).
  Set state through `mock.db`, error codes through `mock.use("join:INSUFFICIENT_FUNDS")` (every declared code, plus
  `<alias>:NETWORK`; `{ once: true }`), and assert on `mock.log` — e.g. the same `Idempotency-Key` on the retry and
  on the A4b re-join. Test "Try again" after an unknown outcome against `<alias>:LOST` (the server charged, the
  answer was lost): the retry must get the replay, and the balance moves once. Fake timers go in `beforeEach`; the
  sample data is built at the test's clock on first use. A scenario only one feature needs is that feature's: build it on `mock.db`/`mock.use`, and
  never return a field the contract lacks (`packages/api/README.md`, Mocks; worked example `src/mocks/store.test.ts`).
- Live: `@drop/live/testing` — `createFakeLive({ serverOffsetMs, latencyMs })` and its `WebSocket` for
  `createLiveClient`, the shared MSW mock with `liveUrl: FAKE_LIVE_URL` for tickets, `liveStory()` builders and the
  scripted sequences (`gapScript`, `duplicateScript`, `disconnectScript`, `silentScript`); always
  `validate: createSchemaValidator()` (`@drop/live/validate`); fake timers, no sleeps. Assert the spec's numbers as
  literals (3 s stale), not `LIVE_TIMING`. Worked example: `packages/live/src/client.test.ts`.
- Live in a browser (F05b): the mock build's tickets point at `e2e/fake-live-server.ts` (127.0.0.1:4175; Playwright and
  `pnpm dev` start it), which replays the same scripts on real sockets. Give each test its own scope and drive it
  through `e2e/live.ts`: `useLiveScope(page, scopeFor(testInfo))` before `goto`, then
  `fakeLive(request, scope).play("gap", dropId)`, `.drop()`, `.refuse(ms)`, `.pushRaw(…)`, `.state()` (connections,
  client frames, subs, contract violations, `lastSentAt`). Measure live timings from the server's `lastSentAt` and
  the page's clock (`whenConnection`), not from the test runner. Chromium logs a refused handshake as a console
  error itself: allow exactly one per refused connection. Worked example: `e2e/live-socket.spec.ts`.
- Screens: `e2e/screens.spec.ts` → `pnpm screens` → look at the PNGs in am and en at 360 × 800; axe runs
  in `pnpm verify`.
