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
  paragraphs, `>` (the banner), `-` and `1.` lists, the one `|` table, `**bold**` and `` `code` ``. HTML comments are
  dropped, never rendered. No library (the bundle budget), and no HTML from the text is ever injected (React text).
- **D3 Languages:** `?lang=am|en`, else the saved locale, else `en` (scope 1). The UI (the bar's title, Back) follows
  it. The text is English for both until the translation comes (the owner's call), marked `lang="en"` for screen
  readers. When the Amharic arrives, `content/legal/*.am.md` replaces it for `am` (a follow-up).
- **D4 Open to anyone:** `/legal/*` isn't protected, and a signed-in user who owes consent isn't sent to the consent
  view from it (`session-gate.tsx`): the consent view links here, so its reader must be able to read the terms.
- **D5 Back:** the kit's `BackBar` with `BackLink` (back to the previous in-app page; the links open in a new tab, so
  usually the fallback), falling back to Welcome (scope 3). Its title is the existing `auth.terms` / `auth.privacy`
  ("Terms", "Privacy"): no new copy.
- **D6 The version:** the drafts say "Version: 2026-11-19", which is `/config`'s `consent.currentVersion` today. No
  conflict.
- **D7 The mock's `/config`** links point at the app's own `/legal/…?lang=…` (as drop-backend's render.yaml does), so the
  e2e can follow them (outside `owns`: `packages/api/src/mocks/areas/config/fixtures.ts`).

## Design
- `app/legal/{terms,privacy}/page.tsx` (server): read the markdown, render `<LegalRoute doc markdown>` in `<Suspense>`.
- `features/legal/legal-screen.tsx` (client): the language from the query, `WithMessages`, `BackBar`, the article.
- `features/legal/markdown.tsx`: `parseLegal(markdown)` → blocks; `LegalText` renders them.
- `lib/session-gate.tsx`: `/legal` exempt from the consent redirect. `lib/page-messages.ts`: `legal` (auth's labels).

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| — (the drafts, no board) | `/legal/terms?lang=en` / `?lang=am` | the draft | e2e `legal.spec.ts` | `legal-terms-{en,am}` |
| — | `/legal/privacy?lang=en` / `?lang=am` | the draft | e2e | `legal-privacy-{en,am}` |

## Files
- `apps/miniapp/content/legal/{terms,privacy}.en.md` (the owner's drafts, verbatim).
- `apps/miniapp/app/legal/{terms,privacy}/page.tsx`; `apps/miniapp/src/features/legal/{legal-screen,markdown}.tsx`
  and their tests.
- `apps/miniapp/src/lib/session-gate.tsx` (+ test); outside `owns`: `lib/page-messages.ts` (the page's messages),
  `packages/api/src/mocks/areas/config/fixtures.ts` (D7), `e2e/routes.ts` if the route list needs the two rows.
- `e2e/legal.spec.ts`; `docs/tasks/F61/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `e2e/legal.spec.ts`: the four URLs, signed out and signed in, the right page and language; the links on Welcome, log in, sign up and Me point at them |
| 2 | `markdown.test.tsx` / `legal-screen.test.tsx`: the rendered text equals the source's text (markers and comments stripped), for both drafts |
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
