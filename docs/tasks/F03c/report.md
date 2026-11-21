# F03c — report

## Tests proven

Each new test was seen to fail against a deliberate break, then the code was restored.

| Test | What was broken |
| --- | --- |
| `clock.test.ts` › "countdownParts › from a day on, whole days and the rest as h:mm:ss, hours always shown" (+ "rounds up … across the day boundary too") | days > 0 formatted with `formatCountdown` (so 6 days + 5 min read `5:00`) |
| `check-i18n.test.mjs` › "allows a message with no words at all…" (+ "passes the real messages…") | run before the rule existed: `wallet.credit` "+{amount}" was refused |
| `Tabs.test.tsx` › "arrow keys, Home and End move focus and select, wrapping at the ends" | → on the last tab stayed put (no wrap) |
| `Tabs.test.tsx` › "a named tablist; the selected tab is aria-selected and the only one in the Tab order" | every tab `tabIndex={0}` |
| `Tabs.test.tsx` › "a tap selects; the panel is labelled by the selected tab…" | panel labelled by the first tab |
| `BottomNav.test.tsx` › "the current item is aria-current=page…" (+ Amharic, app Link) | `aria-current` never set |
| `BottomNav.test.tsx` › "the current item is aria-current=page with its label shown; the others are named links" | inactive labels `hidden` instead of `sr-only` (unnamed links) |
| `Button.test.tsx` › "secondary: the quiet look…" | `secondary` mapped to the dark look |
| `DropCard.test.tsx` › "an entry of 0 is Join · Free, never ETB 0" (+ Amharic) | the free branch never taken (`entryFeeSantim < 0`) |
| `DropCard.test.tsx` › "the fee is formatted, never rounded…" | fee rounded to whole birr before `formatEtb` |
| `DropCard.test.tsx` › "busy locks the button with aria-busy; a tap does nothing" | `busy` not passed to the button |
| `DropCard.test.tsx` › "the name heads the card, the image is decorative…" | `alt={name}` (the name read twice) |
| `LedgerRow.test.tsx` › "a debit reads −ETB 8 and a credit +ETB 100…" (+ cents, Amharic) | credit shown without `wallet.credit` |
| `LedgerRow.test.tsx` › "cents and grouping come from formatEtb; zero has no sign" | `amountSantim >= 0` counted as a credit (`+ETB 0`) |
| `Stepper.test.tsx` › "an ordered list: done steps say Done…" (+ first step current) | the current step counted as done |
| `Stepper.test.tsx` › "…done steps say Done…" / "…Done is read in Amharic" | the sr-only "Done" emptied |
| `States.test.tsx` › "G1 … the shimmer only where motion is allowed" | `animate-pulse` without `motion-safe:` |
| `States.test.tsx` › "G1 … the slow-network note appears in a status region that was there before it" | the status region mounted only with the note |
| `States.test.tsx` › "G2 … while alerts are saving both buttons lock…" | "Try a practice drop" left enabled while saving |
| `States.test.tsx` › "G3 … Try again … locks while busy…" | `retryBusy` not passed |
| `States.test.tsx` › "G4 … can't be closed while the retry waits for telebirr" | `busy` not passed to the sheet's primary |
| `States.test.tsx` › "G4 shows the top-up amount in its row and on the retry button, from santim" | amount off by 100 santim |
| `States.test.tsx` › "G5 … its title and body…" | title from the wrong key |
| `States.test.tsx` › "G6 counts down to breakUntil in server time, on the shared ticker" | the server offset ignored |
| `States.test.tsx` › "G6 shows days for a long break…" (+ "one day left reads 1 day…") | days dropped |
| `States.test.tsx` › "G6 … two countdowns share one interval…" | G6 with its own `setInterval` instead of `useNow` |
| `States.test.tsx` › "G7 shows the phone string it is given and no other number (rule 9)" | a full number appended to the masked one |
| `States.test.tsx` › "G7 keeps the number on one line (no-break spaces)…" | spaces kept as plain spaces |
| `States.test.tsx` › "G7 Call me again locks while busy…" | "Change phone number" left enabled while calling |
| `e2e/stories.spec.ts` › "G1 skeleton shimmer with prefers-reduced-motion: reduce" | `animate-pulse` without `motion-safe:` (Storybook rebuilt) |
| `e2e/stories.spec.ts` › "BottomNav floats fully on screen in am / en" | the nav pushed below the screen (`-bottom-10`) |
