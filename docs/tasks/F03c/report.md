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
