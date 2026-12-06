# F88 report — the bottom nav as D · Flat bar

## Review brief
_(written before the review panel)_

## Automated gate
_(pending)_

## Acceptance criteria
_(pending)_

## Tests proven
Each new test, green, then the behaviour it guards broken once (red), then restored (green).

| test | what was broken | result |
|---|---|---|
| app-shell "no list cached: no dot; it follows the cached list…" | `hasLiveDrop` counts LIVE only (PAUSED dropped) | red at the PAUSED step |
| app-shell "no list cached: no dot; it follows the cached list…" | `hasLiveDrop` counts any row (`some(() => true)`) | red at the AWARDED step |
| app-shell both live-dot tests | the dot read through `useQuery(dropsQuery(appApi, "live"))` instead of the cache | red: `/drops` sent |
| BottomNav "the dot blinks only under motion-safe…" | `animate-live-blink` without `motion-safe:` | red |
| BottomNav "the live dot: on Drops only, and only when `live`…" | the dot on Drops whatever `live` says | red |
| BottomNav "active=…: … the mint line at its top…" (×4) | the line on every tab | red (4) |
| BottomNav "a white bar flush with the bottom…" | the old floating offset (`inset-x-s-5 bottom-[calc(…)]`) | red |

## Self-review
_(pending)_

## Screens
_(pending)_

## Review findings
_(pending)_

## Gaps
_(pending)_

## What changed
_(pending)_

## Deviations from the design
- **The other tabs' grey:** `--c-muted-strong` #6C6B8A, not the board's #8C8BA8 (3.3:1 on white, under the 4.5:1 a
  12–13 px label needs; `checkScreen()`'s axe pass fails it). The owner's F24a token for meaning-carrying grey (plan D1).
- **Label size:** English 12/16 (`--t-micro`, the design system's floor) for the board's 11/13; Amharic 13/20 (CLAUDE.md
  rule 8) (plan D2).
- **Icons:** the kit's (the V2 boards' glyphs) at the board's 22 px; the board's Home and Trophy differ by a stroke
  (plan D12).

## Contract requests
None.

## Follow-ups
_(pending)_
