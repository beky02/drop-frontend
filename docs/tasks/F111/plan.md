# F111 plan — Terms and Privacy, phone and desktop

**Auto-approved** (chain mode, lane B; started by the PM, 10 Dec 2026). The lead's scope (10 Dec): ready to plan, size M
(~1.5 h), no split, no backlog rows taken (the F61 rows wait for the final text or the owner).

## Understanding
`/legal/terms` and `/legal/privacy` get the owner's final layout. On the phone (360 px): the bar "Terms & privacy", a
Terms | Privacy switch, the page title, then the numbered sections in one white card and the Telegram card. From 1024 px
(guest and signed in), inside the shell's desktop chrome: the side menu (Terms · Privacy · Help & support) beside an
article with the H1, the numbered sections in one card and the Telegram card. The words stay today's: the owner's
drafts render word for word (F61 AC 2), only re-laid out: the preface (the DRAFT banner, the title, the version line)
and the `## N. Title` sections become the board's numbered sections. The boards' plain-language sections are not used.

## Doc conflicts and decisions
- **D1 Layout split (F99/F101's way).** The phone page is in the route's first load; the desktop page is a lazy chunk
  (`features/legal/desktop/`) mounted by `InfoSwitch` (`useDesktopLayout()`, `LazyBoundary`, the phone page its
  fallback, the chrome off for the visit on a failed chunk). Both draw one shared body (`legal-body.tsx`), each through
  its own CSS module: `legal.module.css` (phone) and `desktop/desktop-legal.module.css` (desktop chunk only). No new
  Tailwind utility (it would reach `/`'s first load, 297.6 of 300).
- **D2 The title is the text's own H1** (the lead's spec fix 2). The boards' "Terms of use" / "Privacy" would sit next
  to the drafts' "DROP Terms of Use" / "DROP Privacy Notice": the page title slot draws the draft's H1 (in the text's
  language, `lang="en"`), so there is no new title copy and nothing in the text is said twice. The title comes before
  the banner (the board's order); the word-for-word test models that move. A text without an H1 falls back to the
  existing `auth.terms` / `auth.privacy`.
- **D3 Subtitle** (owner ask A1). Terms' board subtitle "The rules for playing on DROP, in plain words." describes the
  plain-language draft that isn't shipped, so it is left out until the owner approves the final text; Privacy's "What we
  keep about you, why, and who sees it." is true of today's notice and is drawn. Default chosen so the task isn't
  blocked; reverting is one line.
- **D4 "Last updated"** (scope 3): drawn from the preface's "Last updated: …" only when it is a date. Today both say
  `[OWNER: date]`, so it is not drawn; the version line stays in the card as text.
- **D5 Section numbers** as the text writes them ("1."), grey before the title. The board draws "1": the text is not
  changed (scope 2).
- **D6 Telegram card** (the lead's spec fix 1): the boards link it to Help; the spec's `support.chatUrl` wins, through
  help's `telegramHref` (https t.me / telegram.me only), `config.fromServer` only, a new tab; hidden when null.
- **D7 Bar title and Back.** The phone bar's h1 is the board's "Terms & privacy" (new `auth.legalPage.title`; routes.ts
  `headingKey` follows, so every-route e2e checks it). Back keeps today's BackLink with its `/welcome/` fallback (the
  board's Me is the prototype's link; e2e expects the sign-in sheet).
- **D8 The switch** is a `nav` of two links with `aria-current="page"` (route navigation, not in-page tabs), 48 px tall
  (rule 10; the board's 44), the raised white pill drawn inside 4 px. It replaces the history entry (a tab switch: Back
  still goes where the user came from) and keeps a valid `?lang=`. The desktop menu pushes, as F99's.
- **D9 Contrast.** The phone section number uses `--c-muted-strong` (axe: the board's `#8C8BA8` on white is 3.3:1 at
  15 px); desktop keeps `--c-muted` (19 px bold is large text, 3:1).
- **D10 Amharic.** Labels copied literally from the board's JSON by script (am.json); `:lang(am)` line-heights ≥ 1.5 for
  the intro, the Telegram title and the menu. The drafts stay English in both languages (F61).
- **D11 Desktop menu** is its own (F99's InfoLayout menu is fixed to How/Fair/Help and drawn differently: a white card
  with an indigo current item; the legal board: no card, the current item white with a 1 px line). Sticky under the top
  bar as F99's. Rows 48 px (board 44).

## Design
No API change. `useConfig(api)` (the shared `/config` query, already read by the shell) for `support.chatUrl`.
- `markdown.tsx`: `parseLegal` unchanged; new `splitLegal(blocks)` → `{ preface, sections }`, `lastUpdatedOf(preface)`;
  `LegalBlocks` renders blocks as plain HTML (classes from the layout), `Inline` exported.
- `legal-body.tsx`: `LegalBody({ doc, page, lang, level, look })` (`page` from `useLegalPage`: title, preface, sections,
  `updated`) — the article (`lang` = the text's): the
  title (h1 desktop / h2 phone), the intro and Last updated (`lang` = the app's), the banner notes, the card (the
  preface's remaining blocks, then each section with its numbered heading, h2 desktop / h3 phone). `LegalTelegram`
  (the card link). `useLegalPage(text)` parses once. `legalLook(styles)` / `telegramLook(styles)` take each layout's
  classes from its CSS module (one name list; a missing class throws outside production; review Q3).
- `legal-screen.tsx`: `LegalRoute` (Suspense, `?lang`) → `LegalScreen` → `InfoSwitch(phone, LazyDesktopLegal)`.
- `desktop/desktop-legal.tsx` (+ lazy): `main[data-desktop-legal]`, menu, article, Telegram card.
- `shell/desktop-pages.ts`: `/legal/terms`, `/legal/privacy` for everyone.
- i18n `auth.legalPage`: title, privacyIntro, updated, help, contactT, contactCta (en + am).

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| Final · Terms | /legal/terms | signed out, 360 | legal.spec | legal-terms-{en,am} |
| Final · Privacy | /legal/privacy | signed out, 360 | legal.spec | legal-privacy-{en,am} |
| Desktop · Terms | /legal/terms | signed in, 1440/1024 | desktop-legal.spec | desk-legal-terms-signed-{1440,1024}-{en,am} |
| Desktop · Privacy | /legal/privacy | signed in, 1440/1024 | desktop-legal.spec | desk-legal-privacy-signed-… |
| Desktop · Terms · guest | /legal/terms | guest, 1440/1024 | desktop-legal.spec | desk-legal-terms-guest-… |
| Desktop · Privacy · guest | /legal/privacy | guest, 1440/1024 | desktop-legal.spec | desk-legal-privacy-guest-… |
| (any) | both | no Telegram link (`chatUrl` null) | Vitest | — |

## Files
- `apps/miniapp/src/features/legal/markdown.tsx` — split, Last updated, plain-HTML blocks.
- `apps/miniapp/src/features/legal/legal-body.tsx` (new) — the shared body and Telegram card.
- `apps/miniapp/src/features/legal/legal-screen.tsx` — the phone page, the switch, InfoSwitch.
- `apps/miniapp/src/features/legal/legal.module.css` (new) — phone styles.
- `apps/miniapp/src/features/legal/desktop/{desktop-legal.tsx,desktop-legal-lazy.tsx,desktop-legal.module.css}` (new).
- `apps/miniapp/src/features/legal/legal-screen.test.tsx` — F61's tests on the new body + the phone page;
  `desktop/desktop-legal.test.tsx` (new).
- `packages/i18n/src/messages/auth/{en,am}.json` — `legalPage`.
- `apps/miniapp/src/shell/desktop-pages.ts` — two entries (owned: append only).
- **Outside owns** (named for the PM): `apps/miniapp/src/shell/desktop-pages.test.ts` (its list equality test),
  `apps/miniapp/src/routes.ts` (the two legal rows' `headingKey` → the new bar title, `frames`, `task`),
  `e2e/desktop-off-phone.spec.ts` (two visits: every desktop page must be opened there), `docs/v2/routes.md` (the two
  legal rows name the boards and F111, after review S2). F110 touches the first and the
  last: a small conflict, keep both sides.
- `e2e/legal.spec.ts` — the new phone layout, the switch; `e2e/desktop-legal.spec.ts` (new).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | e2e/legal.spec.ts `legal-<doc>-<locale>: signed out, the draft at /config's URL` (checkScreen 360, the Telegram card); e2e/desktop-legal.spec.ts `desk-legal-<doc>-<signed\|guest>-<1440\|1024>-<locale>` (checkScreen, fullPage; menu 260, article ≤ 820, 72 px to the footer, no sideways scroll) | the boards' layout, en + am, checkScreen passes |
| 1 | legal-screen.test.tsx "the text's title heads the page, the draft's own banner comes next as a note, then the card", "the card: the version line, then one section per `## N.` …", "the bar's h1 is the board's title …"; desktop-legal.test.tsx "the side menu beside the article: …" | structure and copy |
| 1 | legal-screen.test.tsx F61 "the rendered text is the owner's file's, every word (the title first) …" and "every heading, paragraph, banner, table and list is its own block …" (on LegalBody) | the text unchanged in the new layout |
| 2 | legal-screen.test.tsx "the switch: Terms and Privacy link both pages …", "the switch without ?lang …"; e2e legal.spec "the switch moves between the pages, keeping ?lang, and Back still leaves them"; desktop-legal.spec "the side menu moves between the pages and to Help & support …", "the menu keeps the text's language …"; desktop-legal.test.tsx "Privacy: Privacy current, … the menu keeping ?lang" | navigation by query-free static routes |
| 3 | `pnpm size` | every route < 300 kB |
| 4 | the gate (report.md) | — |
| D3 | legal-screen.test.tsx "Terms draws no intro …", "the article is in the text's language; the labels in the app's …" | the subtitle rule |
| D4 | legal-screen.test.tsx "<line> → <date> (scope 3: drawn only for a date)", "a date in the text draws the board's line …", "today's drafts carry no date: no line drawn" | scope 3 |
| D6 | legal-screen.test.tsx "the Telegram card: /config's Telegram chat …", "no Telegram card without an https Telegram link (…)" | hidden when null |
| D1 | desktop-legal.test.tsx "narrower than 1024 px: the phone page …", "a failed desktop chunk: the phone page instead"; e2e desktop-off-phone.spec.ts (the legal visits) and desktop-legal.spec "Terms at 768 …" | the layout split, no desktop code on a phone |
| — | desktop-legal.spec "a guest stays on the page, under the desktop chrome …" (the lead's ask) | the `/legal` exemption holds with the chrome |

## Risks
- Size: the desktop chunk is lazy; phone CSS module on the legal routes only; `/` gains two list entries.
- Privacy: the drafts contain only masked example numbers (checkScreen's phone rule runs on every state).
- a11y: heading order (h1 bar → h2 title → h3 sections; desktop h1 → h2), `lang` on the text vs the labels, 48 px
  targets, contrast (D9).
- Merge with F110: desktop-pages.ts(.test), desktop-off-phone.spec.ts.

## Out of scope
The boards' plain-language text, Amharic drafts, the contact blocks' line breaks (F61 rows), the session gate's `/legal`
exemption (F12 pass).

## Sub-tasks
None.
