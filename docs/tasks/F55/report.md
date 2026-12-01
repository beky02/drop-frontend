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

## Review findings
Panel: live-clock, money, quality, spec: all PASS, no BLOCKER or MAJOR. The MINOR fixes are proven red then green and
not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec | MINOR | the hook's flip-count and `select(null)` tests had no recorded red | fixed in 0914e4d5: both run red and recorded (Tests proven) |
| M1 | money | MINOR | the cached-`/me` test could pass on the old rule if the drop's own read was slow | fixed in 5e5bbfb8: waits for the drop's read (its entry-fee question), checks Send off; red with the old rule |
| M3 | money | MINOR | no test of a failed fresh `/me` over a cached one | fixed in 5e5bbfb8: the failed line, no cached receipt, Send off; Try again sends both; red with `failed` keeping cached data |
| M2 | money | MINOR | `receipts` read without `signedIn` | rejected: the report sheet is drawn only signed in (`help-screen.tsx:138`), so nothing signed out quotes receipts |
| L1, Q2 | live-clock, quality | MINOR | the passed-deadline test ruled out Bid only, and nothing pinned that the new snapshot landed | fixed in 1ac102ec: each test pins its whole committed sequence (`off, ended`; `off, back`); main's code commits `off, back, ended` (red) |
| L2 | live-clock | MINOR | the observer watched one `<main>`: a remount would leave nothing seen | fixed in 1ac102ec: the watched room must still be on screen |
| Q1 | quality | MINOR | the hook's new-inputs test couldn't tell a value worked out in the render from one an effect corrects | fixed in 1ac102ec: every commit logged from a layout effect; red with an effect-corrected form (`[false, true]`) |
| Q3 | quality | MINOR | the cache seed borrowed the key from `dropMeQuery` with a fake client | fixed in 1ac102ec: `queryKeys.dropMe` |
| Q4 | quality | MINOR | Help's `pending` rule nested five deep | fixed in 1ac102ec: `readHere` named (a failure counts as read); the same in every state, the Help tests (68) the check |
| L3, Q5 | live-clock, quality | MINOR | the 4409 test's second close event and a wrapper shadowing `WebSocket` | fixed in 1ac102ec: renamed; the comment says the late close stands in for the real race's one |
| L4 | live-clock | MINOR (on main before F55) | "over" isn't held per deadline: a lower-RTT pong just after 0:00 can reopen Bid until the server's word (a tap is still refused, B9) | follow-up: hold it per deadline, with a test on a lower-RTT pong |
| Q6 | quality | MINOR | `packages/ui/README.md`'s hooks table and frontend-patterns don't name `useNowSelect` | follow-up (outside owns; the skill asks first) |

Notes:
- live-clock: the ticker's `now` can be up to 250 ms old (as before): a deadline that passed under a tick before the
  snapshot lands can show Bid for that tick; a tap sends nothing (B9).
- money: a bid still in flight when the user opens Help could commit after Help's fresh read (practically unreachable).

## Final verify (HEAD 43eab4d3 + docs: main de112b0a merged (its two board commits); under the lock; 17 GB free)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test; kept awake with `caffeinate -i` on battery |
| `pnpm check` | turbo (api 1,710, miniapp 1,912, ui 488, live 238), root 258, i18n, generated types, format, static export |
| size-limit | PASS: every route under 290 kB; the largest 284.67 kB gzipped (F51's `/drop/live` 284.70: −0.03 kB, `EndWatch` gone) |
| Playwright | live 67, static 967, dev 2 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: each fix or test seen failing first | MET | Tests proven (above) and the review fixes' reds (findings table): the 4409 test, both room directions, the hook's three tests, both Help tests, room 1's rows; the wallet comment needs none |
| 2: `pnpm verify` green; no BLOCKER or MAJOR; reviewers live-clock, money, quality, spec | MET | the panel: all PASS, no BLOCKER or MAJOR; the final verify below |

## What changed
- The room decides "ended" in the render, from the shared ticker and the snapshot it holds: a reconnect to a deadline
  that passed too is ended at once (no flash of Bid), one that moved the deadline on is never ended (F43's rule).
  `packages/ui` gains `useNowSelect`, the ticker's selector form.
- Help's Report a problem quotes only the receipts read after Help opened; a failed read shows its line, never a
  cached receipt.
- A test pins that a 4409 on a socket the client already replaced is ignored.
- F43's room 1 e2e checks the feed's three rows exactly; the wallet's header comment says what it draws.

## Deviations from the design
None (no screen changed).

## Contract requests
None (0.13.31's `GET /drops/{dropId}/me` and `SupportCaseBody.bidIds`; 0.13.32 is lane B's F54).

## Follow-ups (for the backlog)
- live-clock: hold the room's "over" per deadline, so a lower-RTT pong just after 0:00 can't reopen Bid before the
  server's word (L4, on main before F55), with a test on that pong.
- quality: `packages/ui/README.md`'s hooks table and frontend-patterns' "Live room" name `useNowSelect` and its rules
  (Q6; outside owns, the skill asks first).
