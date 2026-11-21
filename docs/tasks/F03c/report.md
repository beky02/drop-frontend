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
