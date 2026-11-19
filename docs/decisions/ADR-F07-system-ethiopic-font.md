# Amharic uses the phone's Ethiopic font

**Status:** accepted · 19 Nov 2026 (F01a review, decided by Bereket)

## Decision
The mini-app ships no Ethiopic web font. `--font-sans` is Inter (self-hosted by `next/font`, Latin and
numbers) followed by `"Noto Sans Ethiopic"` and the system stack; Inter has no Ethiopic glyphs, so Amharic
falls through to the phone's own Ethiopic font. The size budget counts every font a page preloads.

## Why
Google's "ethiopic" subset of Noto Sans Ethiopic is 197.5 kB (woff2, all weights, plus the Supplement and
Extended blocks Amharic never uses). With Inter it put every cold first load at ~406 kB against the 300 kB
budget (CLAUDE.md rule 10), and preloaded fonts compete with the JS for 3G bandwidth. On Android — nearly
all telebirr users — the system Ethiopic font *is* Noto Sans Ethiopic, the design's choice (design-spec §2),
so it costs nothing to download. First load is now ~212 kB per route.

## Consequences
- iPhones show their own Ethiopic font (Kefa), not Noto Sans Ethiopic.
- Amharic gets only the weights the phone's font has (regular and bold on most Android versions); the design's
  600 and 800 render as the nearest available weight.
- TDD §9's "subsetted Ethiopic font" is met with zero bytes. If design later needs exact weights on every
  phone, an Amharic-only subset (U+1200–137F, two weights) via `next/font/local` is the alternative; it must
  fit the budget, which now counts fonts.
- Android rendering is checked on real devices in the telebirr UAT run (F12); screenshots here come from
  desktop Chromium.
