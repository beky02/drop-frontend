# F84 report — the bottom nav on the guest Home too

## Review brief
- **What changed:** `apps/miniapp/src/shell/app-shell.tsx`: `nav = tab !== null` (was "not for a settled guest on
  Home", F77 D6). The nav and the page's `BOTTOM_NAV_SPACE` padding are now on all four tab routes, signed in or not,
  from the first paint. The guest header is unchanged (Home still draws its own for a settled guest).
- **Tests:** `app-shell.test.tsx`: the old "guest Home has no nav" test turned round (nav with Home current, Me →
  `/me/`, padded, and a MutationObserver that fails if the nav is ever removed between the first paint and the settled
  guest: the flash). `e2e/home.spec.ts`: the four guest states assert the nav (Home current) instead of none, and
  `guest-lower` scrolls to the page's end and checks the footer's last line ends above the nav.
- **Comment only:** `e2e/api-calls.spec.ts` (outside `owns:`): a comment that said "no bottom nav (F77 D6)".
- **Me for a guest (Scope 2):** not a bare page (Account: Language and Sound; Help; the footer; no profile or Log out),
  so the nav's Me stays a plain link to `/me/`; no sign-in sheet. Plan D3.
- **Risk:** low; no API, money, live, i18n or route change. Not done: full `pnpm verify`, `pnpm build`, `pnpm size`
  (the PM's lean gate for a small fix).
- **Owner's decision:** the nav on the guest Home (5 Dec 2026), overriding the V3 board and F77 D6.

## Automated gate
| check | result | command |
|---|---|---|
| shell unit test red first | PASS (red on main: no nav; green after) | `pnpm vitest run src/shell/app-shell.test.tsx` |
| `pnpm check` | PASS after the review fixes (typecheck, lint, 2,345 miniapp tests, golden, i18n, contract types, Prettier) | `pnpm check` |
| first `pnpm check` run | WARN: `practice-room.test.tsx` timed out at 5 s and cascaded (5 tests) at load 13; 7/7 alone, green on the re-run; not touched by F84 | |
| mock build | PASS | `pnpm run build:mock` |
| guest Home e2e + checkScreen | PASS 8/8 (4 states × en, am) | `playwright test --project=static e2e/home.spec.ts --grep "V3 guest Home"` |
| auth, auth-stay, hero e2e | PASS 44/44 | `playwright test --project=static e2e/auth.spec.ts e2e/auth-stay.spec.ts e2e/home-hero.spec.ts` |
| guest Join → sign-in → join sheet | PASS 1/1 | `… e2e/home.spec.ts --grep "F77 AC4"` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | met | "a settled guest on Home (F84): …" red on main ("expected [] to have a length of 1 but got +0"), green after |
| 2 | met | `home-guest{,-lower,-nowinners,-empty}-{en,am}` green with `checkScreen()`; screens show the nav, Home current; at the page's end the footer's last line is above the nav |
| 3 | met | `pnpm check` green; guest Home and auth e2e green (above) |

## Tests proven
- "from the first paint (F84, review Q1) …": with the nav gated on the session again (`nav = tab !== null && settled`)
  it fails alone ("navs: 0, current: undefined" while the sign-in is held); restored, 27/27.
- "a settled guest on Home (F84) …": red on today's shell (no nav). Its flash check alone: with the removal assertion
  moved before the nav assertions, today's shell fails with "expected [ <div data-shell="nav">… ] to have a length of +0
  but got 1" (the nav drawn while starting, then removed).
- `home-guest-lower-en` footer clearance: with the shell's padding dropped on Home (`nav && tab !== "home"`), rebuilt,
  it fails "Expected: <= 724, Received: 768" (the footer's last line under the nav); restored and rebuilt, green.

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V3 Guest home (hero slides) | guest | `home-guest-am.png` | `home-guest-en.png` | yes, plus the nav (the owner's override) |
| V3 Guest home | guest-lower | `home-guest-lower-am.png` | `home-guest-lower-en.png` | yes; footer clear of the nav |
| V3 Guest home | guest-nowinners | `home-guest-nowinners-am.png` | `home-guest-nowinners-en.png` | yes, plus the nav |
| V3 Guest home | guest-empty | `home-guest-empty-am.png` | `home-guest-empty-en.png` | yes, plus the nav |

## Review findings
Panel: quality-reviewer (PASS), design-match (PASS), on `c82f0503`.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | the shell test proved "never removed" but not "from the first paint" (`openScreen` awaits the session) | fixed: a test holds `/auth/telebirr` and reads the nav while the session starts (proven red above) |
| Q2 | quality | MINOR | `watch.disconnect()` without `takeRecords()` could drop the last removals | fixed: `note(watch.takeRecords())` before `disconnect()` (hardening; the flash check's red was already proven) |
| Q3 | quality | MINOR | `features/home/home-screen.tsx:3` comment still says the BottomNav is for signed-in only | follow-up: lane A owns `features/home/**` (F83 running there) |
| Q4 | quality | MINOR | the footer-clearance boxes were read after a scroll made before `settled()` (a false red if something lands above) | fixed: the end-of-page scroll runs after `settled()`; guest e2e 8/8 |
| D1 | design-match | MINOR | the guest footer's "Privacy" wraps onto its own line with a ~60 px gap (board: one row) | follow-up: older than F84 (F77's footer), lane A's Home files |

Notes: design-match confirms the nav matches the signed-in Home's (top ≈ 724 px, pill ≈ 50 px), Home current in all 8
screens, the guest header, hero and Sign up free unchanged, the footer's last line ≈ 45 px above the nav, and the
sign-in sheet's scrim covering the nav. The quality reviewer couldn't run vitest from its shell ("failed to find the
runner"); the same file runs here (27/27), so it's the reviewer's invocation, not the worktree.

No fix was re-reviewed (all MINOR; Q1 proven red/green).

## What changed
- The shell draws the floating BottomNav and its bottom padding on all four tab routes for everyone, from the first
  paint; the guest Home keeps its own header (F77).
- The shell test proves the guest Home's nav, Home current, the padding, no removal while the session starts, and the
  nav present while the sign-in is still held.
- The guest Home e2e asserts the nav in all four states and that the footer's last line clears it at the page's end.

## Deviations from the design
- The V3 board "Guest home (hero slides)" has no bottom nav; F84 adds it (the owner, 5 Dec 2026, in the spec).

## Contract requests
None.

## Follow-ups
- Q3: `features/home/home-screen.tsx:3` comment ("…and, signed in, its BottomNav") is stale after F84 (lane A's area).
- D1: the guest footer's "Privacy" wraps alone with a ~60 px gap (older, F77; lane A's Home files).
- Plan D3: a guest's Me has no way to sign in (Language, Sound, Help, footer only); whether it should is the
  PM's/owner's call.

## Gaps
- No `pnpm build` / `pnpm size` (lean gate): the BottomNav is already in Home's chunk for a signed-in player, so no
  growth is expected; the next task's verify measures it.
- `practice-room.test.tsx` timed out once under load (see the gate); not related to this change.
