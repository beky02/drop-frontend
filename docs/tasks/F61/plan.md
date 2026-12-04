# F61 plan: the Terms and Privacy pages (the drafts)

auto-approved (chain + lane mode, lane B; the PM, 3 Dec 2026: "F61 is unblocked… Lane B's queue: F68 → F61 → F12h"; F68
waits for AC power, so F61 runs meanwhile on its own branch). Branch `task/F61-legal-pages` from local main cee20c8. No
project-lead scope in lane mode.

## Understanding
`/config` sends the Terms and Privacy links as `https://<the mini-app's host>/legal/{terms,privacy}?lang=en|am`, and
those routes don't exist, so the links on Welcome, log in, sign up and Me open the 404 page. This task adds the two
pages, showing the owner's English drafts word for word, with their own "DRAFT for legal review… Not legal advice"
banner, the source comments hidden, open to anyone, in both languages' UI (the text English for now).

## Doc conflicts and decisions
- **D1 The text** is copied verbatim from `docs/legal/{terms,privacy}.en.md` into `apps/miniapp/content/legal/` and read
  at build time by each route's server page (`node:fs`; the static export writes it into the page: no runtime server,
  no fetch). The client screen gets it as a prop.
- **D2 Rendering** is a small renderer for exactly what the drafts use (`features/legal/markdown.tsx`): headings,
  paragraphs, `>` (the banner), `-` and `1.` lists (an ordered item keeps its own number), the `|` tables (two in the
  terms, one in the privacy notice), `**bold**` and `` `code` ``. HTML comments are
  dropped, never rendered. No library (the bundle budget), and no HTML from the text is ever injected (React text).
- **D3 Languages:** `?lang=am|en` picks the text, else the saved locale, else `en` (scope 1). The UI (the bar's title,
  Back) stays in the app's language: the links carry the language the app is in, so the two agree when a user follows
  them; switching the whole app's language from a link isn't this task's. The text is English for both until the
  translation comes (the owner's call), marked `lang="en"` for screen readers. When the Amharic arrives,
  `content/legal/*.am.md` replaces it for `am` (a follow-up).
- **D4 Open to anyone:** `/legal/*` isn't protected, and a signed-in user who owes consent isn't sent to the consent
  view from it (`session-gate.tsx`): the consent view links here, so its reader must be able to read the terms.
- **D5 Back:** the kit's `BackBar` with `BackLink` (back to the previous in-app page; the links open in a new tab, so
  usually the fallback), falling back to Welcome (scope 3). `BackLink` never goes back to a sign-in page (its rule), so
  a reader who came from log in in the same tab lands on Welcome; the links open a new tab, so log in stays as it was
  in its own tab (spec review S2). Its title is the existing `auth.terms` / `auth.privacy`
  ("Terms", "Privacy"): no new copy.
- **D6 The version:** the drafts say "Version: 2026-11-19", which is `/config`'s `consent.currentVersion` today. No
  conflict.
- **D7 The mock's `/config`** links point at `https://drop.test/legal/<page>?lang=<locale>` (the shape drop-backend's
  render.yaml serves, on the mock's host: the links must stay `https:`), so the e2e follows their path and query
  (outside `owns`: `packages/api/src/mocks/areas/config/fixtures.ts`). The app's `FALLBACK_CONFIG` (used only when
  `/config` can't be read) keeps the contract's example URLs: a follow-up, outside `owns`.
- **D8 The source comments** are stripped when the page is built (`withoutComments`), so they're in neither the screen
  nor the page source; the renderer drops any left as well.
- **D10 Sign up (A4)** has no Terms/Privacy links: its checkbox names them, as its board (V2AuthProfile) and handoff
  04-screens A4 show. The spec's AC 1 lists sign up; the PM (3 Dec 2026): "Leave A4 as its board has it and count AC 1
  met by Welcome, log in and Me" (a follow-up puts `LegalLine` under the checkbox).
- **D11 Open under a failed sign-in:** the gate shows the sign-in error in place of a route, but not on the two legal
  pages (they need no session; a link opens a new tab whose launch may fail: quality review Q1). The exemptions match
  exactly `/legal/terms` and `/legal/privacy` (security review SEC1).
- **D9 The route rows:** the static-export guard wants every page in `src/routes.ts`, and the route test wants each row
  in `docs/v2/routes.md`. Both get two rows (`/legal/terms`, `/legal/privacy`, task F61, no board: `—`). The spec's
  `owns` says `src/lib/routes*`; the file is `src/routes.ts`. `docs/v2/routes.md` is outside `owns`.

## Design
- `app/legal/{terms,privacy}/page.tsx` (server): read the markdown, render `<LegalRoute doc markdown>` in `<Suspense>`.
- `features/legal/legal-screen.tsx` (client): the language from the query, `BackBar`, the article. The page wraps it in
  `WithMessages add={PAGE_MESSAGES.auth}` (auth's "Terms" and "Privacy" labels; no new namespace).
- `features/legal/markdown.tsx`: `withoutComments`, `parseLegal(markdown)` → blocks; `LegalText` renders them.
- `lib/session-gate.tsx`: `/legal` exempt from the consent redirect.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| — (the drafts, no board) | `/legal/terms?lang=en` / `?lang=am` | the draft | e2e `legal.spec.ts` | `legal-terms-{en,am}` |
| — | `/legal/privacy?lang=en` / `?lang=am` | the draft | e2e | `legal-privacy-{en,am}` |

## Files
- `apps/miniapp/content/legal/{terms,privacy}.en.md` (the owner's drafts, verbatim).
- `apps/miniapp/app/legal/{terms,privacy}/page.tsx`; `apps/miniapp/src/features/legal/{legal-screen,markdown}.tsx`
  and their tests.
- `apps/miniapp/src/lib/session-gate.tsx` (+ test); `apps/miniapp/src/routes.ts` (D9).
- Outside `owns`: `packages/api/src/mocks/areas/config/fixtures.ts` (D7), `docs/v2/routes.md` (D9), `.prettierignore`
  (the drafts are kept byte for byte), `packages/i18n/src/messages/placeholder/{en,am}.json` (a route row's `titleKey`
  must be a placeholder key: auth's "Terms"/"Privacy" copied by script, the same words, no new copy).
- `e2e/legal.spec.ts`; `docs/tasks/F61/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `e2e/legal.spec.ts`: the four URLs, signed out, signed in and owing consent, the right page and language; the links on Welcome, log in and Me point at them (sign up: D10); `session-gate.test.tsx`: owing consent and a failed sign-in keep the pages, look-alikes don't |
| 2 | `legal-screen.test.tsx`: the rendered text equals the source's words (the test's own reading), block counts match the source, no marker shows, for both drafts |
| 3 | `checkScreen()` in en and am on both pages; `pnpm verify`; the panel: spec, quality, design-match |

## Risks
- **Legal text altered:** the test compares every word; the renderer never rewrites text.
- **Security:** no `dangerouslySetInnerHTML`; links in the text (none today) would render as text.
- **Bundle:** the text rides in the page, not the shared JS; the renderer is small.
- **Smoke:** not relevant (no API, socket, money or session change: the owner's rule).

## Out of scope
Writing or translating the text; the consent flow; the final text (a follow-up swaps the files and drops the banner).

## Sub-tasks
None.
