# F73 report: a small trim of /drop/live's first load

## Review brief
- **What:** `/drop/live`'s page stops carrying copy it never shows at first paint. 288.97 → **285.41 kB** (−3.56); no
  other route's code changed (three show +0.01: the same HTML bytes, a renamed chunk reference gzipping 1–6 bytes
  differently; every first-load script identical).
- **How:**
  - phase 2's lazy top-up sheet brings its own `join` and `topup` (new `features/live/room-topup-sheet.tsx`; the room's
    `lazy()` points at it);
  - the page passes `detail` as `only(detail, ["notFound"])`, the one key the room reads (`lib/page-messages.ts`, built
    in the page's server component).
- **Measured first** (plan.md): the room's own chunk (19.3 KiB) is all first-paint or offline-state code; the page's
  copy was the room's dead weight.
- **Risk:** a room state reading a key the page dropped. Strict room mounts throw on a missing message;
  `e2e/messages.spec.ts`; grep of every reader (plan.md).
- **Not done:** the inactive locale on demand, the font, `States`' G4 sheet, F71's and F62's files.
- **Outside `owns`:** `lib/page-messages.ts` (neither lane A's nor F62's).
- **Smoke: not relevant** (no API, live, money or session path).

## Automated gate
| check | command | result |
|---|---|---|
| size | `pnpm build` + `pnpm size`, main 3a2e912f vs the branch | **PASS**: `/drop/live` 288.97 → 285.41 kB; 29 routes ±0.00; `/drop/wait`, `/help`, `/me/drops` +0.01: their first-load scripts and CSS are the same files, byte for byte, and their HTML is the same length (35,273, 20,978 and 14,539 bytes on main and the branch) but gzips 6, 1 and 1 bytes larger: a renamed chunk reference, not code |
| final verify (before F71) | `caffeinate -i pnpm verify` on 0ab5900b (main 3a2e912f in), battery 53 → 45 %, lid open, under final-verify.lock | **PASS** (~18:00–18:16): 30/30 turbo tasks; unit mini-app 2,144, root 429; e2e 106 + 1,038 + 2 passed, none flaky; `/drop/live` 285.41 kB; the prune freed 243.5 MB, 3.0 GB kept |
| with F71 | main 6e2829d3 (F71 16bc617c) merged in at f35b2f8b, no conflict; `caffeinate -i pnpm verify` on 564fdb40, on AC | **RED, load only** (19:55–20:10): `pnpm check` stopped at 11 mini-app unit failures (7 at the 5 s timeout) in code-screen, join, me and handle-sheet, none F73's or F71's files, while lane A's vitest ran beside it; the 4 files alone 132/132. Size from a fresh build: **`/drop/live` 285.96 kB** (F71 alone 289.52: −3.56). Retry at the PM's word |
| with F71, retry | the same, once, with lane A quiet (the PM) | **PASS** (20:08–20:23): 30/30 turbo tasks; unit mini-app 2,152; e2e 106 + 1,038 + 2 passed, none flaky; **`/drop/live` 285.96 kB** (F71 alone 289.52: −3.56), `/drop` 288.72 (F71's); the prune freed 437.5 MB, 3.0 GB kept |
| lean gate | `pnpm check`; `playwright --project=live`; `pnpm build:mock`; `playwright --project=static` live-room, connection-room, connection-screens, messages, live-demo, wait-room, live-socket | **PASS**: turbo 30/30, mini-app 2,143 unit tests, root 429; the first run's only red was Prettier on the appended test (fixed db541f0a, `prettier --check .` clean); live e2e 106 passed; static e2e 218 passed, none flaky |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `pnpm size`: `/drop/live` 288.97 → 285.41 kB (−3.56); with F71 in, 289.52 → 285.96 (under the spec's 286.5); no route's code grew (the size row) |
| 2 | PASS | `room.test.tsx` "the room's page carries `live`, `liveRoom` and, of `detail`, only `notFound`"; "in en/am: the lazy sheet opens with its `topup` lines and shows a `join` one" (title, Pay ETB 50, `join.topupError`, on the trimmed page copy in the strict mount); "R2 … not-found" on `only(detail, …)`; e2e static 218 (live-room, connection, messages, live-demo, wait-room, live-socket) and live 106 |
| 3 | PASS | `pnpm verify` green on 0ab5900b and, with F71 in (merged f35b2f8b), on d1a186cb after one load-only red; `/drop/live` re-measured 285.96 kB |

## Tests proven
| test | what was broken | result |
|---|---|---|
| `room.test.tsx` "F73 … in en/am: the lazy sheet opens with its `topup` lines and shows a `join` one" | the wrapper's `add={COPY}` → `add={{}}` (first version of the test) | red, 2 (`MISSING_MESSAGE: topup.pay`) |
| the same, after review Q1 | `COPY = { topup }` (no `join`) | red, 2 (`MISSING_MESSAGE: join.topupError`, en and am) |
| "the room's page carries `live`, `liveRoom` and, of `detail`, only `notFound`" (Q4) | `join` put back in `PAGE_MESSAGES.live` | red (4 namespaces, not 3) |
| `room.test.tsx` "R2: the socket's NOT_FOUND shows the room's not-found state" (existing) | `only(detail, ["notFound"])` → `only(detail, [])` | red (`MISSING_MESSAGE: detail.notFound`) |

## Screens
None change.

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | the room test never read a `join` key: `COPY = { topup }` stayed green | fixed 0ab5900b: the order gets no answer (`delay` rejects `/wallet/topups`), so the sheet shows `join.topupError` in en and am; red without the sheet's `join` |
| Q2 | quality | MINOR | the tap's lazy import transformed on real time under `vi.waitFor` (an act warning in one run) | fixed 0ab5900b: the module preloaded as wait-room.test does; click → `run(50)` → a synchronous query; two runs, no warning |
| Q3 | quality | MINOR | `only()`'s partial namespace can't be filled by a nested `WithMessages` (the merge keeps the parent's namespace whole) | fixed 0ab5900b: `only()`'s comment says so (the page must list every key its screen and later parts read) |
| Q4 | quality | MINOR | nothing asserted the page's trimmed copy; loose label matchers | fixed 0ab5900b: `Object.keys` of the page's namespaces and `detail` pinned (red with `join` back); exact labels ("Top up ETB 50 to bid", "Pay ETB 50 with telebirr") |
| S1 | spec | MINOR | the README row still says `todo` | rejected: lane mode, the PM keeps docs/tasks/README.md (the task skill) |
| S2 | spec | MINOR | the report's gate and AC sections were empty when it read them; +0.01 rested on prose; did the static e2e run? | fixed: the static project ran (218 passed, the lean gate row); the AC table filled; the size row gives the HTML byte counts (the renamed chunk not named: naming it needs another main build on battery) |

Notes:
- quality: the lazy sheet's chunk now also carries `join` and `topup` (both languages) behind `<Suspense fallback={null}>`:
  phase 2's tap shows nothing a little longer on 3G (perf note; phase 2 is off).
- spec: AC 1 met; the +0.01 routes are HTML gzip noise, no weight moved onto them.

## Gaps
- The fixes (0ab5900b) had no second review pass (tests only, as the workflow says).
- The first verify with F71 in went red on 11 unit timeouts (sign-in, join, Me) while lane A's tests ran beside it;
  132/132 alone; the one retry with lane A quiet passed.

## Follow-ups
- Phase 2 (perf note): the room's top-up tap waits for the sheet's chunk with `fallback={null}`; a busy state on the tap
  (the tap-latch rule) when phase 2's top-ups turn on (F04g).

## What changed
- `/drop/live`'s page no longer carries the top-up sheet's copy (`join`, `topup`) nor 27 of `detail`'s 28 lines:
  288.97 → 285.41 kB.
- Phase 2's room top-up sheet brings its own copy (`features/live/room-topup-sheet.tsx`, lazy as before).
- `page-messages.ts`'s `only(namespace, keys)` picks a namespace's keys at build.

## Deviations from the design
None.

## Contract requests
None.
