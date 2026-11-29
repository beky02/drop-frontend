# F30d — report

## Review brief
- **Sync 0.13.24** (e3e6627, its own commit): drop-backend 6f05447's `GET /me/drops` and `MyDropRow` built, request
  021's `product.image`; the generated types and marks. Its consequences outside `owns`: `smart-button.test.ts`'s
  fixture (`image`), `packages/api/src/implemented.test.ts` and `scripts/sync-contracts.test.mjs` (they pinned
  `GET /me/drops` as marked). Request 021 → `synced`.
- **Mocks** (`packages/api/src/mocks/areas/me/store.ts`): `product.image`; no leader's handle on NO_WINNER, CANCELLED,
  POSTPONED; `dropId` tie-breaks; tests for those, the finished and cancelled rules (`myDropState` already held them)
  and the 422s.
- **App:** live mode lists the route's rows ("Coming soon" goes); the photo `imageSmall ?? image` on My drops and
  Home's strip; a LIVE row past its deadline → "Drop ended · result coming" (the room's own approved line, copied),
  "Enter live drop", never Bid back — `useOverdue` (`features/my-drops/use-overdue.ts`, after the panel: the followed
  socket's clock, else the row as the server answered it, by its `X-Server-Time`, and a re-read when the deadline may
  have passed since); both queries refetch on focus (`"always"`).
- **Risk:** money (no Bid back past the deadline though `nextFeeSantim` is set), live/clock (how "past" is judged),
  contract (the sync, the mock's rows).
- **Not done:** F30b's L6 (Paused chip, no label), C3, M3/M4/C2/D7–D9; `postponedFromStartAt` (B25).

## Automated gate (lean, before review)
| check | result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` | PASS |
| `pnpm size` | PASS: `/` 282.66 kB, `/me/drops` 273.54, `/drop/live` 284.3, `/practice/live` 275.45 |
| area e2e (`build:mock`; my-drops, home, routes, messages, me) | PASS, 233 |
| real-backend smoke (`DROP_PORT_BASE=4173 pnpm smoke`, after `make seed-drop`) | 18 passed, 1 failed: F32b (the seed winner's daily OTP cap, RATE_LIMITED; known, outside this task). F30d's step passed: "My drops (Active) and Your drops list Seed phone from GET /me/drops" |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | e3e6627 is drop-backend's 0.13.24 only; `pnpm check` green |
| 2 | MET | `handlers.test.ts` "GET /me/drops by 0.13.24's rules (F30d)"; `my-drops.test.tsx` "My drops on 0.13.24 (F30d)", "live mode…", "back on the page (focus)…"; `your-drops.test.tsx` result coming, photo, `rowState` overdue |
| 3 | MET at 7557be8 (before the review fixes); rerun pending | the smoke's "F30d: My drops on drop-backend — the joined drop in Active…, and on Home's Your drops" ✓ at 7557be8; drop-backend's stack is down after the machine's restart (29 Nov ~18:27): rerun when its PM says it's back |
| 4 | MET | `e2e/my-drops.spec.ts` every state + `result-coming`, en + am, `checkScreen()` |
| 5 | MET | the final `pnpm verify` below |

## Tests proven
| test | what was broken |
|---|---|
| mock › every row carries its drop's main photo | `image` as the small photo |
| mock › finished: no next fee; CANCELLED never the leader… | `myDropState`'s `open` always true; its CANCELLED check dropped; the NO_LEADER rule dropped |
| mock › ties … | the active tie-break dropped |
| My drops › the photo is imageSmall …, else the main image | `imageSmall` only (3 places) |
| Home › the photo is imageSmall … | `imageSmall` only |
| My drops › a LIVE row past its deadlineAt (no socket) · Home › a live row past its deadlineAt | `useOverdue` never true |
| My drops › followed: the socket's clock decides · a reset moved the deadline | the socket's clock ignored (the row's deadline only) |
| Home › past its deadline (overdue): the result is coming | `rowState` ignoring `overdue` |
| My drops › back on the page (focus) | `refetchOnWindowFocus: false` |
| My drops › live mode … the route's rows | `GET /me/drops` marked unbuilt again in the marks table |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2MyDrops | active, leading, zero-bid, moved | ✓ | ✓ | yes (F30b's, unchanged) |
| V2MyDrops | result-coming (new) | my-drops-result-coming-am.png | …-en.png | no frame: the room's "Drop ended · result coming" line in the card's outbid slot, Enter live drop |
| V2MyDropsFinished | finished, finished-more, forfeited | ✓ | ✓ | yes |
| V2MyDropsEmpty | empty, empty-live | ✓ | ✓ | yes |

## Gaps
- F32b's smoke step (the seed winner's claim) is blocked by the winner's daily OTP cap until its window rolls over
  (drop-backend's PM, 29 Nov); not this task's.
- An earlier lean-gate run overlapped the last one in this worktree (its build steps continued after a failed check);
  the final verify reruns everything alone.

## Review findings (panel of six, 29 Nov; fixes proven, not re-reviewed)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| L1 | live-clock (+ quality Q5, Q6) | MAJOR | with no live clock (not followed, or the socket connecting or silent), the row's old `deadlineAt` against "now" called a running drop "ended" (bids move the deadline) | fixed (06dd9f1): the row is overdue only if its deadline had passed by the server's clock at the read (each page's `X-Server-Time`); if it may have passed since, the list is read again once and the answer decides; the hook moved to `features/my-drops/use-overdue.ts` with its rules in the doc. Tests: "a bid moved the deadline after the read…" (red on the old guess), "a silent socket… read again" |
| M1 | money (+ live-clock L3) | MAJOR | a row read PAUSED, resumed on the socket and run out, kept Bid back at 0:00 | fixed: the followed socket's clock decides whatever the row's status. Test: "read PAUSED, resumed on the socket and run out" |
| Q1 | quality (+ live-clock L2, L5) | MAJOR | every overdue test ran with a zero offset (the phone's clock would pass) | fixed: the server 2 min ahead and 2 min behind (the mock's `X-Server-Time` and the socket's offset together); no verdict from the phone's clock |
| D1 | design-match | MAJOR (F30b's) | the Amharic cancelled chip wrapped out of its pill | fixed: the chip `shrink-0 whitespace-nowrap`, the date gives way (`min-w-0 truncate`) |
| L4 / Q3 | live-clock, quality | MINOR | a 1 s ticker beside the 250 ms clock | fixed: the one shared ticker (`useNow()`); the per-card 4 Hz re-render left (follow-up: a selector on the ticker) |
| Q2 | quality | MINOR | no PAUSED test | fixed: "PAUSED, read past its old deadline… Bid back stays" |
| Q4 / S1 | quality, spec | MINOR | the focus test loaded one page; its cleanup could leak | fixed: two pages, then the first refetch has no cursor and the next the fresh one; `focusManager` reset in `afterEach` |
| S2 | spec | MINOR | only the live card's photo fallback tested | fixed: the upcoming and finished rows too |
| M2 | money | MINOR | the reset test's Bid back not to the birr | fixed: "Bid back · ETB 10" |
| C1 | contract | MINOR | the mock answered 200 to a cursor past the end | fixed: 422, with a test |
| C2 / M3 | contract, money | MINOR | the mock's POSTPONED refund fell back to 0 | fixed: the spend, as CANCELLED; tested |
| S3 | spec (+ design note) | MINOR | no Home screenshot of the strip's "result coming" | follow-up: `e2e/home.spec.ts` is outside this task's files and lane B's F36 is changing Home now; the line is proven in `your-drops.test.tsx` |
| S4 | spec | MINOR | the report's final verify and findings missing | fixed here and below |
| L6 | live-clock | MINOR | Home's strip ignores `live.end` (main's) | follow-up |
| D2 | design-match | MINOR | the LIVE pill and 0:00 capsule beside "result coming" | kept: the row is still LIVE (0.13.24); a design call for later |

Notes: contract PASS (the sync is drop-backend's exactly); the 1 s Bid back overlap the money note raised goes with the
shared ticker; the drift note about F30b's missing BACKLOG rows is the PM's.

## Final verify (under the lock, 29 Nov 19:17, HEAD 9daca48 with main 7dd5927 merged)
`pnpm verify`: PASS (exit 0) — live e2e 31, static e2e 876, dev e2e 2, no flaky test; sizes `/` 282.93 kB,
`/me/drops` 273.93, `/drop/live` 284.41. Turbo served `check` and the builds from its cache (it stores passing runs
only; the last merge changed no package input). Before it: a run at load ~22 timed out in four unit files (join,
kept-order, topup-sheet, handle-sheet; each passed alone, 47 and 234 tests), and one was cut by the machine's restart.

## What changed
- Contract 0.13.24 synced; `GET /me/drops` served in live mode, "Coming soon" gone.
- Rows by 0.13.24: the photo `imageSmall ?? image`; a LIVE drop past its deadline "Drop ended · result coming", never
  Bid back — judged by the followed socket's clock, else the server's time at the read, with a re-read when it may
  have passed since; refetch from the first page on focus.
- The mock's `GET /me/drops` by 0.13.24 (image, leader rules, ties, 422s, refunds).

## Contract requests
021 → synced (this task). None new.

## Follow-ups
- Home's strip: a `result coming` e2e state (after F36's Home changes) and `live.end` handling (L6).
- A selector on the shared ticker so a card re-renders only when its overdue verdict flips (Q3).
- The LIVE pill and 0:00 capsule beside "result coming" (D2): a design call.
- F30b's L6 (Paused chip, needs a label), C3, M3/M4/C2/D7–D9.
- The smoke's F30d step: rerun after the review fixes once drop-backend is back.
