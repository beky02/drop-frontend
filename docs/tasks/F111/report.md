# F111 report — Terms and Privacy, phone and desktop

## Review brief
- **What changed.** `/legal/terms` and `/legal/privacy` in the owner's final layout. The phone page has the bar "Terms & privacy", the
  Terms | Privacy switch, the text's own title, the banner, the numbered sections in one card and the Telegram card. The
  desktop page (lazy chunk, from 1024 px, guest and signed in) has the side menu, the H1, the card and the Telegram card.
  - `features/legal/markdown.tsx`: `splitLegal`, `lastUpdatedOf`, plain-HTML `LegalBlocks`.
  - `legal-body.tsx` (shared body), `legal-screen.tsx` (phone, InfoSwitch), `legal.module.css`.
  - `desktop/desktop-legal{,-lazy}.tsx` and `desktop-legal.module.css`.
  - `auth.legalPage` copy (en + am, copied from the board by script).
  - `shell/desktop-pages.ts` (two entries).
- **Outside owns:** `shell/desktop-pages.test.ts`, `routes.ts` (the legal rows' `headingKey`, frames and task), and
  `e2e/desktop-off-phone.spec.ts` (two visits). F110 also touches the first and the last.
- **Risk:**
  - the words: F61's word-for-word test now runs on the new body, with the title moved first (plan D2);
  - heading order and `lang` on the text vs the labels;
  - 48 px targets;
  - `/`'s size: only the two list entries reach it.
- **Decided here (PM technical/design calls, plan D1–D11):**
  - the title is the draft's own H1;
  - Terms has no subtitle ("in plain words" waits for the approved text; owner ask A1);
  - "Last updated" is drawn only when the text gives a date;
  - section numbers are kept as the text writes them ("1.");
  - the Telegram card uses `support.chatUrl` (it is hidden when the URL is null);
  - the switch replaces the history entry and keeps `?lang`.
- **Not done:**
  - the boards' plain-language text;
  - the Amharic drafts;
  - the contact blocks' line breaks (F61 rows);
  - the session gate's `/legal` exemption review (F12 pass).

## Tests proven
Each test was broken once (on the line listed) and seen to fail, then the code was restored.
- "no Telegram card without an https Telegram link (example.com, http://t.me)": `useLegalTelegram` returned
  `chatUrl` raw (no `fromServer`, no `telegramHref`). 2 failed.
- "Last updated … → null" and "today's drafts carry no date" and "title heads the page…": `lastUpdatedOf` returned
  any value (the placeholder check dropped). 4 failed.
- F61 word-for-word and block counts (terms, privacy): a section's blocks were not rendered. 4 failed.
- "the switch: … current one marked …" and "the switch without ?lang …": `aria-current` was flipped. 2 failed.
- "the switch: … the entry replaced": `replace` was removed from the switch's links. 1 failed.
- "the switch: … ?lang kept" and desktop "Privacy: … the menu keeping ?lang": `legalHref` dropped `?lang`. 2 failed.
- desktop "the side menu beside the article…" and "Privacy: Privacy current…": the menu's `aria-current` was dropped.
  2 failed.
- desktop "… the text's title as the H1 …": the desktop body was drawn at the phone's levels (title h2). 2 failed.

## Self-review
- Server is right, money, clock, idempotency: not touched (no API write, no amount, no clock).
- New values:
  - the Telegram href comes only from `useLegalTelegram` (`config.fromServer` and `telegramHref`), the same rule as Help, My drops and Claim;
  - "Last updated" comes only from `lastUpdatedOf(preface)`, and today it is null for both drafts;
  - the intro is drawn on Privacy only.
- Async tests: the Telegram tests wait for the card, or for `GET /config` in the mock log plus a beat. The desktop tests wait for `[data-desktop-legal]`.
- Static export:
  - `useSearchParams` stays inside `LegalRoute`'s `<Suspense>`;
  - the links are `/legal/<doc>/` with an optional `?lang=`;
  - the source check (`check-static-export --source`) passes.
- Boundaries and privacy:
  - no new package import, and the desktop code sits in its lazy chunk;
  - checkScreen's phone rule passes on every state, since the drafts carry only masked examples.
- Copy:
  - the new labels are in `auth.legalPage`, en + am, with the Amharic copied from the board's JSON by script;
  - no banned word;
  - the drafts are unchanged (F61's test still passes).
- Screens: every state has am + en PNGs (20 files: 4 phone, 16 desktop).
- Docs: plan.md's Files list and AC→tests names match the code. The AC table was rewritten with the real test names.

## Automated gate
| check | result | command |
|---|---|---|
| lint + typecheck (changed) | PASS, 0 errors (9 old warnings in untouched files) | `pnpm check-changed --concurrency=2` |
| i18n keys, Prettier, static export (source) | PASS | `node scripts/check-i18n.mjs`, `prettier --check`, `node scripts/check-static-export.mjs --source` |
| Vitest | PASS, 228/228 (legal 37, shell, routes, help, info-desktop) after merging main | `pnpm vitest run src/features/legal src/shell src/routes.test.ts src/features/help src/features/info-desktop` |
| mock build | PASS | `pnpm build:mock` |
| e2e: legal + desktop-legal | PASS, 39/39, no retries | `playwright test e2e/legal.spec.ts e2e/desktop-legal.spec.ts --project=static --workers=2` |
| e2e: desktop-off-phone + every-route (legal/desktop/phone rows) | PASS, 27/27 | `playwright test e2e/desktop-off-phone.spec.ts e2e/routes.spec.ts --grep "legal\|desktop\|phone" --workers=2` |
| live build | PASS | `pnpm build` |
| size | PASS: all 34 routes under 300 kB | `pnpm size` |

Size-limit, kB gzipped. The bracketed figures are F107b's report (main before F109 merged):
- the two legal routes:
  - `/legal/terms` 286.81 (282.96): the phone CSS module, the body, the Telegram card and `/config`;
  - `/legal/privacy` 283.00 (280.31).
- the largest routes:
  - `/` 298.13 (297.61);
  - `/drops` 296.42 (295.92);
  - `/drop/live` 295.83 (295.33);
  - `/drop` 295.72 (295.22);
  - `/me` 294.60 (293.79);
  - `/drop/wait` 294.39 (293.88).
- other routes:
  - `/claim` 287.87 (F109's own 286.53);
  - `/winners` 284.45 (283.95).

Routes this task doesn't touch grew by the same ~0.5 kB as `/`. Of F111's code, only `routes.ts`' strings and the two `desktop-pages.ts` entries reach `/`'s first load (checked by grepping `/`'s first-load chunks). So most of `/`'s +0.5 is main's own (the F109 and F107b merges). Main alone was not measured.
