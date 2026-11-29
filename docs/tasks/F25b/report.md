# F25b report: drops paging, the sim's five phases and postpone, the owner's two Help points

## Review brief
- **`GET /drops` paging** (`packages/api/src/queries/drops.ts`, `mocks/areas/drops/handlers.ts`): `dropsQuery` reads
  every page (`nextCursor` back as `cursor`, same `status`), keeps each drop once, stops at a repeated cursor or after
  10 pages; same answer shape, so Home, Drops, Me, the wallet and My drops don't change. The mock pages by 20 and
  answers 422 to a malformed or foreign cursor.
- **The sim** (`lib/live-demo/sim.ts`, `panel.tsx`): fast mode's five phases (20/15/12/10/10 s, the last LAST), no hard
  stop; **Postpone** (scheduled only) moves the start on by the lead, keeps SCHEDULED and `postponedFromStartAt`, sends
  WS `postponed` with both (B25's shape, which `packages/live` reads as `moved`).
- **One five-phase Galaxy (live-clock L4)**: `SAMPLE_PHASES`/`liveStory` get LAST 0:10 from 3600 s; the bids mock's
  deadline comes from core-ts `newDeadline` (`packages/api` gains the `@drop/core-ts` workspace dependency; the
  boundaries already allow it). The Last call demo room keeps its own LAST (2,740 s).
- **Help** (`features/help/`): from a drop, the first answer quotes that drop's entry and max (it waits for the drop's
  read); otherwise the default drop's; the demo answer names the chip "My balance or a payment" (en and am by script).
- **F25a superseded** (its parts on main, listed in its spec). The bid log and the postponed waiting room's e2e were on
  main already (plan D1).
- **Risk:** the fifth phase in the shared fake drop (tests counting four phases were updated, each still checking what
  it says); paging in live mode (the stops); Help's figures (server values only).
- **Owner's:** both Help points (via the PM); D5's "entry too" confirmed by the PM (one drop's worst case).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier, lint | PASS: miniapp 1,702, api 1,661, ui 785, live 237, core-ts 179, config 59, i18n 36, telebirr 15, root 183 | `pnpm check` |
| static build (live), size | PASS: `/help` 268.95 kB, `/drops` 272.52, `/me` 278.93, `/me/wallet` 268.18; the largest `/drop/live` 284.61 kB | `pnpm build && pnpm size` |
| live build | PASS 31 | `playwright test --project=live e2e/live-build.spec.ts` |
| e2e (the whole static project: the fifth phase reaches every live spec) | 853 passed, 1 failed: the demo journey waited for FINAL, but the sim's bots give up only in the last phase, now LAST (95 s); it waits for LAST now, and `e2e/live-demo.spec.ts` passes (16) | `pnpm build:mock && playwright test --project=static` |

## Self-review
- **Server is right:** Help quotes figures only from `/drops/by-code` or `/config`; nothing optimistic anywhere.
- **Money:** santim through `formatEtb`; no literal; Help waits for the drop's read (no default first, then a swap).
- **Clock:** the bids mock's deadline is core-ts `newDeadline`; the sim's resets never increase and are ≥ 10 s; no new
  timer outside the sim's own.
- **Idempotency:** untouched.
- **New values:** the drop's `entryFeeSantim`/`maxSpendSantim` reach only the first answer; `postponedFromStartAt` is
  the first start, kept on a second postpone.
- **Async tests:** each waits for its request or line (`waitFor`, held requests, fake timers advanced).
- **Static export:** no route change.
- **Boundaries:** `api` → `core-ts` is allowed by the boundaries config; `packages/practice` untouched.
- **Copy:** one line changed (a.6), its am pasted from the chip by script.
- **Screens:** no new screen; Help's shots re-taken in the e2e run.
- **Docs:** the plan's files match (plus the outside-owns files below).

## Tests proven
Each behaviour broken once, its test red, then restored (`proofs-f25b-{paging,sim,l4,help}.json`):

| test | what was broken |
|---|---|
| drops.test "follows nextCursor … kept once" | only the first page read; a drop seen twice kept twice |
| drops.test "stops at a cursor it has already followed, and after 10 pages" | a repeated cursor followed; no page cap |
| drops mock "a cursor from another status … is 422" | a foreign cursor accepted |
| drops mock "pages of 20 …" | the mock unpaged |
| sim "Postpone keeps the drop SCHEDULED …" | postpone never telling the room; the first start's timer kept |
| sim "Postpone does nothing once the drop is live" | postpone while live |
| sim "the fast drop: five phases, resets never increasing …" | LAST under 10 s |
| sim "the fast drop runs through all five phases to LAST …" | a hard stop again |
| bids mock "past 3,600 s a bid resets to LAST's 0:10 …" | the deadline over the first four phases only |
| bids mock "a deadline already passed counts as now …" | a passed deadline handed to `newDeadline` (it throws) |
| live drop-state "catches up several phases …" | the fake drop without LAST |
| help "from a drop, the first answer quotes that drop's own entry and max …" | the default drop's figures from a drop |
| help "while that drop is read the first answer waits …" | the default's figures shown before the drop is read |
| help "an unknown code quotes the default drop's figures; a free drop has no entry-fee question" | a free drop keeping the question |
| help "in am the demo answer names the chip in its own words" | the am answer without the chip's words |

## Files outside the spec's first `owns` (listed for the PM)
- `apps/miniapp/src/lib/live-demo/demo.ts`: the Last call room keeps its own LAST before the fake drop's (L4).
- `packages/live/src/{client,drop-state,view}.test.ts`: the fake drop's fifth phase (counts and next-phase times).
- `e2e/live-demo.spec.ts`: the demo journey waits for the last phase, LAST (the bots give up there).

## Copy
- `help.a.6` en "Report a problem and choose “My balance or a payment”, or call us. The DROP team can add more." (the
  owner, 29 Nov 2026); am "ችግር ሪፖርት ያድርጉና “ቀሪ ሂሳቤ ወይም ክፍያ”ን ይምረጡ፣ ወይም ይደውሉልን። የDROP ቡድን ተጨማሪ ሊጨምርልዎ ይችላል።"
  (the chip's am pasted by script; to the native review).

## Contract requests
None.
