---
id: F24a
title: "V2 kit (@drop/ui/kit), its tokens, copy and dates"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F21]
lane: A
backend: []
owns:
  - packages/ui/src/kit/**
  - packages/ui/package.json # the `./kit` entry
  - packages/ui/tokens.css # the owner's contrast calls (avatar-2/4, muted-strong, field line, focus)
  - packages/ui/styles.css # the V2 utilities those tokens need, text-v2-para, the kit focus ring
  - packages/ui/src/tokens.test.ts # kit transitions name a --m-* duration
  - packages/ui/src/contrast.test.ts
  - packages/i18n/src/messages/common/*
  - packages/i18n/src/messages/dropCard/*
  - packages/i18n/src/messages/states/* # G3's "Wi-Fi" only
  - packages/i18n/src/format.ts
  - packages/core-ts/src/ethiopian-date.ts
  - packages/core-ts/src/ethiopian-date.test.ts
  - packages/core-ts/src/index.ts # exports the conversion
  - packages/core-ts/src/index.test.ts # its export list is pinned
  - packages/i18n/src/index.ts # exports useDateLine
  - packages/i18n/src/date-line.test.tsx # AC6's dateLine cases
  - packages/i18n/src/messages.test.tsx # AC9's "no plain Wi-Fi" check
  - "docs/tasks/F24a/**"
  - "docs/tasks/F24/{spec,plan}.md (the split line and the plan)"
  - docs/tasks/F24b/spec.md # the split's second part
frames: ["V2Home", "V2HomeFirst", "V2Drops", "V2Winners", "V2Me", "V2Detail", "V2Live", "V2Waiting", "States"]
touches_money: false
touches_live: false # the clock pieces only display the time they are given
touches_ui: true
touches_api: false
touches_security: true # MaskedPhone (the masks every V2 screen shows)
---
# F24a — the V2 kit

**Split from F24** (the owner's speed-up, 26 Nov 2026: past ~4 h, "kit first, then shell"). F24b is the shell, the
zustand stores and `e2e/shell.spec.ts`. F24's spec keeps the full scope; this part is its kit, copy, dates and tokens.
**Read first:** docs/tasks/F24/spec.md (Scope: the kit, Dates, Copy, G3), docs/tasks/F24/plan.md, docs/handoff/05-design-system.md.

## Scope
- The kit in `packages/ui/src/kit/<component>/`, exported through `@drop/ui/kit` only: the 29 components F24's Scope
  lists (Chrome, Actions, Drops, Feedback, Lists and people), each with its Vitest file. V1 and `@drop/ui` untouched.
- The owner's answers 1–4 (26 Nov 2026): the five canvas contradictions follow 05-design-system; avatar-2 and avatar-4
  darkened to 4.5:1 with white initials; a darker token for icons and placeholders that carry meaning; an outer offset
  focus outline that shows on any surface, and field borders at 3:1. Additive tokens: no V1 file changes.
- The kit's strings in `common` (en, am; "Last call" drafted for the owner's copy review); `dropCard` filled with its
  sample values as slots, except lines `docs/v2/money-copy.md` lists as pending or doesn't list.
- `ethiopian-date.ts` and `dateLine` (F24 Scope: Dates). G3's "Wi‑Fi" stays whole.

Out: the shell, zustand, `e2e/shell.spec.ts`, the axe rule scope and V1 Home/Settings losing their BottomNav (F24b).

## Acceptance criteria
F24's ACs 1–6 and 9, and 10's kit part: `pnpm size` before and after (≈ 0: no app imports the kit yet), no route over
290 KB. The plan's per-component state table is AC1's list.
