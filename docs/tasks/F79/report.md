# F79 report: the V3 sign-in sheet

## Review brief
- **What:** the sign-in sheet `?sheet=signin&step=start|code|nickname&reason=join|general&next=` over any page
  (`features/auth/sign-in-sheet.tsx`, its own dialog `components/sign-in-dialog.tsx`), lazy from a tiny host mounted by
  one line in `shell/app-shell.tsx` (`sign-in-host.tsx`). Steps in `features/auth/steps/`: phone, code and nickname keep
  A2–A4's calls, keys, waits and retries (their tests ported); telebirr start behind `flags.telebirrLogin`.
- **URL and history:** `sign-in-url.ts` (`sheetNext` = `safeNext` + never the sheet again; `readSignIn`, `openSignIn`,
  `oldPageTarget`); `lib/back.tsx` lets a sheet own params (`signin`: step, reason, next) that leave with it;
  `sheet-entry.ts` moves the step in place and switches to the join sheet on the same page. The sheet is never stacked:
  openers push it, redirects land on it as one entry.
- **Old routes:** `/welcome` (consent view kept), `/login`, `/login/code`, `/signup` client-redirect to the sheet on `/`
  with the same `next` (`sign-in-redirect.tsx`); the gate sends a guest on a protected route straight there
  (`lib/session-gate.tsx`, `lib/sign-in-pages.ts`). The Detail's guest Sign in opens the sheet over the drop with `next`
  = its join sheet (`features/drop/detail-bar.tsx`, `drop-detail.tsx`).
- **Size:** the gate checks `next` against `route-paths.ts` (paths only) so the route table left every first load.
- **Risk:** open redirect via `next`; the full number (only in the field while typed: masked on the code and nickname
  steps; the trust line names its public mask); history (Back never dead, never leaving the app); the 290 kB gate.
- **Decisions:** the plan's D1–D14 (auto-approved). Not done: Telegram, the voice code, analytics, Home's own buttons
  (F77), Home's first visit (F80).

## Automated gate
| Check | Result | Command |
|---|---|---|
| check | PASS (turbo 30/30: miniapp 2,236 unit tests; root 431; i18n; generated; Prettier; static export) | `pnpm check` |
| build | PASS (live) | `pnpm build` |
| size | PASS, all under 290 kB | `pnpm size` |
| e2e (area) | PASS: auth 26; auth-stay, legal, acceptance, back, welcome, session, connection-room (sign-in parts) 118; route loops for the old pages 32 | `playwright test --project=static …` |

Size-limit (gzipped first load), before → after: `/` 288.83 → 289.23 kB (+0.40, the host); `/drop` 289.60 → 288.97;
`/drop/live` 289.82 → 289.19 (the route table left their first load). Largest others: `/me` 286.43, `/drop/wait`
283.86.

## Tests proven
- `code-step.test.tsx` "a wrong code without triesLeft…": broke it with `triesLeft ?? 0`, it failed; restored.
- `sign-in-url.test.ts` "refuses the sign-in sheet itself": dropped the sheet check in `sheetNext`, it failed; restored.
- `phone-step.test.tsx` "the full number only in the field while typed…": put the full number in the trust line, it
  failed; restored.
