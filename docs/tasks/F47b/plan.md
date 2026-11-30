# F47b — plan (auto-approved, lane A, chain mode)

## Understanding
F47 wired Me's stats and Home's Get started to drop-backend 0.13.29 (B22e). Its real-backend smoke step waited for F44, which is now merged. F47b adds three smoke steps that prove them on the real server, and clears two of F47's mock follow-ups:
- Q3: the mock's `onboarding.dropJoined` derived from `stats`;
- C3: the sample's `monthWins` from its won drop's close.

## Doc conflicts and decisions
- **Spec fixes (the lead, at the plan):**
  - The owns narrow from `packages/api/src/mocks/**` to `mocks/areas/{me,join}/**`: lane B's F48 owns `mocks/areas/auth/**`.
  - Q3's seeds join the owns: three Home test files and `e2e/home.spec.ts`. Seed lines only, plus one retitle: "a first visit shows Get started above the stories". A first visit can't have Your drops.
  - Size M (~1.5 h) rather than S: two full smokes (~5.5 min each), one break build and three single-step proofs.
- **The card has no join row** (F36): after the join the smoke asserts the card gone (the spec's "or the card gone").
- **"Don't show" needs a card that is up,** and the new account's goes at its join. Step C uses a second fresh account, signed up by API as F31b's rival is, so the order of A and B stays the spec's.
- **The 403 `CONSENT_REQUIRED` path** can't be produced on the real server without a rules-version bump. It stays proven in the mocks (F47's tests, SEC1). Listed under Gaps.
- **Practice:** Get started hides after a practice round on that phone. Each smoke step has a fresh context, so the card shows.
- **The smoke's environment** (memories `smoke-from-a-worktree`, `drop-backend-dev-quirks`):
  - drop-backend with `DEV_TLS=1` (F44's dev-CA global setup reused);
  - `make seed-drop` right before each full run;
  - `DROP_PORT_BASE=4173`, so CORS lets 127.0.0.1:4181 in (`lsof -iTCP:4181` checked free);
  - fresh numbers;
  - never restarting drop-backend ourselves.
- **Red proofs:** the smoke is serial (a failure skips the rest). One live build with three breaks, then each new step run alone (`--grep` with its prerequisites):
  1. Get started shown only when `dropJoined` (inverted);
  2. the drops tile reading `wins`;
  3. `hidden` never true.
- **The SMS sink holds its last 200 messages (found running the proofs).** The smoke marked "since" by a count, so once the sink was full no new code was ever found ("no code reached the SMS sink"). The shared helpers (`sinkCount` → `sinkMessages`, `codeFor`) now find the old window again in the new list and read what follows. This is smoke code outside "the steps only"; nothing else in the smoke runs without it.
- **Step C's guard:** the card goes on the server's 200 (`hidden`) and also on `/me`'s refetch (`checklistHidden`). A build with `hidden` never true still passes C, so C's red proof is the app sending `homeChecklistHidden: false`, which the server's answer catches.
- **Left in the backlog:** C4's wording request; the Amharic SMS lines' native review; F44's Q9 and Q5 (smoke code outside these steps).

## Design
- **Smoke** (`e2e/live-backend.smoke.ts`, the steps only):
  - **(A)** after F30c, before F27c's join: `GET /me` has `stats` 0/0/0, `onboarding` false/false and `preferences.homeChecklistHidden` false. Home shows Get started; Me's tiles read 0 and 0.
  - **(B)** straight after F30d (F12e's live join later makes it 2), skipped if F27c's join didn't run: `GET /me` has `dropsJoined` 1, `wins` 0, `onboarding.dropJoined` true. Me's drops tile reads 1; Home has no Get started once its lists have loaded.
  - **(C)** a second fresh account (verify by phone, then `POST /auth/signup` with `run.consentVersion`) opened in the app. Its card is up. "Don't show" sends `PATCH /me/preferences` with a v4 key; the 200 says `homeChecklistHidden: true` and the card goes. `GET /me`'s `onboarding.checklistHidden` and `preferences.homeChecklistHidden` agree.
- **Mock:**
  - `GET /me` serves `onboarding.dropJoined` = `stats.dropsJoined > 0` at the answer, and keeps a /me without onboarding or stats as it is;
  - the join counter updates `stats` only (clamped at 0 for test seeds);
  - the sample's `wins` and `monthWins` come from its won results, `monthWins` by the Addis month (UTC+3) of the sample's clock.

## Screens and states
None new (no UI change). The smoke drives the existing Home, Me and Get started on the live build.

## Files
- `e2e/live-backend.smoke.ts`: steps A, B and C; the SMS sink helpers (a full sink).
- `packages/api/src/mocks/areas/me/{handlers,fixtures}.ts` (+ `handlers.test.ts`): the derivation and `monthWins`.
- `packages/api/src/mocks/areas/join/handlers.ts`: the counter, `stats` only.
- `apps/miniapp/src/features/home/{get-started,home-checklist,home-screen}.test.tsx`, `e2e/home.spec.ts`: first-visit seeds with `dropsJoined` 0.
- `docs/tasks/F47b/**`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | smoke "F47b: a fresh account…", "F47b: after its join…", "F47b: Don't show on Home…" | each red on the break build, alone |
| (Q3, C3) | me/handlers.test "Me.stats and Me.onboarding as the server serves them" | red before the derivation and the fixture |
| 2 | `pnpm verify`; the panel: spec, quality, contract-keeper, security | — |

## Risks
- **Two lanes, one drop-backend:** a smoke or `make seed-drop` from lane B at the same time breaks both. The PM is told before the runs.
- **Disk:** 14–17 GB free; a break build and verify fit. No cache clearing without the owner.
- **Security:** no full phone number in the smoke's logs (the fresh numbers stay in the request bodies).

## Out of scope
- The 403 on the real server.
- Copy, syncs and speed work.
- `apps/admin`.
- The smoke's other steps.

## Sub-tasks
None.
