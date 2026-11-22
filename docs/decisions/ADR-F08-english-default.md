# English is the default language

**Status:** accepted · 22 Nov 2026 · replaces ADR-F05's "`am` default" (the rest of ADR-F05 stands)

## Decision
`en` is what anyone without a saved language reads: the exported HTML, the first paint with an empty cache, A1 for a
first-time user and a visitor outside telebirr. A saved language always wins.

## Why
The product owner's request (22 Nov 2026): "lets make the english as default language".

## Consequences
- A first-time user reads A1 in English unless they switch, and the language on screen is saved when they consent
  (F02b C3), over the server's column default.
- Someone asked to accept new rules, with no language cached on the phone, gets their saved language once `/me`
  answers, so consent doesn't save the default over it.
- The cache's key is now `drop.locale.v2`. The app wrote the old default into `drop.locale` by itself, so a value
  there is no proof of a choice and is ignored. Amharic saved on the server returns with `/me`; a choice that only
  ever lived on the phone (before consent, or outside telebirr) is made once more. The mock's saved user moved to
  `drop.mocks.user.v2` for the same reason.
- An Amharic user's exported HTML is English until the app's JavaScript runs.
- `om` still reads Amharic (F02b decision 3), and the language switch keeps its order.
- Amharic stays complete, with rule 8's type rules.

## Conflicts left for their owners
- drop-backend: `users.locale` defaults to `am`, as do its PRD and TDD. Until that changes a user is `am` on the
  server until consent saves the screen's language, and existing rows can't tell a chosen `am` from the default.
- This repo: PRD principle 9 ("Amharic is the default"), TDD §9 and its folder map ("am (default)"), design-spec §1.6
  ("Amharic first").
