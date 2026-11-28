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
- **The bell** (`meBellRefetch` in `packages/api/src/queries/me.ts`, spread on the shell's reader in
  `shell/use-shell-data.ts`): it refetches on focus (`"always"`, because the shell reads it with `staleTime: Infinity`)
  and every 60 s, while signed in. Only the bell polls; pages without it don't (review Q1).
- **Mocks** (`packages/api/src/mocks/areas/notifications/`):
  - the 4 notices the rest of the sample agrees with, 2 unread; `otherTypeNotices()` makes the other 4 types for the
    tests and the "every type" screen (review C1–C4);
  - GET newest first, the unread filter, pages of 50 with a cursor;
  - POST `{ids}` or `{all, upTo}` exactly (422 otherwise);
  - `GET /me` derives `unreadNotifications` from the inbox.
- **Copy approved** (the owner, 28 Nov 2026, on `docs/tasks/F32/copy.md` at eaf3127): all 17 drafts as written,
  F32a's being `off`, `unreadEmpty`, `starting`, `demo` with its sub "Demo money", and the 8 CLAIM_UPDATE lines. Every
  Amharic draft keeps TODO(am-review).
- **Where the risk is:**
  - the refund row has no amount: the owner chose the approved line's first half now, plus
    [contract request 023](../../contract-requests/023-cancelled-notice-refund.md);
  - the bell's 60 s `/me` poll (on the shell's reader only).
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

### Final gate (after the fixes, with main merged: f9dff8c, F29b in)
`pnpm verify`, under the lock: **PASS**.
- check: miniapp 1,469, api 1,610, ui 785, live 237, core-ts 179, i18n 36, config 59, telebirr 15, root 181; i18n and
  contract types OK; Prettier clean;
- size 36/36: `/me/notifications` 265.92 kB; the largest route 281.86 kB;
- e2e: live 36, static 765 (1 flaky, see Gaps), dev 2.

Before it, `pnpm check` passed on 298e81a, and H3's e2e passed 21/21 on the fixed code.

## Review findings
Panel on 2f8487d: spec FAIL (1 MAJOR), quality PASS, design PASS, money PASS, contract FAIL (3 BLOCKER, 1 MAJOR),
security PASS. Fixes in 298e81a.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 | contract | BLOCKER | DROP_STARTING written 7 h before its drop's start (the contract: 15 min) | fixed in 298e81a: the live drop, 15 min before its start |
| C2 | contract (money M3) | BLOCKER | DEMO_CREDIT of ETB 1,000 her ledger doesn't hold | fixed: out of the sample, in `otherTypeNotices()`, with `DEMO_CREDIT_SANTIM` |
| C3 | contract | BLOCKER | CLAIM_UPDATE DELIVERY_AGREED while her claim is UNCLAIMED | fixed: out of the sample, in `otherTypeNotices()` |
| C4 | contract (money M2) | MAJOR | DROP_CANCELLED for D3, which she never played | fixed: out of the sample, in `otherTypeNotices()` |
| S1 | spec | MAJOR | AC 4's "Coming soon" screen check never ran | fixed: AC 4 amended (the line was F32a's own addition; F32's AC 4 doesn't list it; a mock build can't reach it), Coming soon tested in am too |
| Q1 | quality | MINOR | the poll on `meQuery` reached every `/me` reader (the live room, LocaleSync) | fixed: `meBellRefetch` on the shell's reader only |
| Q2 | quality | MINOR | Mark all read re-read only on success | fixed: `onSettled` |
| Q3 | quality | MINOR | a read row's tap sent a read call | fixed: only unread rows call `onOpen` |
| Q4 | quality | MINOR | the "after a read" refetch test invalidated by hand | fixed: removed; the row's and Mark all's re-reads are tested in `notifications.test.tsx` |
| Q5 | quality | MINOR | the bell checks read the mock's state | fixed: the app's cached `/me`; e2e reads Me's header bell |
| Q6 | quality | MINOR | "busy until the re-read lands" untested | fixed: a test holds the list's re-read |
| S3 | spec | MINOR | a row's read re-reading `/me` untested | fixed: asserted after the row's 204 |
| S4 | spec | MINOR | the plan's Files had the wrong test path | fixed |
| S2 | spec (money M6) | MINOR | copy.md rows still said "draft"; `notifications.demo` not in money-copy.md | copy.md fixed; money-copy.md is the PM's register: asked in the report to the PM |
| S5 | spec | MINOR | Gaps didn't say two links land on unfinished pages | fixed (Gaps) |
| M1, C6, C7 | money, contract | MINOR | request 023's example contradicted the sample | fixed: the example is hypothetical; drop-backend's 0.13.18 noted |
| M4 | money | MINOR | the Amharic money strings weren't pinned | fixed: a test |
| D1 | design | MINOR | 24 px under the tabs (board: 12) | fixed: the panel's own margins removed |
| D3 | design | MINOR | the card's raw ring | fixed: `inset-shadow-ring-1` (the tab's shadow stays as My drops': a follow-up for a kit token) |
| D2 | design | MINOR | the empty state's grey 72 px circle | kept: the kit's EmptyState (Deviations) |
| D4 | design | MINOR | "moved to Tomorrow, 4:01 AM" capitalised mid-sentence | kept: the approved `{when}` (the date line); a follow-up if the owner wants a lower-case day word |
| M5 | money | MINOR | OUTBID's `nextFeeSantim` may be stale after her own bid or the end | follow-up: ask drop-backend to state whether B22 keeps it current |
| SEC1 | security | MINOR | no test that a read resent after a hand-over is refused | follow-up (the `useActingAs` wiring is the house pattern, tested elsewhere) |
| C8 | contract | MINOR | contracts at 0.13.16, drop-backend at 0.13.18 | follow-up: F31's sync (nothing F32a reads changed) |

Notes: quality confirmed a row's read survives the link's navigation (`onSettled` runs on the mutation after unmount).
Security found no link, markup or privacy issue.

### Fix proofs
Each test failed against the break, then passed restored (`proofs-f32a-fix.json`):

| test | what was broken |
|---|---|
| me-refetch "only the bell polls: a page without it … never every minute" | `meBellRefetch` spread on `meQuery` again |
| me-refetch "reads /me again every 60 s while signed in" | the shell's reader without `meBellRefetch` |
| screen "a lost answer still reads the inbox and /me again" | Mark all read's `onSettled` back to `onSuccess` |
| row "a read row's tap … doesn't call onOpen" | `onClick` on every row |
| screen "a tap on a row already read … sends nothing" | `onClick` on every row |
| screen "stays busy until the inbox's re-read lands" | the re-read not awaited |
| screen "sends its own read mark … the list follows the 204" (the bell after the row) | the row's read invalidating only the inbox |
| mock "the sample's notices agree with the rest of the sample" | DROP_STARTING at −2 h |
| mock "the sample's notices agree…" | PRIZE_WAITING for D2 |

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
- **Links to unfinished pages:** DROP_CANCELLED and DEMO_CREDIT open `/me/transactions/?group=…`, still a placeholder
  until F34; PRIZE_WAITING and CLAIM_UPDATE open the V1 claim screens (by `?code=`) until F32b.
- **Flaky in the final verify:** `e2e/live-room.spec.ts` "live-joined-toast-en" failed once and passed on its retry.
  Its first error: `toHaveURL(/\/drop\/live\/\?/)` still read `/drop/?code=…&sheet=join` after the join. The load
  average was about 10 (two lanes). It is the join's navigation, which F32a doesn't touch.
- **The sample** holds 4 of the 8 types (the others would contradict its drops, claim and ledger): the "all" screen and
  the row tests add the other 4 (`otherTypeNotices()`), whose screens aren't visited.

## Contract requests
- [023: the refunded amount on a DROP_CANCELLED notification](../../contract-requests/023-cancelled-notice-refund.md)
  (the owner, 28 Nov 2026), for drop-backend. Until it lands, the cancelled row shows the approved line's first half.

## What changed
- **H3 `/me/notifications`** is built on the kit:
  - each of the 8 types is written from its `params`, with its icon, its time and the unread dot, and opens its screen;
  - All · Unread (`?unread=true`), Mark all read, the alerts line, paging, and every state.
- **Read marks:** one key per tap (a row's read is sent only while the row is unread, and its link goes on without
  waiting). After either write, the inbox and `/me` are read again, never patched.
- **The bell:** the shell's `/me` reader reads it again on each return to the app and every 60 s (`meBellRefetch`).
  No other reader polls.
- **The mock inbox:** GET with the unread filter and pages of 50; POST `{ids}` or `{all, upTo}` exactly; `GET /me`'s
  count derived from it. The sample's notices agree with its drops, claim and ledger.
- **Copy:** the `notifications` namespace, every line approved (the owner, 28 Nov 2026; the drafted Amharic keeps
  TODO(am-review)).
- **Contract request 023:** the refunded amount on a DROP_CANCELLED notice, accepted by drop-backend and landing with
  B22.

## Follow-ups
- **F32b:** the claim on the kit (its spec: `docs/tasks/F32b/spec.md`). Next in this worktree.
- **After request 023 is synced** (with B22): the cancelled row's approved second half, "ETB {refund} is back in your
  balance" (`notifications.refundSub`).
- **money-copy.md (the PM's register):**
  - record `notifications.demo` · `demoSub` as approved (28 Nov 2026);
  - note that `notifications.outbid` ships split at its "·" into `outbid` and `outbidSub`, and that `refund` ships as
    its first half until 023 lands.
- **For drop-backend (B22):** state whether OUTBID's `nextFeeSantim` stays current after the player's own bid, and
  whether it becomes null once the drop ends (money review M5).
- **A test for a read resent after a hand-over** to another identity (security review SEC1). The `useActingAs` wiring
  is the house pattern.
- **The kit:**
  - a shadow token for the selected tab (My drops' tabs use the same raw value);
  - an icon tone for EmptyState (the board's indigo-tint circle).
- **If the owner wants it:** a lower-case day word when the date line sits inside a sentence ("moved to tomorrow,
  4:01 AM"; design review D4).
- **The am-review list:** the shared date line writes late-evening times with "ከሰዓት" and no comma after the day word
  (design review note).
- **The contracts sync to 0.13.18** (F31's; nothing F32a reads changed).
