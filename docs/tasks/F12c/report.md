# F12c — report (the re-review's later pass, and free entry)

## Review brief
- **The 28 rows:** one read-only pass on main 2edc59c's current code by money, security, live-clock, quality, contract
  and design-match, each on its rows' globs (F12a's triage). Every original BLOCKER and MAJOR is still fixed, moot or
  its code gone; none regressed; no new BLOCKER or MAJOR. 25 new MINORs, all for F12d.
- **Free entry (the owner, 29 Nov 2026):** `features/join/entry-label.ts` (`isFreeEntry`: the server's exact 0),
  Detail's bar and cost line (`drop/detail-bar.tsx`, `drop/drop-detail.tsx`'s two arguments), the join sheet
  (`join/join-sheet.tsx`), the live join's toast, You're in (`join/joined-screen.tsx`), the waiting room
  (`wait/components/get-ready.tsx`); the lines in `{dropDetail,join,waitingRoom}/{en,am}.json`, drafted by script from
  approved strings (`free-entry-lines.md`), sent to the PM for the owner's one check. Its own pass: money, design-match.
- **Risk:** money (free only by the server's 0), the copy (the owner's check before it ships).
- **Not done:** F12d (the MINORs below, F12a's); F12b (devices); contract syncs (lane B).

## Every row (AC 1; verdicts on 2edc59c)
| row | finding | verdict | file:line | guarding test | reviewer |
|---|---|---|---|---|---|
| F04d | money-1 BLOCKER: any status but PENDING released the order | still fixed | `topup/use-topup.ts:49-56`, `:165-167` | `use-topup.test.ts:82`, `:97` | money |
| F04d | money-2 BLOCKER, money-3 MAJOR: the 409's old shortfall; a priced second top-up after PAID | moot (unrouted V1 `join-sheets.tsx`); V2 works from the server balance and B4's `balanceAfterSantim` | `drop/cta.ts:133-135`; `topup/use-topup-flow.ts:67-71` | `topup-sheet.test.tsx` | money |
| F04d | quality-1 MAJOR: a hung `/me` read blocked joins | still fixed | `lib/owner.ts:28-45` | `use-join.test.tsx` | money |
| F04d | the security probes ("while null holds the session") | moot in phase 1 (never in `signing-in`); probes not in the repo | `lib/session.ts:345-348`, `:389-390` | — | security |
| F04e | rule 5: one key per action, the same on retry and on the re-join after a top-up | still holds | `join/use-join.ts:125-136`, `:185-194`, `:306`; `join-key.ts:88-94` | `use-join.test.tsx:461`; `join-key.test.ts:98` | money |
| F04e | A2, F04f SEC1/SEC2, SEC3: no late resend; the identity set after the old data goes | still fixed | `lib/session.ts:510-519`; `lib/query-client.ts:50-55` | `session.test.ts` (F04e A2), (F04f SEC1/2); `query-client.test.ts` (SEC3) | security |
| F04d/F04e | keys, open sends and top-ups belong to one owner | still fixed | `join-key.ts:95-98`; `pending-topup.ts:80-81`; `lib/owner.ts:14-38` | `join-key.test.ts:63`; `kept-order` 5a, 5b, 4b | security |
| F05d | M1=SEC1 BLOCKER: a resend as the next identity | still fixed | `lib/session.ts:234-239`, `:505-509`; `lib/acting-as.ts:30-38` | `session.test.ts:675`, `:721`, `:872` | security |
| F05d | C1=SEC2 MAJOR: an empty 2xx replayed the refresh token | still fixed | `lib/session.ts:131-144`, `:326`, `:427-438` | `session.test.ts:811`, `:1019` | security |
| F05d | L1, S2: work under 10 s as silence; an always-busy `pending()` | still fixed | `packages/live/src/client.ts:558-592`; `lib/live.tsx:133-134` | `client.test.ts:1295`, `:1374`, `:1383` | live-clock |
| F05e | SEC3, SEC6: 3 sign-ins per 15 min; unused only on 429/503 + Retry-After | still fixed | `lib/session.ts:117`, `:376-395`, `:194-198` | `session.test.ts:908`, `:459-504` | security |
| F05e | LC1/LC2 timer; LC3/LC4 | still fixed (F05f's timer); LC3/LC4 code gone | `client.ts:558-592` | `client.test.ts:1387`, `:1397` | live-clock |
| F05f | L1-R1 MAJOR: a late timer used up the resend's time; the idle cap; a throwing listener | still fixed | `client.ts:561-597`; `lib/session.ts:358-365` | `client.test.ts:1374`, `:1397`, `:1437`; `session.test.ts:1069` | live-clock, security |
| F05g | S1=L1 BLOCKER: `pausedAt` outlived its pause | still fixed | `packages/live/src/drop-state.ts:255-257`, `:300`; `view.ts:154-161` | `view.test.ts:81` | live-clock |
| 0.10.0 sync | the `fromSeq` gap rule; wallet mocks | conforms (never reviewed before) | `drop-state.ts:236-253`, `:279-283`; `mocks/areas/wallet/handlers.ts` | `drop-state.test.ts:399`; `contract.test.ts` | live-clock, contract |
| F06a | Q4/M1/L2 MAJOR: an older read replaced a newer `you` | still fixed | `live/use-room-user.ts:44-52`; `user-state.ts:93-95` | `room.test.tsx:732`; `user-state.test.ts:105` | money, live-clock |
| F06a | L1: "outbid by" the user's own handle before `/me` | still fixed | `live/room-state.ts:180` | `room-state.test.ts:219` | live-clock |
| F06a | Q1, Q2, Q3: a failed read; boundaries; G3 reload offline | still fixed (two parts outside a boundary: MINOR) | `live/room-screen.tsx`, `room-boundary.tsx`, `:684`, `:699` | `room.test.tsx:761`, `:646`, `:780` | quality |
| F06b | L1 BLOCKER: a tap at 0:00 left a lasting "ended" | still fixed | `live/room-screen.tsx:305`, `:317`, `:356-361` | `room-bid.test.tsx:436` | live-clock |
| F06b | Q1, Q2: G6 lost after 5 min; a stalled POST locked the bar | still fixed | `live/use-bid.ts:245`, `:256-261`, `:335-336` | `room-bid.test.tsx:532-544`, `:452` | quality, live-clock |
| F06b | rule 2: the lock, one key per tap | still holds | `use-bid.ts:256-261`, `:306`, `:320-338` | `room-bid.test.tsx:275`, `:470`, `:354` | money |
| F06c | M1 MAJOR: G4's priced retry in the final phase | still fixed | `topup/topup-sheet.tsx:264-267`; `live/room-state.ts:123-125`, `:242-245` | `topup-sheet.test.tsx:295`; `room-state.test.ts:146` | money |
| F06e | MINORs only | closes: panel and sim in place | `lib/live-demo/panel.tsx` | — | quality, live-clock |
| F06h | C1 BLOCKER: the result's hash from a placeholder | still fixed | `mocks/areas/drops/store.ts:58-59`; `lib/live-demo/sim.ts:547` | `store.test.ts:583`; `contract.test.ts:442` | contract, live-clock |
| F06h | Q1=S1: the D1 → E1 journey; L1: the reply before the push | still fixed | `lib/live-demo/flag.ts:44-53`; `sim.ts:462-468` | `boot.test.ts:120`; `sim.test.ts:487`; e2e `live-demo` | quality, live-clock |
| F07a | L1: a bid on SCHEDULED is a gap | still fixed | `drop-state.ts:247` | `drop-state.test.ts:40` | live-clock |
| F07b | M1 BLOCKER: the contract maximum stated as the room | still fixed | `topup/topup-sheet.tsx:83-89`, `:237-238` | `topup-sheet.test.tsx:508`, `:676` | money |
| F07b | Q1 (M4): a disproved room after BALANCE_CAP; M2: A4b under the shortfall | still fixed; M2 moot for A4b (V1), its C9a twin holds | `use-topup-flow.ts:184-193`; `room-state.ts:249-255` | `topup-sheet.test.tsx:676`; `room-state.test.ts:166` | money |
| F10a (+F34b limits) | Q1/M1 MAJOR: a failed `/me` read replaced the page and the key | still fixed | `limits/limits-screen.tsx:41-50`; `use-limits.ts:62-79` | `limits.test.tsx:218` | money |
| F20a | MINORs only (SEC1 loopback `ws:`) | still fixed; closes as tooling | `next.config.ts:51`; `scripts/api-mode.mjs:40-98` | `api-mode.test.mjs`; `client.test.ts` (SEC1) | security, quality |
| F20c | Q1–Q3, A2: width in scrollers; MSW "no handler"; `251…`; copy attributes | still fixed | `e2e/check-screen.ts:80`, `:206-221`, `:262-270`; `e2e/fixtures.ts:28-51` | `check-screen.spec.ts:162`, `:254`, `:293`, `:343-367` | quality |
| F21a | am H1–H3 and Title at 1.5; reduced motion | still fixed | `packages/ui/tokens.css:159-183` | `tokens.test.ts:163`, `:212` | design |
| F21d | Q1: strict mounts; P1: the merge cache | still fixed (`openScreen`'s loose default: MINOR) | `src/test/copy.tsx:14-22`; `i18n/src/with-messages.tsx:16-41` | the room and Detail suites | quality |
| F23b | Q1: the daily root on the real clock; the TIME_ZONE line | still fixed; the line moved to `lib/addis-date.ts` | `fairness/fairness.test.tsx:39-41` | `fairness.test.tsx:82` | quality |
| F23b | `normalizeDropCode`, the by-code mock | conforms | `api/src/queries/drops.ts:159-165` | `contract.test.ts` | contract |
| F25b (sim half) | no lane MAJOR; the fence holds | closes | `packages/config/eslint.mjs:58-70`, `:330-390` | lint | quality, live-clock |
| F27c | Q1, Q2: a failed refetch after C4; a failed wallet read | still fixed | `join/joined-screen.tsx:85-119`, `:163-165`, `:193` | `joined-screen.test.tsx:264`, `:285` | quality |
| F28a | M1=Q1=L2 MAJOR: the toast again per remount | still fixed | `live/room-screen.tsx:233`, `:246-247`; `use-bid.ts:104-139` | `room-bid.test.tsx:388`, `:398` | money, live-clock |
| F28a | L1 MAJOR: a `you` ahead of its own public bid | still fixed | `room-state.ts:131-137`, `:184-186`; `room-screen.tsx:333` | `room-state.test.ts:209`; `room.test.tsx:407` | money, live-clock |
| F28a | L3: the lobby bouncing to the sheet | moot here (F12a L1) | `room-screen.tsx:134-162` | F12a's room tests | live-clock |
| F30d | L1 MAJOR: an old deadline read as "ended" | still fixed with no snapshot (a silent socket's held clock: MINOR) | `my-drops/use-overdue.ts:41-58` | `my-drops.test.tsx:473`, `:490` | live-clock |
| F30d | M1 MAJOR: Bid back after a resume; Q1: offsets | still fixed | `use-overdue.ts:39-59`; `home/your-drops.tsx:41` | `my-drops.test.tsx:519`, `:533`, `:564` | money, live-clock |
| F31b | L1 MAJOR: a busy 503 said "You weren't charged." | still fixed | `live/use-bid.ts:293-297` | `room-bid.test.tsx:310`, `:328` | live-clock |
| F31b | D1 MAJOR: the inbox refund split | still fixed | `notifications/components/notification-row.tsx:111` | `notification-row.test.tsx:85-87`; e2e `notifications-all` | design |
| F34b | I1, I2 (design MAJORs): the phase bars, the layout | still fixed | `how/how-screen.tsx:88-92`; `fairness/fairness-screen.tsx:27-66` | `how.test.tsx:84-88`; e2e `how-default`, `fairness-found` | design |
| F34b | contract half: limits writes, KeyBusy, `/me/limits` in phase 1 | conforms | `limits/use-limits.ts:34-113`; `limits-route.tsx:26-31` | `limits-route.test.tsx:57-77`; `contract.test.ts:251` | contract |
| F35 | L1(+Q1) MAJOR: the clock went back after a tap; L2: rounds with no bot bid | still fixed | `packages/practice/src/engine.ts:89-106`, `:165`; `practice/use-practice-round.ts:55-57` | `engine.test.ts:150` + 60 seeds; `practice-room.test.tsx:152` | live-clock, quality |
| F35 | the Watch step's tones | still fixed | `practice/tour-screen.tsx:46`, `:109-133` | `tour-screen.test.tsx:50-54`; e2e `practice-watch` | design |
| F36 | Q1: "while away" before the resync; Q5: the sign-up's sample wallet | still fixed | `live/use-outbid-away.ts:28-55`; `mocks/areas/auth/handlers.ts:37-69` | `room.test.tsx:347`; `auth/handlers.test.ts:218-261` | quality, contract |
| F36 | the V1 removal, unused keys; the landmark; 22 px paragraphs; nginx | clean / still fixed / nothing unsafe | `scripts/check-i18n.mjs:277-311`; `room-screen.tsx:435-438`; `generic-error.tsx:50`; `deploy/nginx/miniapp.conf` | `check-i18n.test.mjs:259-310`; `checkScreen()`; `tokens.test.ts:212` | quality, design, security |
| F12a's "not re-judged" | F26a D4, D5; F29b D1, D2 | still fixed (F29b D1 now seen with a four-digit balance: `wait-free-am`) | `home/winner-card.tsx:57-66`; `your-drops.tsx:93`; `wait-screen.tsx:14-16`, `:304` | e2e `home-returning*`, `wait-*` | design |

The PM's §1 edits at the merge (from F12a): the 10 closed rows, and the drift (F32a's row is not "mock-sample only",
298e81a changed app files; F29b's fix is 51f2c6d; F33's fixes 01c9908..6f4f609; F34c's ef859df..fe28d2e). With this
report every one of the 28 rows above is re-reviewed: F04d, F04e, F05d, F05e, F05f, F05g, 0.10.0 sync, F06a, F06b,
F06c, F06e, F06h, F07a, F07b, F10a, F20a, F20c, F21a, F21d, F23b, F25b (sim half), F27c, F28a, F30d, F31b, F34b, F35,
F36.

## New MINORs (all → F12d)
| id | reviewer | file:line | what |
|---|---|---|---|
| M1 | money | `wallet/wallet.test.tsx:165` | no screen test of Log out from a loaded wallet |
| SEC1 | security | `lib/owner.ts:14-36`; `query-client.ts:50-55` | if clearing the old user's cache throws, the next user's join reads the old `/me`'s owner |
| SEC2 | security | `scripts/api-mode.mjs:93` | the live-build check looks for `ws://127.0.0.1:` only, not `localhost` or `[::1]` |
| L1 | live-clock | `live/room-state.ts:171-176`; `my-drops/use-overdue.ts:39`, `:57` | a silent socket's held deadline passing shows "result coming", not C10 off; My drops drops Bid back |
| L2 | live-clock | `packages/live/src/client.ts:412-423` | a `phase.soon` during a gap resync is dropped (no final-phase banner) |
| L3 | live-clock | `my-drops/use-overdue.ts:46-48` | the fallback offset from one answer (F12a's note) |
| Q1 | quality | `live/room-screen.tsx:414-456` | RoomBar and PrizeCard outside any RoomBoundary |
| Q2 | quality | `src/test/screen.tsx:24` | `openScreen` defaults to all namespaces (F21d Q1's failure through the default) |
| Q3 | quality | `fairness/fairness-view.ts:1-50` | dead helpers kept "for F34" |
| Q4 | quality | `packages/config/eslint.mjs:59` | the live-demo fence's message misleads |
| C1 | contract | `mocks/areas/winners/handlers.ts:32-35` | `/winners?q=` doesn't normalise the code |
| C2 | contract | `mocks/areas/wallet/handlers.ts:83-107` | a top-up's same-key replay keeps its `telebirrPayload` after PAID |
| C3 | contract | `wallet/handlers.ts:83-90` | top-ups answer 201 with `flags.topup` off (contract: 409 FLAG_OFF) |
| C4 | contract | `limits/limit-sheet.tsx:94`; `break-sheet.tsx:42`, `:70` | a 409 FLAG_OFF shows the generic failure |
| C5 | contract | `auth/handlers.ts:39`, `:45-46` | the sign-up credits demo money with `money.demo` off |
| C6 | contract | `drops/store.ts:91-101`; `sim.ts:545` | after the sim's close, `winningBid.seq` ≠ `totalBids` |
| C7 | contract | `auth/handlers.test.ts:218-237` | the new account's `/me` only `toMatchObject`-checked |
| D1 | design | `notifications-all-am` | "ዛሬ 8:57 / ከሰዓት": the time split from its day part |
| D2 | design | `wait-ready-am` | "2,140 / ተሳታፊ": the count split from its noun |

Notes: the G-states' 64 px icon and text-3 body vs `States.dc.html` (F36 part 2's D2, still open); ~30 stale
screenshots in `e2e/screenshots/` from earlier runs (the PM may clear them); wait-replaced (4409) shows the generic
error without saying why (a spec or copy call); the room relies on the gateway's snapshot ordering after a gap
(drop-backend's hub buffers from the attach), with no client guard.

## Free entry (AC 3, AC 4)
| place | free line (en / am) | test |
|---|---|---|
| Detail bar, before the drop | Join · Free / ይቀላቀሉ · ነፃ; under it Joining is free / መቀላቀል ነፃ ነው | `drop-detail.test.tsx` "Detail before the drop (%s)" |
| Detail bar, live; the live sheet's button | Join live · Free / ቀጥታውን ይቀላቀሉ · ነፃ | "Detail, live (%s)", "a free live join (%s)" |
| Detail cost card | Entry Free · bids … / መግቢያ ነፃ · ቢድ … | "Detail before the drop (%s)" |
| Join sheet | entry row Free / ነፃ; Join drop · Free / ጨረታውን ይቀላቀሉ · ነፃ; no before → after row, no foot | "the join sheet (%s)" |
| Toast after a live join | Joining is free. Tap Bid when you are ready. / መቀላቀል ነፃ ነው። ሲዘጋጁ ይጫረቱን ይንኩ። | "a free live join (%s)" |
| You're in (C4) | Entry · Free / መግቢያ · ነፃ | `joined-screen.test.tsx` "a free entry (%s)" |
| Waiting room, Get ready | Entry · Free / መግቢያ · ነፃ | `wait-room.test.tsx` "a free entry (%s)" |
| Result, a losing player's summary | {bids} bids ({bidSpend}). … (the entry part left out) / the same in am | `result.test.tsx` "lost (en)", "lost (am)" |
| Result card's foot | {bids} bids · {totalBids} bids from {people} people / am | the same |
| Result, the winner's Entry fee row | Free / ነፃ | `result.test.tsx` "won (%s)" |
| `isFreeEntry` | exactly 0; null, undefined, 1 not free | `entry-label.test.ts` |

Screens: `detail-free-{en,am}`, `join-free-{en,am}`, `wait-free-{en,am}` (e2e, `checkScreen()`), looked at: the free lines
sit where the paid ones did; the Amharic title stays whole beside ETB 1,250.

Its own pass: design-match PASS (each free line where the paid one was; no "ETB 0" in the six screenshots; touch
targets 56 px; the Amharic title whole beside ETB 1,250, about 8 px clear). MINORs, already on main in the paid states
too: the sheet's last cost row has ~4 px bottom padding; "max" / "ቢበዛ" can end a line apart from its amount (F12d).
Four free variants have unit tests but no screenshot (the live bar, the live sheet, the toast, C4): follow-up.

Its money pass: FAIL on one MAJOR (M1: the result screen still printed "ETB 0" for a free entry: its lost summary,
the winner's entry row, the card's foot), fixed in db8af82 with three more lines (the addendum, sent to the PM) and
tests red before; M4 (the unit fixtures kept the paid worst case) and M5 (the free live join's key and sheet) fixed
there too. M2 (How it works if `/config`'s default drop were free) and M3 (the waiting room's REST fallback not gated
on `isRegistered`, practically unreachable; `wait-screen.tsx` is F40's) → F12d. The money logic itself: PASS (free
only by the server's exact 0; the price on every button; one key per tap; the max spend the server's).

AC 4: **met.** The owner approved lines 1–9 with one change (the sheet's button is the cards' "Join · Free" /
"ይቀላቀሉ · ነፃ", b44f4fd) and lines 10–12 as drafted (29 Nov 2026, through the PM; recorded in `money-copy.md` on main,
508cf82), before the final verify.

## Tests proven
| test | what was broken |
|---|---|
| Detail before the drop / Detail, live / the join sheet / a free live join (en, am) | red before d1f709e: the paid lines ("Join · ETB 0" …) |
| You're in: a free entry (en, am) | red before: "Entry paid ETB 0" |
| Waiting room: a free entry (en, am) | red before: "Entry paid · ETB 0" |
| Result: lost (en), lost (am), won (en, am) | red before db8af82: "ETB 0 entry + …", "Entry fee ETB 0" |
| isFreeEntry is free only at exactly 0 | `!santim` (null counted as free) |

## Automated gate
| check | result |
|---|---|
| lean gate (`pnpm check`, `pnpm build`, `pnpm size`, area e2e: detail, wait-room, result, acceptance, my-drops, home) | PASS: 30 tasks; largest route 283.28 kB; e2e 175, no flaky |
| final `pnpm verify` (under the lock, 29 Nov 21:44, HEAD f178ef3 with main 3cb9e54 merged: F40's Back fix) | **PASS** (exit 0): miniapp 1,806 tests, `packages/api` 1,677, core-ts 179 (golden); e2e live 31, static 910, dev 2, no flaky; largest route 284 kB (limit 290) |

The merge of main had two conflicts, adjacent imports only (`result-screen.tsx`, `drop-detail.tsx`: F40's
`lib/back` imports beside `isFreeEntry`); both kept. The commits after f178ef3 change only this report and the spec.

## What changed
- The 28 remaining §1 rows re-reviewed by six reviewers: every original BLOCKER and MAJOR still fixed, moot or its code
  gone; no new BLOCKER or MAJOR; 25 MINORs for F12d.
- A free entry says "Free" / "ነፃ" wherever its fee shows, never "ETB 0": Detail's bar and cost line, the join sheet
  (no balance row, no foot), the live join's toast, You're in, the waiting room, and the result screen's summary,
  winner's row and card foot. Free only by the server's exact 0 (`isFreeEntry`).
- The twelve lines drafted by script from approved strings, approved by the owner (line 6 changed to the cards'
  "Join · Free"), recorded in `money-copy.md` by the PM.

## Deviations from the design
None. No frame has a free state; the free lines sit where the paid ones did (design-match).

## Contract requests
None.

## Follow-ups (F12d)
- The 25 MINORs above (money M1; security SEC1, SEC2; live-clock L1–L3; quality Q1–Q4; contract C1–C7; design D1, D2).
- The free-entry passes' MINORs: money M2 (How it works if the default drop were free), M3 (the waiting room's REST
  fallback not gated on `isRegistered`); design: the sheet's last cost row padding, "max" / "ቢበዛ" kept with its amount,
  screenshots for the four free variants without one (the live bar and sheet, the toast, C4).
- F12a's MINORs, weak guards and notes (already in F12d's spec).
- Not ours: the ~30 stale screenshots in `e2e/screenshots/`; wait-replaced (4409) saying why (a copy call); the G-states'
  size vs `States.dc.html` (F36 part 2's D2).

