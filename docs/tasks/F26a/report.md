# F26a — report

## Tests proven
| Test | Broken to see it fail |
|---|---|
| winners handler › lists every awarded drop, newest closedAt first | oldest first → 3 failed |
| winners handler › the phone mask only for a winner who opted in | everyone masked → 1 failed |
| winners handler › q matches the product name or the code | `q` ignored → 1 failed |
| DropCard › no CTA (a paused drop the user hasn't joined) | a CTA always rendered → 1 failed |
| DropCard › no prize from the API (null) | the prize column always → 1 failed |
| ClockPanel › no phase yet: the plain panel, no phase words, never red | a phase always (WARMUP) → 1 failed |
| AppHeader › Home's logo: the mark before the wordmark | the mark's marker removed → 1 failed |
| live cards › 14 near the screen: 10 followed, never an 11th, no TOO_MANY_SUBSCRIPTIONS | no cap (100 slots) → 2 failed |
| live cards › only cards near the screen are followed | the near-the-screen check ignored → 2 failed |
| live cards › a hidden page follows nothing | page visibility ignored → 1 failed |
| live cards › the panel red in FINAL and LAST only | the lobby's phase kind ignored (always HOT) → 1 failed |
| live cards › a card scrolled away gives its slot back; its clock keeps the last value | no frozen last value → 1 failed |
| winners strip › the mask only for the winner who opted in (AC6) | every winner masked → 1 failed |
| winners strip › a failed read hides the section and nothing else | the section drawn with no list → 1 failed |
| Your drops › the state line: leading, outbid, in | "outbid" without a bid of the user's → 1 failed |
| Get started › hidden for good: no card | `checklistHidden` ignored → 1 failed |
| Get started › folding hides the steps for this visit | folding does nothing → 1 failed |
| Your drops › outbid: Outbid · bid back with the next bid's fee | the spent amount in place of `nextFeeSantim` → 1 failed |
| card action › each state's target (AC3) | code links ignored → 6 failed |
| card action › joinOpen false: no action | `joinOpen` ignored → 1 failed |
| card action › the fee is the drop's own entryFeeSantim (LIVE, SCHEDULED) | a fixed ETB 10 → 1 failed each (the LIVE case was added after a fixed live fee stayed green) |
| Home › the list fails: the G-state, announced politely (F04 A8) | the status line emptied → 1 failed |
| Home › no drops: the end card's copy | the empty state without it → 1 failed |
| Home › loading, then the slow note after SLOW_MS | no slow note → 1 failed |
| Home › a first visit shows Get started | Get started never shown → 1 failed |

## Found by the first e2e run (before review)
- The winner card's visually hidden "Won for" (absolute) had the page as its containing block, so the strip's
  scroll box didn't clip it: the page grew to 463 px and the phone zoomed out (the shell's nav checks failed with it).
  Fixed: the card link is `relative`. checkScreen's horizontal-scroll rule caught it in every state.
- The kit DropCard's stretched name link was a 21 px target by its own box (its `::after` covers the card): 14 px of
  inline padding make the box 49 px without moving the line.
- Screenshots now wait for the live card's clock (each state has its own fake live scope answering the sample live
  drop with its lobby).

## Tests proven (the owner's low-balance rule, 27 Nov)
| Test | Broken to see it fail |
|---|---|
| cheapest fee › exactly the fee: not low; shell › equal covers it | `<=` for `<` → 2 failed |
| cheapest fee › a closed drop doesn't count (joining closed, paused, ended, already joined) | joined drops counted → 1 failed |
| shell › amber under the cheapest open drop loaded; no list fetched for it | the shell fetching the list → 1 failed |
| shell › amber under the cheapest open drop loaded | `balanceLow` not wired → 1 failed |

## Tests proven (after F25's merge)
| Test | Broken to see it fail |
|---|---|
| me mock › live first, then the soonest start | the live-first clause removed → 1 failed (added a late-to-start scheduled drop after it stayed green) |
| me mock › leading: isLeader from the drop's leader | `isLeader` false always → 1 failed |
| me mock › PATCH homeChecklistHidden hides it | the PATCH leaving onboarding → 1 failed |
| me mock › the preference survives a reload | the preset leaving onboarding → 1 failed |

AC2 (`home-checklist.test.tsx`, 4 passed): one PATCH with one key, the card going on the 200; a 429 resent with the
same key; a network failure keeps the card with the error line and Try again sends the same key; a 403
CONSENT_REQUIRED asks for consent again (the app-wide rule, F02c → A1) and saves nothing.

| Test | Broken to see it fail |
|---|---|
| AC2 › the network fails; Try again sends the same key | a new key every tap → 1 failed |
| AC2 › a 429 is resent with the same key | no rate-limit resend → 1 failed |
| AC2 › one PATCH; the card stays until the answer | the card hidden while pending → 2 failed |
| AC2 › one PATCH with homeChecklistHidden | the wrong preference sent → 1 failed |
| acting-as › hide Get started: a tap on the previous identity's screen sends nothing; a 429 resend never goes out for the next | the write without the acting-as middleware → 2 failed |

V1's `use-home.ts` is gone: `acting-as.test.tsx`'s "every write hook" row moved from V1's drop alerts to the
hide-checklist write (on the opt-in mocked boot: the field is B22's).

## Found by the e2e on F25's fixtures
- Every Home state failed checkScreen on "Failed to load resource": F25's fixtures carry `imageMedium`/`imageSmall`
  URLs the browser mock didn't answer, and the V2 cards show those sizes. The mock now serves them (a test fails
  without it).
- Your drops' outbid line was cut ("Outbid · bid back E…"): the kit MiniDropCard's state line now wraps to two lines
  (a test pins it), so the amount always shows.
- The demo journey: the demo reschedules the sample drop before it goes live, so the test waits for it under
  Starting soon, then Live now; the card's text runs its lines together, so the bids check has no word boundaries;
  the bot-handle check looks at the card only (Recent winners may name a past winner).
