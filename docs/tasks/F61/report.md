# F61 report: the Terms and Privacy pages (the drafts)

## Review brief
- **The text** (`apps/miniapp/content/legal/{terms,privacy}.en.md`): the owner's drafts from `docs/legal/`, copied byte
  for byte (`cmp` clean; Prettier ignores the folder). Each route's server page reads its file at build time
  (`node:fs`), strips the `<!-- src: … -->` comments (`withoutComments`) and hands the client screen one text object
  for both languages. The comments never reach the page, its source included.
- **The renderer** (`features/legal/markdown.tsx`): `parseLegal` reads exactly what the drafts use (headings,
  paragraphs, the `>` banner, `-`/`1.` lists, the one table, `**bold**`, `` `code` ``) into blocks. `LegalText` renders
  them as React text: no `dangerouslySetInnerHTML`, no links built from the text. The drafts' `#` is an `h2` (the bar's
  title is the page's `h1`). The banner is a `role="note"` amber block.
- **The screen** (`features/legal/legal-screen.tsx`, `app/legal/{terms,privacy}/page.tsx`): `?lang=am|en` picks the
  text, else the app's language (both English for now, `article lang="en"`). The bar (`BackBar`, auth's "Terms" /
  "Privacy") stays in the app's language. Back returns to the in-app page, else Welcome.
- **Open to anyone** (`lib/session-gate.tsx`): `/legal/*` isn't protected, and a signed-in user who owes consent isn't
  sent to the consent view from it. That view links here.
- **Plumbing:**
  - `src/routes.ts` gets two rows: the static-export guard wants every page listed. `docs/v2/routes.md` gets the same
    two rows, with board "—".
  - The placeholder messages get `terms`/`privacy`, copied from auth by script. A route row's `titleKey` is typed
    as a placeholder key.
  - The mock's `/config` links take drop-backend's shape: `https://drop.test/legal/<page>?lang=<locale>`.
- **Not done:**
  - the Amharic text and the final text (the owner's);
  - the app's `FALLBACK_CONFIG` URLs (a follow-up);
  - switching the app's language from a link's `?lang`.
- **Smoke: not relevant.** The task has no API, socket, money, session or contract change (the owner's rule; the PM
  said so for F61).

## Automated gate
| check | command | result |
|---|---|---|
| check | `pnpm check` | PASS on rerun: one load timeout (`handle-sheet.test.tsx`, untouched; 3 of 3 alone) |
| build | `pnpm build` | PASS: `/legal/privacy` and `/legal/terms` exported (○ static); no `src: ` in the built HTML |
| size | `pnpm size` | PASS: `/legal/terms` 276.09 kB, `/legal/privacy` 272.78 kB (limit 290 kB; the largest route 287.62 kB, unchanged) |
| e2e | `playwright --project=static` legal, routes, messages, smoke, auth, welcome, me, session, back | 376 passed. The 3 fails were legal.spec's own: sign up has no links (see "Sign up" below), and log in read the link before `/config` answered (fixed: the test waits for `/config`'s href). Rerun of legal.spec ×2: 40/40 |
| final verify | `pnpm verify` (main 28f01052 merged in: F66a, F68) | **PASS** (23:15–23:27): 30/30 turbo tasks; unit miniapp 2,090; e2e 1,037 + 106 (live build) + 2 passed, none flaky; `/legal/terms` 276.66 kB, `/legal/privacy` 273.59 kB, the largest `/drop/live` 288.12 kB (limit 290) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS (sign up as its board: the PM) | `e2e/legal.spec.ts`: the four URLs signed out (with `checkScreen`), signed in, and owing consent; the links on Welcome, log in and Me point at `/legal/<page>?lang=<locale>` and open the page; `session-gate.test.tsx` "a first-time user on /legal/… stays there and reads it". Sign up has no links (below) |
| 2 | PASS | `legal-screen.test.tsx`: both drafts' text, block by block, equals the source's words (markers and comments stripped); the banner first; comments never shown |
| 3 | PASS | `checkScreen()` on both pages in en and am (`legal-terms-*`, `legal-privacy-*`); `pnpm verify` green; the panel (spec, quality, design-match, security): Q1 MAJOR fixed, the minors fixed or followed up; none open |

## Tests proven
| test | what was broken |
|---|---|
| `legal-screen.test.tsx` "%s: the rendered text is the owner's file's, every word, and no source comment is shown" | the renderer dropped one character after each bold (`text.slice(last + 1)`): red. Then comments not stripped: red |
| `session-gate.test.tsx` "a first-time user on /legal/terms/ (and /privacy/) stays there and reads it" | the `!isLegal(path)` exemption removed: both red (sent to `/welcome`) |
| `session-gate.test.tsx` "a sign-in error on /legal/terms/ (and /privacy/) keeps the page" (Q1) | written before the fix: both red (the error screen in place of the page); green with it |
| `session-gate.test.tsx` "a first-time user on /legalx/, /legal-terms/, /legal/, /legal/other/, /legal/..%2fme/, /legal/terms/x/ is still sent to /welcome" (SEC2) | `isLegal` loosened to `startsWith("/legal")`: all six red |
| `legal-screen.test.tsx` "%s: every heading, paragraph, banner, table and list is its own block…" (Q4) | blank lines no longer ending a paragraph (every paragraph merged): both red. (Before the paragraph count was added it stayed green: the reviewer's point) |
| `legal-screen.test.tsx` word for word, with the test's own reading (Q4) | the lost character after a bold again: red |
| `legal-screen.test.tsx` "the fee table, the lists…" list numbers (Q2) | `value={item.n}` removed: red ("6", "7" expected) |
| `legal-screen.test.tsx` "a heading or a table right under a list ends it" (Q6) | the list loop's block stop removed: red |
| `legal-screen.test.tsx` "?%s with the app in %s shows the text %s" (Q3) | `?lang` ignored: 2 red; an unknown or missing `?lang` falling back to `en` instead of the app's language: 2 red |
| `e2e/legal.spec.ts` "%s, signed in owing consent…, stays on the page" (Q5, with the 1 s settle) | the gate's exemption removed, mock rebuilt: all 4 red |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| — (no board) | `legal-terms` | `legal-terms-am.png` | `legal-terms-en.png` | the kit: BackBar, the amber banner, h2/h3, body text at 360 px |
| — (no board) | `legal-privacy` | `legal-privacy-am.png` | `legal-privacy-en.png` | the same |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | a failed sign-in (a new tab's launch: 429/503, offline, a refused telebirr prompt) showed "Sign-in failed · Try again" in place of the legal text | fixed in 38cd438e: `shown` skips the legal pages too; test red first |
| SEC1 | security | MINOR | the exemption was a `/legal/` prefix: any later page under it, and `/legal/..%2fme/` on a host that decodes `%2f`, skipped consent | fixed in 38cd438e: exactly `/legal/terms` and `/legal/privacy` |
| SEC2 | security | MINOR | no test that a look-alike path still goes to the consent view | fixed in 38cd438e: six paths, red with a prefix match |
| Q2 | quality | MINOR | an ordered list lost the source's numbers (`6. six` read 1) | fixed: items keep `n`, `<li value>`; test asserts it |
| Q3 | quality | MINOR | the `?lang` pick wasn't visible to any test (the same text both ways) | fixed: five cases with two different texts |
| Q4 | quality | MINOR | the AC 2 oracle was the renderer's own code and patterns; structure unchecked | fixed: the oracle lives in the test with its own patterns; heading/paragraph/banner/table/list counts from the source; no marker shows |
| Q5 | quality | MINOR | the e2e's "stays" checked once, right after `/me` | fixed: checked again 1 s later; red without the exemption |
| Q6 | quality | MINOR | dead branches; a heading or table right under a list was swallowed into it | fixed: a `never` check; the list ends at a heading, quote or table |
| S1 | spec | MINOR | plan's AC 1 row still named sign up; the A4 conflict not in the plan; "the one table" | fixed: D10, the row, "two tables in the terms" |
| S2 | spec | MINOR | Back from log in (same tab) lands on Welcome: `BackLink` skips sign-in pages | recorded in D5 (no code change: the links open a new tab) |
| D1 | design-match | MINOR | the banner's corners and padding tighter than the other amber cards | fixed: `rounded-v2-card px-s-6 py-s-5` |
| D2 | design-match | MINOR | the contact block's lines run together (the source has no line-break marks; its paragraphs are hard-wrapped, so keeping every newline would break them) | follow-up: the final text marks the breaks |
| D3 | design-match | MINOR | table cells centred vertically; "Warm-/up" breaks | fixed: `align-top`; the break at the hyphen stays (no `nowrap`: the 11-column table must fit 328 px) |

Notes:
- Security, NOTES: a legal link opened in a new tab starts the app's session as any page does (the F63 launch refresh,
  `GET /me`): the app shell's start, not the page's own call; the page reads nothing itself.
- Perf (quality's note): each draft is in the page twice (the rendered HTML and the RSC payload). Measured: terms 54.7 KB
  raw, 15.7 KB gzipped HTML; the shared JS and the route's first load stay in budget. A server-rendered `LegalText` could
  drop the copy: not now.
- Design note: `main` is `max-w-md` (448 px) like bid-log; the system's 420 px max isn't visible at 360 px.

## Sign up (the PM's call, 3 Dec 2026)
The spec's AC 1 says the links on "Welcome, log in, sign up and Me" reach the pages. Sign up (A4) has no links. Its
checkbox reads "I'm 18 or older, and I accept DROP's Terms and Privacy.", as the V2AuthProfile board and handoff
04-screens.md A4 show it. Log in (A2), the step before it, carries the linked legal line. Linking the words inside a
checkbox label would be a UI change in `features/auth` (outside `owns`). An in-label link is also a known a11y trap:
a tap on it can tick the box. So F61 leaves A4 as its board has it.

**The PM, 3 Dec 2026:** "Leave A4 as its board has it and count AC 1 met by Welcome, log in and Me." The PM is filing a
follow-up: A4 shows the existing `LegalLine` (log in's linked Terms · Privacy line) under the checkbox, not inside the
label. It needs no new copy, and a tap on a link can't tick the box.

## Gaps
- No design board: the pages use the kit (`BackBar`, the type scale, the amber tint for the banner). design-match checks
  them against the system, not a frame.
- The links open a new tab. The e2e follows each link's path and query in the same tab, because the mock's host isn't
  the test server's.

## Follow-ups
- The contact blocks (terms §15, privacy §13): the final text marks its line breaks, or the renderer learns them (D2).
- `FALLBACK_CONFIG`'s Terms/Privacy URLs (used only when `/config` can't be read) still point at the contract's
  examples (`https://drop.et/<lang>/terms`). They could point at the app's own `/legal/<page>?lang=` on its origin.
- When the Amharic text arrives: `content/legal/*.am.md` for `am`, and the `lang` of the article follows it.
- When the final text arrives: swap the files; the banner goes with the drafts' first lines.
