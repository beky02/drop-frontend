# F32a report: the notifications inbox and the bell

## Review brief
- **H3 `/me/notifications`** (`apps/miniapp/src/features/notifications/`):
  - each of the 8 types is written from `type` + `params` (`components/notification-row.tsx`), with its icon, the date
    line and the unread dot ("Unread" for screen readers);
  - each row opens its screen: drop links by `?code=` through `dropHref`; the refund and demo money rows open
    `/me/transactions/?group=…`;
  - an unknown type, or a notice missing what its line needs, is a generic row with no link (plan D3);
  - All · Unread tabs (`?unread=true`, "Unread · n" from `unreadCount`), "Show more", the alerts line, and every
    state: empty, Unread empty, loading, error, offline, Coming soon.
- **Writes** (`use-mark-read.ts`): one new key per tap.
  - A row's tap sends `{ids:[id]}` and the link goes on without waiting.
  - Mark all read sends `{all: true, upTo: <first row loaded>}` and stays busy until the re-read lands.
  - After either, the inbox and `/me` are invalidated, never patched.
- **The bell** (`packages/api/src/queries/me.ts`): `meQuery` refetches on focus (`"always"`, because the shell reads
  it with `staleTime: Infinity`) and every 60 s, only while a reader is enabled.
- **Mocks** (`packages/api/src/mocks/areas/notifications/`):
  - one notice of each type, 2 unread;
  - GET newest first, the unread filter, pages of 50 with a cursor;
  - POST `{ids}` or `{all, upTo}` exactly (422 otherwise);
  - `GET /me` derives `unreadNotifications` from the inbox.
- **Copy approved** (the owner, 28 Nov 2026, on `docs/tasks/F32/copy.md` at eaf3127): all 17 drafts as written,
  F32a's being `off`, `unreadEmpty`, `starting`, `demo` with its sub "Demo money", and the 8 CLAIM_UPDATE lines. Every
  Amharic draft keeps TODO(am-review).
- **Where the risk is:**
  - the refund row has no amount: the owner chose the approved line's first half now, plus
    [contract request 023](../../contract-requests/023-cancelled-notice-refund.md);
  - the 60 s `/me` refetch reaches every page that reads `/me`.
- **Not done:**
  - the claim (F32b);
  - socket updates and push (phase 2);
  - a highlighted refund row;
  - the "Coming soon" screenshot (a mock build doesn't run the B22 gate).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier | PASS: miniapp 1,451, api 1,609, ui 785, live 237, core-ts 179, root 181 (after the i18n and Prettier fixes in 1335fb3) | `pnpm check` |
| static build (live mode) | PASS | `pnpm build` |
| size | PASS 36/36: `/me/notifications` 266.56 kB, `/me` 275.07 kB (was 274.82), the largest 282.4 kB (was 282.16): the Me query's policy is in the shared chunk | `pnpm size` |
| H3's e2e | PASS 21/21 (7 states × en, am; the real-browser flow; the route, copy and smoke rows) | `pnpm build:mock && playwright test --project=static --grep otifications` |

## Self-review
- **Server is right:** the dots, the counts and the bell change only after the server's answer and a re-read; Mark
  all read stays busy until that re-read lands.
- **Money:** `nextFeeSantim` and `amountSantim` reach the screen only through `formatEtb()`; there are no literals
  and no division.
- **Clock:** no countdown. The day word of a past instant uses the shared ticker (`useNow(60_000)`, plan D6).
- **Idempotency:** one key per tap, kept on TanStack's resend and new on the next tap. Tests assert both the row's key
  and Mark all read's.
- **New values:** `unreadCount` drives the Unread tab and Mark all read's state; the bell reads `Me.unreadNotifications`
  (the shell, unchanged).
- **Async tests:** each runs the timers past the read before asserting, and the held row read is checked before and
  after its release.
- **Static export:** `useSearchParams` is inside `<Suspense>`; the smoke spec finds the page's heading in the exported
  HTML.
- **Privacy:** rows show handles only, never a phone number.
- **Copy:** every string is in `notifications` (en + am); no banned words; the drafts are listed in copy.md.
- **Screens:** 7 states × en, am (the 8th, Coming soon, is unit-tested only).

## Tests proven
Each test failed against the break named, then passed once restored (`prove.py`, `proofs-f32a.json`):

| test | what was broken |
|---|---|
| row "links each type to its screen…" | OUTBID linked to `/drop/wait` |
| row "links each type…" | the tap no longer called `onOpen` |
| row "an unknown type, or one missing what its line needs, is the generic row" | the default case linked |
| row "an outbid with no next fee drops the Bid back line" | a null fee still rendered the sub |
| row "a claim update reads the claim's status…" | CALLBACK_REQUESTED not mapped to confirmed |
| screen "sends its own read mark … the link goes on without waiting" | the row's click `preventDefault()` |
| screen "sends its own read mark … the list follows the 204" | no re-read after the row's write |
| screen "sends all up to the newest row loaded…" | `upTo` = the last row loaded |
| screen "sends all up to the newest row loaded… the bell read 0" | `/me` not invalidated after Mark all read |
| screen "a failed tap and the next one are two actions with two keys" | one key kept across taps |
| screen "Unread empty: its own line" | Unread showed the first-time empty state |
| screen "Unread: the unread rows only, read with unread=true" | the query dropped `unread=true` |
| me-refetch "reads /me again every 60 s while signed in" | no `refetchInterval` |
| me-refetch "reads it again on each return to the app…" | `refetchOnWindowFocus: true` (stale only) |
| mock "{all, upTo} marks every notice at or before upTo's createdAt" | `upTo` + 60 s |

## Screens
`e2e/notifications.spec.ts`, `checkScreen()` at 360×800. Each state passed in en and am.

| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Notifications | all (alerts On) | ✓ | ✓ | yes |
| V2Notifications | unread (alerts Off) | ✓ | ✓ | yes |
| V2NotificationsEmpty | empty | ✓ | ✓ | yes, but the icon circle is grey (see Deviations) |
| — | unread-empty | ✓ | ✓ | no board |
| — | loading, error, offline | ✓ | ✓ | the kit's states |

## Deviations from the design
- **The empty state's icon circle** is the kit's EmptyState (grey `line-soft`, 72 px). The board draws a 64 px
  indigo-tint circle. The kit is shared by every list (05 §4).
- **Row times are the date line** ("Today, 10:47 PM"), not the board's "1 min ago" (02-rules §15; plan D6).
- **"All" has no count.** The API sends no total (plan D5); "Unread · n" is the server's `unreadCount`.
- **The unread row's tint** is `indigo-tint` at 50%. The board's `#F3F2FF` isn't a token.
- **The refund row** shows the approved line's first half only: a cancelled drop's notice carries no amount
  (copy.md question 1).

## Gaps
- **Mock only:** drop-backend's B22 serves neither `GET /me/notifications`, `POST /me/notifications/read` nor
  `Me.unreadNotifications`. In live mode the page says "Coming soon" (unit-tested; a mock build can't show it), and the
  bell stays as today.
- **The Amharic** of the drafted lines keeps TODO(am-review) for the native copywriter (the owner, 28 Nov 2026).

## Contract requests
- [023: the refunded amount on a DROP_CANCELLED notification](../../contract-requests/023-cancelled-notice-refund.md)
  (the owner, 28 Nov 2026), for drop-backend. Until it lands, the cancelled row shows the approved line's first half.
