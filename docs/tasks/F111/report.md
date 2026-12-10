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
- After review:
  - "no Telegram card without an https Telegram link" (Q1, the 50 ms sleep replaced):
    - The break: `useLegalTelegram` returned `chatUrl` raw.
    - The first rewrite (the query's `success`, then `act(async () => {})`) failed only the example.com row, three runs out of three. `http://t.me/drop` stayed green: TanStack tells its observers in a 0 ms task, so the page hadn't re-rendered yet. The old 50 ms sleep hid the same race.
    - With a 0 ms task inside `act` (queued after the query's own), both rows fail on all three runs. Restored, the tests pass 3/3.
  - "a `###` sub-heading … read and counted" and "a `###` is one level under the sections" (Q2): a `###` was drawn as `h5`. 2 failed.
  - "a layout's CSS module missing one of the body's classes throws" (Q3): the missing-class check was turned off. 1 failed.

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
Final run, after the review fixes (`d7007dc3`). `main` had not moved since the merge of 44ce2f15, so nothing was merged in.

| check | result | command |
|---|---|---|
| lint + typecheck (changed) | PASS, 0 errors (the old warnings in untouched files only) | `pnpm check-changed --concurrency=2` |
| Vitest | PASS, 231/231 (legal 40) | `pnpm vitest run src/features/legal src/shell src/routes.test.ts src/features/help src/features/info-desktop` |
| mock build | PASS (cache miss) | `pnpm build:mock` |
| e2e: legal + desktop-legal + desktop-off-phone | PASS, 62/62, no retries | `playwright test e2e/legal.spec.ts e2e/desktop-legal.spec.ts e2e/desktop-off-phone.spec.ts --project=static --workers=2` |
| live build | PASS (cache miss) | `pnpm build` |
| size | PASS: all 34 routes under 300 kB. `/` 298.12, `/legal/terms` 286.87, `/legal/privacy` 283.06, `/drops` 296.42 | `pnpm size` |

The run before review (`da3a9191`):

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

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 Boards matched at 360 and 1440/1024 (guest and signed in), en and am; checkScreen passes | PASS | e2e legal.spec `legal-{terms,privacy}-{en,am}` and desktop-legal.spec `desk-legal-{terms,privacy}-{signed,guest}-{1440,1024}-{en,am}` (checkScreen in each, 39/39); the screenshots below; deviations listed |
| 2 The switch and the side menu move between `/legal/terms` and `/legal/privacy` (no dynamic segments) | PASS | legal.spec "the switch moves between the pages, keeping ?lang, and Back still leaves them"; desktop-legal.spec "the side menu moves between the pages and to Help & support (F111 AC2), the menu sticky"; Vitest switch/menu tests |
| 3 Every route under 300 kB | PASS | `pnpm size`: max `/` 298.13 |
| 4 Gate | PASS | Automated gate above |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| Final · Terms | signed out, 360 | legal-terms-am.png | legal-terms-en.png | yes, with the deviations below |
| Final · Privacy | signed out, 360 | legal-privacy-am.png | legal-privacy-en.png | yes, with the deviations below |
| Desktop · Terms | signed in, 1440 / 1024 | desk-legal-terms-signed-{1440,1024}-am.png | …-en.png | yes, with the deviations below |
| Desktop · Privacy | signed in, 1440 / 1024 | desk-legal-privacy-signed-{1440,1024}-am.png | …-en.png | yes, with the deviations below |
| Desktop · Terms · guest | guest, 1440 / 1024 | desk-legal-terms-guest-{1440,1024}-am.png | …-en.png | yes, with the deviations below |
| Desktop · Privacy · guest | guest, 1440 / 1024 | desk-legal-privacy-guest-{1440,1024}-am.png | …-en.png | yes, with the deviations below |

## Review findings
Panel: spec-verifier, quality-reviewer, design-match, and a narrow security-reviewer (the Telegram href, markdown never injected as HTML, the desktop chrome on `/legal` for guests and consent). All four: PASS, no BLOCKER or MAJOR.

| id | reviewer | severity | finding | outcome |
|---|---|---|---|---|
| Q1 | quality | MINOR | The "no Telegram card" test slept 50 ms after `GET /config`, so on a slow runner it could pass before the answer | fixed: it waits for the query's `success`, then flushes TanStack's 0 ms notify in `act`. Proven: the `http://t.me` row the old wait let through now fails under the break |
| Q2 | quality | MINOR | The F61 word-for-word helpers read `h1–h3` only: a `###` (drawn h4 on the phone) in the final text would fail them | fixed: `h4` added to the three selectors; new tests for a `###` in a draft and for its level on both layouts |
| Q3 | quality | MINOR | The `LegalLook`/Telegram class maps were written twice with 14 `styles.x!` each: a renamed class would vanish quietly | fixed: `legalLook(styles)` / `telegramLook(styles)` in legal-body.tsx, one name list, a missing class throws outside production; tested |
| — | quality (note) | — | plan.md Design still had the old `LegalBody` signature | fixed |
| — | quality (note) | — | desktop-legal.spec "a guest stays" waits 1 s after the bar shows | kept: the session gate's redirect would come after the first paint; the second is what the test proves |
| D1 | design | MINOR | The phone uses the kit's white BackBar ("‹"), not the board's transparent bar with "←" | kept: BackBar is the app-wide bar (Help, Winner, every phone page); listed under Deviations |
| D2 | design | MINOR | The phone PNGs were 360×800 crops, so the phone Telegram card was never in a screenshot | fixed: the phone `checkScreen` takes the whole page (`fullPage`) |
| D3 | design | MINOR | The switch pill's shadow is a raw `0 1px 4px rgba(27,26,58,.12)`, not a token | follow-up: it is the board's value and the same raw shadow as Winner's two pills (winner.module.css:72, desktop.module.css:80); a `--e-pill` token for all three belongs to one small UI task |
| S1 | spec | MINOR | README's F111 row says `in_progress`; the spec says `verifying` | for the PM (lane mode: README is the PM's) |
| S2 | spec | MINOR | docs/v2/routes.md's legal rows still named only F61 and no boards | fixed: both rows name the six boards and F111 (outside owns, named in plan.md) |
| S3 | spec | MINOR | "with the deviations below" but no Deviations section yet | fixed: Deviations below |
| S4 | spec | MINOR | Terms has no subtitle (plan D3), a copy call still open | carried as owner ask A1 |
| — | security (note) | — | A signed-in user who still owes consent now sees the signed-in top bar (wallet pill, bell, avatar) on `/legal` at 1024 px and wider, where before they saw no chrome | no change: reads still work before consent (openapi.yaml 84–86), the data is their own (no phone number), and every link out leads to a gated route that sends them to `/welcome?next=…` as before. Named for the PM |

## Deviations from the design
Each is a plan decision; the source is in brackets.
- **Title:** the text's own H1 ("DROP Terms of Use" / "DROP Privacy Notice") instead of the board's "Terms of use" / "Privacy" (D2). [the lead's spec fix 2; spec scope 2: today's text is kept]
- **No Terms subtitle** (D3). The board's "…in plain words." describes the plain-language text, which isn't shipped. Privacy's subtitle is drawn. [spec scope 2; owner ask A1]
- **No "Last updated" line** while the drafts give no date (D4). It is drawn from the text's own date when there is one. [spec scope 3]
- **Section numbers "1."**, as the text writes them; the board draws "1" (D5). [F61 AC 2: the words are the owner's, unchanged]
- **Telegram card** opens `/config`'s `support.chatUrl` in a new tab and is hidden when it is null; the boards link it to Help (D6). [spec Goal; the lead's spec fix 1]
- **Bar and Back:** the kit's white BackBar with "‹"; Back falls back to `/welcome/` (the legal pages are opened from sign-in and consent), not Me (D7). [the app-wide bar; F61]
- **Switch and menu:** a `nav` of links with `aria-current` (route navigation, not in-page tabs), rows 48 px instead of 44 (D8, D11). [CLAUDE.md rule 10: touch targets ≥ 48 px]
- **Phone section number colour:** `--c-muted-strong` instead of the board's #8C8BA8, which is 3.3:1 on white (D9). [axe contrast in checkScreen]
- **Switch track:** the token `--c-line-soft` (#eef0f5), not the board's #E9EBF2. [tokens]

## Gaps
- **Main's own size wasn't measured.** `/` is 298.13 kB (F107b's report: 297.61). Of F111's code, only `routes.ts`' strings and the two `desktop-pages.ts` entries reach `/`'s first load. Routes F111 doesn't touch grew by the same ~0.5 kB, so most of the growth is main's (the F109 and F107b merges).
- **The phone screenshots are now full page**, so `legal-*.png` are taller than 800 px. checkScreen's rules ran on the same page as before.
- **Not re-reviewed** (house rule: no re-review for MINOR fixes): Q1–Q3, D2 and S2 above. Each fix is proven by a test, failing first and then passing (Tests proven).

## What changed
- **Phone** (`/legal/terms`, `/legal/privacy`):
  - the bar "Terms & privacy" / "ደንቦችና ግላዊነት" and the Terms | Privacy switch, which replaces the history entry and keeps `?lang`;
  - the text's title, Privacy's subtitle, the draft's banner, then the numbered sections in one card;
  - the Telegram card.
- **Desktop** (1024 px and wider, guest and signed in): the shell's top bar and footer, and the side menu (Terms · Privacy · Help & support, sticky); the H1, the card and the Telegram card. It is a lazy chunk, and the phone page is its fallback.
- **The legal text is unchanged.** `markdown.tsx` now splits it into sections (`splitLegal`), finds a date (`lastUpdatedOf`) and draws plain HTML (`LegalBlocks`).
- **New copy:** `auth.legalPage` in en and am (the Amharic copied from the board).
- **Shell:** two "everyone" entries in `desktop-pages.ts`.

## Contract requests
None.

## Follow-ups
- **A1 (owner, copy):** Terms' subtitle. The board's "The rules for playing on DROP, in plain words." belongs to the plain-language text. Ship it with that text, or approve it now for today's draft. Turning it on is one line in `legal-body.tsx`.
- **The plain-language text and the Amharic drafts** (owner and legal). When they come, `### ` sub-headings already render and are tested.
- **A `--e-pill` elevation token** for the three raw pill shadows: legal's switch and Winner's two (D3). Small UI task.
- **The session gate's `/legal` exemption review**, with the consent-owing user's desktop chrome noted above (F12 pass).

## Asks for the PM
- **Merging with F110:** `apps/miniapp/src/shell/desktop-pages.ts` (+ its test) and `e2e/desktop-off-phone.spec.ts` both append entries. Keep both sides.
- **Files outside owns:**
  - `shell/desktop-pages.test.ts`
  - `routes.ts` (the legal rows: `headingKey`, frames, task)
  - `e2e/desktop-off-phone.spec.ts`
  - `docs/v2/routes.md` (the legal rows)
- **README's F111 row** → `done` (S1).
- **Owner ask A1** (above).
