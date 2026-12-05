# F84 plan — the bottom nav on the guest Home too

Auto-approved (`/task F84 auto`, lane B, started by the PM). The lead's scope pass is skipped: the spec is a small,
fully scoped fix (size S) and the PM's brief names the files and the gate.

## Understanding
The owner, 5 Dec 2026: "the bottom navigation should be there even if the user was not signed in." Today the shell
(`app-shell.tsx`) drops the floating BottomNav for a guest on Home once the session settles as anonymous (F77 plan D6),
so a guest on Home sees the nav while the session starts and then loses it. F84 shows the nav on all four tab routes for
everyone, from the first paint, with no appear-then-hide. The guest Home keeps its own header (F77) and gains the
shell's bottom padding, so the footer and the final card scroll clear of the nav.

## Doc conflicts and decisions
- **The owner overrides the V3 board and F77 D6** (the board draws the guest Home without a nav). Settled by the
  owner's words in the spec; no question.
- **D1, the shell's header stays guest-specific:** only the nav changes. For a settled guest on Home the shell still
  draws no header (Home draws `GuestHeader`); the nav is drawn on every tab route whatever the session.
- **D2, the bottom spacing comes from the shell:** the shell pads its page box with `BOTTOM_NAV_SPACE` whenever it
  draws the nav, so the guest Home gets the same padding as every tab. `guest-home.tsx` needs no change (its `<main>`
  keeps `pb-s-7`, the footer its own `pb-s-7`, as on the signed-in Home).
- **D3, Me for a guest (Scope 2):** not a bare page. Signed out, `/me/` shows the Account group (Language, Sound),
  the Help group and the footer, with no profile and no Log out (`me-screen.tsx` `MeBody`: `me` is only read with a
  session). That is what a guest already reaches from Drops and Winners, so the nav's Me link stays a plain link to
  `/me/`, and no sign-in sheet opens. (It offers no way to sign in; whether it should is a product call, left as a
  follow-up for the PM.)
- **No flash:** today's nav already shows while the session starts; removing the "settled guest on Home" exception
  means it never goes away, so it is there from the first paint and stays.

## Design
- `apps/miniapp/src/shell/app-shell.tsx`: `nav = tab !== null` (was `tab !== null && !guestHome`); `guestHome` now
  only decides the header. Comments updated (F84 overrides D6's nav half).
- No API, money, live, i18n or route change. The sign-in sheet (`SignInHost`) already dims everything under it,
  nav included (F79), unchanged.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V3 Guest home (hero slides) | `/` | guest (top) | `e2e/home.spec.ts` `reachGuest(…, "guest")` | `home-guest-{en,am}.png` |
| V3 Guest home | `/` | guest-lower (footer scrolled into view, clear of the nav) | `reachGuest(…, "guest-lower")` | `home-guest-lower-{en,am}.png` |
| V3 Guest home | `/` | guest-nowinners | `reachGuest(…, "guest-nowinners")` | `home-guest-nowinners-{en,am}.png` |
| V3 Guest home | `/` | guest-empty | `reachGuest(…, "guest-empty")` | `home-guest-empty-{en,am}.png` |

## Files
- `apps/miniapp/src/shell/app-shell.tsx`: the nav on every tab route (the fix).
- `apps/miniapp/src/shell/app-shell.test.tsx`: the guest-Home test turned round (nav, Home current, padded, never
  removed while the session starts and settles).
- `e2e/home.spec.ts`: the guest states assert the nav (Home current) instead of its absence, and in `guest-lower` that
  the footer's last line sits above the nav.
- `e2e/api-calls.spec.ts` (outside `owns:`, comment only): its signed-out cold start's comment says "no bottom nav
  (F77 D6)"; reworded so it doesn't contradict F84. No assertion there checks the nav, budgets unchanged.
- `docs/tasks/F84/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `app-shell.test.tsx` "a settled guest on Home (F84): Home's own header, the BottomNav with Home current, padded clear of it, never removed while the session starts" | red on main (no nav), green after; a MutationObserver catches any removal of the nav (the flash) |
| 2 | `e2e/home.spec.ts` `home-guest*-{en,am}` (checkScreen, 360×800) | the nav is visible with Home current; in `guest-lower` the footer's last line ends above the nav's top |
| 3 | `pnpm check`; `e2e/home.spec.ts`, `e2e/home-hero.spec.ts`, `e2e/auth.spec.ts`, `e2e/auth-stay.spec.ts` | green |

## Risks
- **The hero's fixed height and the button below it (F78):** unchanged code; the nav floats over the bottom of the
  viewport, below the fold of the hero + Sign up free at 360×800. The `home-guest` screens show it.
- **The sign-in sheet dims the nav:** unchanged (the sheet's scrim covers the page and the nav; `auth.spec.ts` and the
  F77 AC4 sheet test run).
- **Bundle:** the BottomNav is already in every tab route's chunk (signed-in Home), so no growth expected; no `pnpm size`
  in this lean gate (the PM's next verify covers it).
- Money, live, privacy: not touched.

## Out of scope
- A sign-in entry on the guest's Me (D3: the PM's/owner's call).
- Any change to `features/home/**` beyond what's above (lane A runs F83 there).
- Full `pnpm verify`, `pnpm build`, `pnpm size` (the PM's lean gate for a small fix).

## Sub-tasks
None.
