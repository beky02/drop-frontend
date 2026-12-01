# F55 report: live room and Help clean-up

## Review brief
- **The 4409 test** (`packages/live/src/client.test.ts`): a silent socket is replaced; the replaced socket's own
  `onclose` then gets 4409, as the browser would deliver the server's close; the client stays live, never `replaced`,
  with no new ticket. `client.ts` unchanged (its `gen !== generation` guard holds).
- **The room's 0:00** (`features/live/room-screen.tsx`; `packages/ui/src/hooks/use-now.ts`, **outside the first owns**,
  plan D1): `useNowSelect(interval, select)` is the shared ticker's selector form (`useSyncExternalStore`, a primitive,
  re-rendering only on change). The room's `useClockAtZero(live)` replaces `EndWatch` and `endedFor`, so "over" holds for
  this render's snapshot: a reconnect to a deadline that passed too is ended in its first render (F12g L1), one that
  moved the deadline on never renders ended (F43's rule). The tap's fresh `Date.now()` check (B9) is unchanged.
- **Help's receipts** (`features/help/use-report-drop.ts`): the report is pending until the drop's `/me` has been read
  after Help mounted (and hasn't failed), so Send never quotes a cached `/me` from before the last bid (F51 L3).
- **The wallet's header comment** (F52 M1) and **F12g QA1** (`e2e/connection-room.spec.ts` room 1: the feed's three rows
  exactly, newest first).
- **Risk:** live (rooms 4a and 4e, the bar's off state first), money (Send and cached `bidIds`). No copy, no new keys.

## Tests proven
| test | what was broken | result |
|---|---|---|
| `client.test.ts` "R3: a 4409 on a socket the client already replaced is ignored…" | `if (gen !== generation) return;` removed from `onclose` | red: `stopped` "replaced" |
| `room.test.tsx` "a reconnect whose snapshot carries another deadline that has passed too: ended in its first render, never Bid" | main's code (`EndWatch`'s per-deadline report) | red: one committed "back" |
| `room.test.tsx` "a reconnect whose snapshot moved the deadline on…: never one render of ended (F43's rule, kept)" | "over" latched once true | red: "ended" after the reconnect |
| `use-now.test.tsx` "is right in the render that brings new inputs…" | a stale `select` (memoised on the interval) | red |
| `use-now.test.tsx` "re-renders only when the value flips…" | a select that re-renders every tick (`select(useNow(…))`) | red: 2 commits, not 1 |
| `use-now.test.tsx` "is select(null) in the exported HTML" | the ticker's time as the server snapshot | red: "time", not "none" |
| `help.test.tsx` "a cached /me is never quoted: Send waits for the read made after Help opened…" | the old `pending` (`mine.isPending` only) | red: the cached receipt said, Send live |
| `e2e/connection-room.spec.ts` room 1 (the feed's rows exactly) | the feed's three rows reversed (the old absence loop passes there) | red |

## Self-review
- **Server is right:** Help sends only receipts read after it opened; the room's "ended" comes from the server's deadline
  on the shared ticker, never latched; the bid button's lock and the 201/409 path are untouched.
- **Money:** no amount changed or added; the report's ids are the server's; Send stays off while the read is out.
- **Clock:** the room's 0:00 is core-ts `remainingMs` (the live view, the server's offset) on the one shared ticker; no
  new interval (`useNowSelect` subscribes to the same ticker); no `Date.now()` in a render.
- **Idempotency:** unchanged (the report's key per body, the bid's per tap).
- **New values:** `clockAtZero` feeds only `over`; `useNowSelect` has one caller; `pending` already gates the sheet.
- **Async tests:** the room tests observe every committed bar state (each mutation's old value); the Help test holds
  the fresh read and checks Send sends nothing until it lands.
- **Static export, boundaries, privacy, copy:** unchanged; no copy.
- **Screens:** none changed.
- **Docs:** the plan's Files and AC→tests match (D1's files named in the spec's owns).

## Automated gate (lean, HEAD after the typecheck and lint fixes)
| check | result |
|---|---|
| `pnpm check` | PASS (first run: one typecheck error in the new 4409 test's `onclose` call and one lint error in the hook's test; both fixed, each test still red under its break) |
| `pnpm build` + `pnpm size` | PASS: every route under 290 kB |
| `pnpm build:mock` + e2e (connection-room, connection-screens, live-room, info, wallet) | PASS, 155 |
