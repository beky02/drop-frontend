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
  "Enter live drop", never Bid back — `useOverdue` in `features/home/your-drops.tsx` (the followed socket's clock,
  else `deadlineAt` on the server's time via core-ts); both queries refetch on focus (`"always"`).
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
| 3 | MET | the smoke's "F30d: My drops on drop-backend — the joined drop in Active…, and on Home's Your drops" ✓ |
| 4 | MET | `e2e/my-drops.spec.ts` every state + `result-coming`, en + am, `checkScreen()` |
| 5 | MET (lean gate); the final verify below | |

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
