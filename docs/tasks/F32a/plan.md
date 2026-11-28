# F32a plan: the notifications inbox and the bell

**Auto-approved** (`/task F32 auto`, chain mode, lane mode; the PM's start message 28 Nov 2026). The lead's scope: F32 is
L, ~5–6 h, past ~4 h, so split: **F32a** (H3 and the bell, ~2–2.5 h, this plan) and **F32b** (the claim, ~3 h, next).

## Understanding
`/me/notifications` lists the player's notices newest first (`GET /me/notifications`, pages of 50), each written by us
from its `type` and `params`. A tap marks the row read (`POST /me/notifications/read {ids}`, not awaited) and opens its
screen; "Mark all read" marks everything up to the newest row loaded. Tabs All · Unread (`?unread=true`), the alerts
line from `preferences.newDropAlerts`, and every state (empty, Unread empty, loading, error, offline, Coming soon). The
bell reads `Me.unreadNotifications`, so the Me query refetches on focus, every 60 s and after a read. B22 isn't built:
everything runs on the mocks, and live mode says "Coming soon".

## Doc conflicts and decisions
- **D1: the split** (the lead). Two specs: `docs/tasks/F32a/spec.md`, `docs/tasks/F32b/spec.md`; F32 is their parent.
  The PM adds their board rows (lane mode).
- **D2: copy** (`docs/tasks/F32/copy.md`): the handoff's lines as written (§2.18), the approved money lines, and the
  drafts, **all approved by the owner on 28 Nov 2026** (the Amharic keeps TODO(am-review)).
  - `outbid` and its sub are one approved line split at its "·" (the frame's title and sub); `outbidSub` is left out
    when `nextFeeSantim` is null (no fee to show, no line invented).
  - **Question 1 (the owner):** DROP_CANCELLED carries no refund amount, so the row shows the approved line's first
    half only, and contract request 023 asks for the amount.
  - DEMO_CREDIT's money line (`demo`) is approved.
- **D3: an item the app can't write** (an unknown `type`, or a known one missing what its line needs: no
  `productName`, no `handle` for OUTBID or WINNER_ANNOUNCED, no `startAt` for DROP_STARTING or DROP_POSTPONED, no
  `amountSantim` for DEMO_CREDIT, no drop `code`/id for a drop link) renders the generic row: the product's name (or
  "Notifications", the screen's title) and its time, no link, no button role (AC 1).
- **D4: keys** (rule 5; the contract takes an Idempotency-Key on every read call): one new key per tap, for a row and for
  Mark all read; TanStack's own retry (no answer) resends the same variables, so the same key.
- **D5: the counts.** "Unread · {n}" from `unreadCount`; "All" without a count (the API has no total; the owner said
  the same for My drops).
- **D6: the time on a row** is the date line (05 §7.8: "Today, 9:00 AM", "Yesterday, …"), not the board's "1 min ago"
  (02-rules §15: relative words, then the 12-hour time). Its now is the shared ticker's (`useNow`): no socket on this
  page gives a server offset, and a past instant's day word is all it decides.
- **D7: Mark all read** sends `{all: true, upTo: <id of the first row of the first page loaded>}` (the newest the
  player has seen, on either tab), and is off while nothing is unread or one is in flight; after the 204 both tabs
  and `/me` are invalidated (never patched, rule 2).
- **D8: the bell's policy** is `meBellRefetch` in `queries/me.ts` (`refetchOnWindowFocus: "always"`, because the shell
  reads it with `staleTime: Infinity`, and `refetchInterval: 60_000`, paused in the background). It is spread on the
  bell's one reader, the shell's `useShellAccount` (`shell/use-shell-data.ts`), not on `meQuery`: TanStack runs one
  interval per observer, so a policy on `meQuery` would poll once per reader (quality review Q1). The cache is shared,
  so every reader shows what the bell's reads bring. A read call invalidates `/me` too.
- **D9: the mock's `GET /me`** derives `unreadNotifications` from the notifications store, as it derives
  `consentRequired` (`mocks/areas/me/handlers.ts`, F30's file, same lane: one line).
- **Live mode:** the client's gate refuses `GET /me/notifications` (B22) with NOT_AVAILABLE_YET → "Coming soon"
  (`me.soon`, copied); the reads aren't sent.

## Design
- **Contract → API:** `queries/notifications.ts`:
  - `keys.notifications(tab)` = `["notifications", tab]` (user-scoped by default); root `["notifications"]` for
    invalidation;
  - `notificationsPagesQuery(api, tab)`: `infiniteQueryOptions`, `unread: true` only on Unread, `cursor` from
    `nextCursor`;
  - `markNotificationsRead(api, {key, body})`.
- **Mocks** (`mocks/areas/notifications/`):
  - fixtures: the 4 notices the rest of the sample agrees with (an outbid in the live drop, its start 15 minutes before,
    D2's winner, D1's unclaimed prize; 2 unread). `otherTypeNotices()` makes the other 4 (a cancel, a postpone, a claim
    update, demo money) for the tests and the "every type" screen (contract review C1–C4);
  - store: `notifications`;
  - handlers: GET newest first, `unread` filter, cursor pages of 50, 422 on a bad cursor; POST `{ids}` (unknown ids
    ignored) or `{all, upTo}` (every item at or before `upTo`'s `createdAt`), 204, 422 for any other body (`serve`
    guards and replays the key).
- **Feature** (`features/notifications/`):
  - `notifications-screen.tsx`: the route (`?unread=` in `<Suspense>`), BackBar + Mark all read, the tabs, the list,
    "Show more", the alerts line (`RowLink`-like link to `/me/`), the states;
  - `components/notification-row.tsx`: `rowOf(item)` → icon, title, sub, href (or the generic row), and the row: a
    `next/link` with the unread dot (named "Unread" for screen readers) or a plain `div`;
  - `components/notifications-tabs.tsx`: All · Unread, as My drops' tabs;
  - `use-mark-read.ts`: the two writes and their invalidations.
- **Deep links** (`dropHref`, `?code=` first): OUTBID → `/drop/live`; PRIZE_WAITING → `/claim`; DROP_STARTING,
  DROP_POSTPONED → `/drop/wait`; WINNER_ANNOUNCED → `/drop/result`; CLAIM_UPDATE → `/claim/status`; DROP_CANCELLED →
  `/me/transactions/?group=REFUND`; DEMO_CREDIT → `/me/transactions/?group=TOPUP`.
- **Money shown:** OUTBID `params.nextFeeSantim` and DEMO_CREDIT `params.amountSantim`, through `formatEtb()` only.
- **Error codes:** the list's NETWORK → offline, NOT_AVAILABLE_YET → Coming soon, anything else → GenericError. A failed
  Mark all read → `common.errorTitle` under the bar (the button again); a failed row read → nothing (the row stays
  unread on the next read).
- **i18n:** the `notifications` namespace (copy.md's F32a rows); the page loads `notifications` and `me` is not needed.
- **Route:** `app/me/notifications/page.tsx` → `NotificationsRoute`; `routes.ts` gets `headingKey`.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Notifications | `/me/notifications/` | All, every type (2 unread) | the sample | `notifications-all-{en,am}` |
| V2Notifications | `?unread=true` | Unread | the sample | `notifications-unread-{en,am}` |
| V2NotificationsEmpty | `/me/notifications/` | empty | the store emptied | `notifications-empty-{en,am}` |
| V2Notifications | `?unread=true` | Unread empty | every item read | `notifications-unread-empty-{en,am}` |
| — | `/me/notifications/` | loading | the GET held | `notifications-loading-{en,am}` |
| — | `/me/notifications/` | error | scenario 500 | `notifications-error-{en,am}` |
| — | `/me/notifications/` | offline | scenario NETWORK | `notifications-offline-{en,am}` |
| — | `/me/notifications/` | Coming soon (live before B22) | the client's gate, which a mock build doesn't run: `notifications.test.tsx` only | — |

The alerts line: On in `all` (the board's), Off in `unread` and the empty states (the sample's `newDropAlerts: false`).

## Files
- `apps/miniapp/app/me/notifications/page.tsx`: the route.
- `apps/miniapp/src/features/notifications/notifications-screen.tsx`, `use-mark-read.ts`,
  `components/{notification-row,notifications-tabs,notification-icons}.tsx`, tests `notification-row.test.tsx`,
  `notifications.test.tsx`.
- `packages/api/src/queries/notifications.ts` (+ `notifications.test.ts`), `queries/me.ts` (D8: `meBellRefetch`).
- `apps/miniapp/src/features/notifications/me-refetch.test.tsx` (AC 3: the shell's reader, through `useShellAccount`).
- `packages/api/src/mocks/areas/notifications/{fixtures,store,handlers,requests}.ts`.
- `packages/i18n/src/messages/notifications/{en,am}.json`.
- `e2e/notifications.spec.ts`.
- `apps/miniapp/src/routes.ts` (the row's `headingKey`), `apps/miniapp/src/lib/page-messages.ts` (the entry).
- **Outside `owns`** (all one-line or one-row changes):
  - `packages/api/src/mocks/areas/me/handlers.ts`: D9, `GET /me`'s `unreadNotifications` from the inbox (F30's area,
    same lane);
  - `packages/api/src/mocks/contract.test.ts`: the sample's Me now has 2 unread (was 0);
  - `apps/miniapp/src/shell/app-shell.test.tsx`: the bell's two tests read the inbox-derived count (F24's file);
  - `apps/miniapp/src/shell/use-shell-data.ts`: the bell's reader spreads `meBellRefetch` (D8; F24's file, one line);
  - `packages/api/src/mocks/index.ts`: re-exports `otherTypeNotices` for the tests (one line);
  - `packages/api/src/queries.test.ts`: the two new keys' rows in the user-scoped table;
  - `packages/i18n/src/format.ts`: a `clock` date format ("8:00 PM", 12-hour) for `starting`'s `{time}`;
  - `packages/api/src/mocks/areas/notifications/handlers.test.ts`: the mock inbox's own tests (in the area's folder).

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `notification-row.test.tsx` "writes each type's line from its params, in en and am" | the 8 types' title and sub, no raw key, the amounts from `formatEtb` |
| 1 | `notification-row.test.tsx` "links each type to its screen" | each href (code links) |
| 1 | `notification-row.test.tsx` "an unknown type, or one missing what its line needs, links nowhere" | no link, no button role |
| 2 | `notifications.test.tsx` "Mark all read sends all up to the newest loaded row, one key per tap, and the badge reads 0 after" | the MSW log's body and keys; `/me` read again shows 0 |
| 2 | `notifications.test.tsx` "a tap marks one row read with its own key and navigates without waiting" | the POST held; the click not prevented; `{ids:[id]}` + key |
| 2 | `notifications.test.tsx` "Unread, Show more, empty, Unread empty, error, offline, Coming soon" | each state's text |
| 3 | `me-refetch.test.tsx` (the shell's `useShellAccount`): every 60 s, on each return to the app, only the bell polls, never while signed out | fake timers; the request count |
| 3 | `notifications.test.tsx`: `/me` read again after a row's 204 and after Mark all read | the request count and the app's cached count |
| 4 | `e2e/notifications.spec.ts` | `checkScreen()` en + am at 360×800 for every row above |
| 5 | report.md | `pnpm check`, build, size, e2e; the final `pnpm verify` |

## Risks
- **Money:** two amounts, both API santim through `formatEtb`; the pending money line (DEMO_CREDIT) doesn't merge
  before approval; the refund row has no amount (question 1).
- **Privacy:** rows show handles only (the API's), never a phone number.
- **The 60 s refetch** reaches every page that reads `/me`: tests with fake timers that count `/me` reads may move;
  the full check shows it.
- **a11y:** each row is one link named by its title and sub (plus "Unread"); the tabs as My drops'; 48 px targets
  (Mark all read, tabs, rows ≥ 72 px).
- **Bundle:** one new route; the shared chunk unchanged.

## Out of scope
The claim (F32b); push, buzz, socket updates (phase 2); a highlighted refund row; per-drop reminders (O21).

## Sub-tasks
F32a (this) and F32b (`docs/tasks/F32b/spec.md`).
