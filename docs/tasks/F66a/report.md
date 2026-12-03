# F66a report: the QA fixes and the gate's fail-closed paths

## Review brief
- **Log out (QA1)**: `features/me/me-screen.tsx` calls `beginLogOut()` before `signOut()`; `lib/session-gate.tsx`'s
  redirect then goes to plain `/welcome` (no `next`), so the next sign-in goes Home; a session that ends by itself keeps
  `next`.
- **Double tap (QA2)**: `features/drop/drop-detail.tsx`'s `goingOn` latch (set in `goOn`): the join sheet stays drawn
  and busy, and `detail-bar.tsx`'s joined/enter-live buttons are busy (no link) until the route changes; You're in's
  Go to waiting room (`features/join/joined-screen.tsx`) ignores a tap for the kit's tap latch after it shows.
- **The claim's own number (QA3)**: `confirm-screen.tsx` groups E1's number (sent normalised) and scrolls Confirm into
  view 350 ms after the field is focused; `own-number.ts`'s `maskedOwn` (`+251 9•• ••• 142`) on E3's timeline and
  contact line and on G7 (the PM, D3); G7's rule-9 guard in `packages/ui` admits the own form's seven digits and still
  refuses a full number.
- **ETB 0 chip (F59 M3)**: `my-drops-screen.tsx` says `cancelledPlainChip` ("Cancelled", home's approved line copied into
  `myDrops` en/am) unless `refundedSantim > 0`.
- **Waiting room offline**: `wait/wait-offline.tsx` (Home's banner, `useOnline`); `wait-screen.tsx` renders it and dims
  the countdown digits (`start-boxes.tsx` `stale`: caption colour, lighter weight; opacity failed AA in checkScreen).
- **F60's pieces**: the gate's fail-closed regex in `isProtected`, the route table over every route, three more `next`
  cases, `SIGN_IN_PAGES` in `lib/sign-in-pages.ts` (gate and back.tsx), the bid log's live warning for a non-player, the
  result for a user not in the drop, and the smoke's `liveTicket` (cherry-picked).
- **Risk**: money (one registration on a double tap; a failed join never latched), privacy (rule 9), security (the
  regex, `next`), lane B's F57c (a few lines in `wait-screen.tsx`).
- **For the PM** (plan D3–D5): E3's own form for a contact number that may not be the login one; G7's guard; the ETB 0
  link stays the refunds list; the waiting room's offline rule copied from Home.
- **Not done here**: F66b (items 7–9).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `session-gate.test.tsx` "the user's own Log out on Me: Welcome without next" | a gate that ignores the mark | red |
| `my-drops.test.tsx` "a cancel that gave back ETB 0 … says Cancelled" | main's chip | red |
| `claim.test.tsx` E1 grouped (and sent normalised); E3's own form | main's raw digits / others' mask | red, 2 |
| `claim.test.tsx` "with the keyboard up, focusing the number scrolls Confirm into view" | the scroll removed | red |
| `wait-room.test.tsx` "the device goes offline: the offline banner … and the countdown dimmed" | main's waiting room | red |
| `detail-sheet-back.test.tsx` "a double-tapped Pay behaves as one tap" | main's Detail (the sheet gone after the 201) | red |
| `joined-screen.test.tsx` "a touch as You're in appears … doesn't hand over" | the latch removed | red |
| `States.test.tsx` G7 in the own form | the guard at six digits | red |
| `session-gate.test.tsx` "an encoded or dot segment is protected" | main's gate | red |
| the route table, the three `next` cases, the bid log's warning, the result's non-player | — | green on main (they pin what holds; the warning's red was shown on F60's branch) |
