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
| final verify | `pnpm verify` | (after the review) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS (sign up as its board: the PM) | `e2e/legal.spec.ts`: the four URLs signed out (with `checkScreen`), signed in, and owing consent; the links on Welcome, log in and Me point at `/legal/<page>?lang=<locale>` and open the page; `session-gate.test.tsx` "a first-time user on /legal/… stays there and reads it". Sign up has no links (below) |
| 2 | PASS | `legal-screen.test.tsx`: both drafts' text, block by block, equals the source's words (markers and comments stripped); the banner first; comments never shown |
| 3 | checkScreen PASS; verify pending | `checkScreen()` on both pages in en and am (`legal-terms-*`, `legal-privacy-*`); `pnpm verify` after the review; the panel |

## Tests proven
| test | what was broken |
|---|---|
| `legal-screen.test.tsx` "%s: the rendered text is the owner's file's, every word, and no source comment is shown" | the renderer dropped one character after each bold (`text.slice(last + 1)`): red. Then comments not stripped: red |
| `session-gate.test.tsx` "a first-time user on /legal/terms/ (and /privacy/) stays there and reads it" | the `!isLegal(path)` exemption removed: both red (sent to `/welcome`) |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| — (no board) | `legal-terms` | `legal-terms-am.png` | `legal-terms-en.png` | the kit: BackBar, the amber banner, h2/h3, body text at 360 px |
| — (no board) | `legal-privacy` | `legal-privacy-am.png` | `legal-privacy-en.png` | the same |

## Review findings
(pending)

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
- `FALLBACK_CONFIG`'s Terms/Privacy URLs (used only when `/config` can't be read) still point at the contract's
  examples (`https://drop.et/<lang>/terms`). They could point at the app's own `/legal/<page>?lang=` on its origin.
- When the Amharic text arrives: `content/legal/*.am.md` for `am`, and the `lang` of the article follows it.
- When the final text arrives: swap the files; the banner goes with the drafts' first lines.
