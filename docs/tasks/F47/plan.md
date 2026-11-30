# F47 — plan (auto-approved, lane A, chain mode)

## Understanding
drop-backend 0.13.29 (B22e) serves what Home's "Get started" and Me's tiles drew from the mocks: `Me.stats` and `Me.onboarding` (required), and `Preferences.homeChecklistHidden` (required; changing it needs consent).
- F26a built the reading against the mocks; most of it stands:
  - `get-started.tsx` reads `onboarding`;
  - `profile-card.tsx` draws the tiles only when `stats` is there;
  - "Don't show" sends one keyed `PATCH /me/preferences`;
  - the app QueryClient sends a `CONSENT_REQUIRED` user to A1.
- F47 does four things:
  1. syncs;
  2. makes a 200 replay without the field count as not hidden;
  3. drops the error line on a consent refusal;
  4. keeps the mocks counting as the server does.

  It also ships the owner-approved SMS switch lines.

## Doc conflicts and decisions
- **The sync:** drop-backend main is bc688f2 (B16b after ee72fc5), and its contracts are the same as ee72fc5's (0.13.29, no change since). Committed alone (0ec4a518).
- **Spec fixes (the lead, at the plan):**
  - owns gain the generated marks, `scripts/sync-contracts.test.mjs`, `packages/api/src/{implemented,client}.test.ts` and `apps/miniapp/src/test/app.ts` (a comment);
  - `touches_security: true`.
- **Scope 2's "local fallback" doesn't exist.** F26a hides the card only on the server's answer. Nothing to keep or remove, and no device-only flag is added for a deploy window: a 422 shows the error line and Try again, as today. The server is right (CLAUDE.md rule 2).
- **Scope 3's resend:** the hook uses `resendAfterWait` (a 429 or a busy 503 goes again once with the same key after its wait), as Me's switches do (F41, F42). Resending a lost answer is left to the user's Try again with the same key. Kept; the spec's `resendKeyedWrite` wording means this.
- **A replay without the field (the contract):** today any 200 hides the card. Now the card goes only when the answer says `homeChecklistHidden: true`. A 200 without it (or false) leaves the card, drops the key (the next tap is a new action) and lets `/me`'s refetch decide.
- **A 403 `CONSENT_REQUIRED`:** A1 by the app QueryClient, as join and bid; the key is dropped (a definite refusal). **No code change** (found while testing): SessionGate unmounts the route while it sends the user to A1, so on the way back the card mounts fresh, with no error line and no Try again. A test walks that return trip (red with the gate keeping the route mounted).
- **The tiles and the card during a deploy:** a `/me` without `stats` or `onboarding` (an older API) shows no tiles and no card, as today. The runtime guards stay though the types say required.
- **The SMS lines:**
  - The English is copied by script from `docs/v2/money-copy.md` §9 (`auth.smsLabel`, `auth.smsSub`).
  - The Amharic is drafted here, put into those rows' am column and marked for the native review; no `TODO(am)` ships.
  - Me has no SMS switch (its switches are new-drop alerts and the masked phone).
  - The Joined sheet's "Also remind me by SMS" (`join.sms`) isn't covered by the approval: left as is.
- **The smoke step (scope 6) waits for F44** (lane B edits `e2e/live-backend.smoke.ts`). When written, it asserts the card gone after the join: the card has no join row (F36), and `dropJoined` hides it.
- **Taken from the backlog:**
  - §3 "→ F47: sync 0.13.29";
  - F36's C5: the mock's join sets `onboarding.dropJoined` (and `stats.dropsJoined`), leaving takes it back. `hideChecklist` takes `dropJoined` from `stats` (review C2); its two callers already set the preference first, so C5's "the preference" half already held (review S1).
- **Left in the backlog:**
  - the 0.13.21 reminders row and the F22c C1 row (drift, for the PM);
  - B22g; B16b.

## Design
- **Sync:** `contracts/`, `schema.d.ts`, `ws-types.ts` (header only), and `implemented.gen.ts`, which loses B22e's four marks and its pending.
- **Marks tests:**
  - `scripts/sync-contracts.test.mjs` pins 0.13.29 (B22e's marks gone);
  - `packages/api/src/implemented.test.ts`'s `$ref` case gets a synthetic mark, as its query case does.
- **Mocks** (`packages/api/src/mocks/areas/{me,join}`):
  - a new registration adds 1 to `stats.dropsJoined` and sets `onboarding.dropJoined`; leaving takes it back (`dropJoined = dropsJoined > 0`);
  - `hideChecklist`: `dropJoined` from `stats.dropsJoined > 0` (review C2); the preference is set by its callers (the patch's field loop, the preset);
  - every `Me` has `stats` and `onboarding`, every `Preferences` `homeChecklistHidden`.
- **`features/home/home-data.ts` `useHideChecklist`:** `hidden` = the 200's `homeChecklistHidden === true` (replacing `isSuccess`). On a 200 without it, the key is dropped (as on every 200) and `/me` refetched.
- **`features/home/get-started.tsx`:** `if (hide.hidden) return null`.
- **i18n:** `auth.smsLabel` and `auth.smsSub`, en (approved, by script) and am (drafted).
- No ETB amount, live code or new endpoint.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Me | /me | the tiles from `stats` (7 drops, 3 wins) | mock db `me.stats` | me-stats-{en,am} |
| V2HomeFirst | / | Get started from `onboarding` (first visit) | mock db `me.onboarding` | existing `home-first-*` (F26a/F36) |
| V2Auth (A4) | /signup | the SMS switch's new lines | the sign-up page | existing A4 screens (`signup-*`), re-run |

## Files
- `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`, `packages/live/src/ws-types.ts`: the sync.
- `scripts/sync-contracts.test.mjs`, `packages/api/src/{implemented,client}.test.ts`: the marks; a Preferences literal.
- `packages/api/src/mocks/areas/me/{fixtures,store}.ts`, `packages/api/src/mocks/areas/join/handlers.ts` (+ its test): the counts, the preference.
- `apps/miniapp/src/features/home/{home-data.ts,get-started.tsx,home-checklist.test.tsx,get-started.test.tsx}`: the replay, the 403's line, the tests.
- `apps/miniapp/src/features/me/**`: a test of the tiles from `stats` (if none pins the values).
- `packages/i18n/src/messages/auth/{en,am}.json`: the SMS lines. `docs/v2/money-copy.md`: the two rows' am.
- `apps/miniapp/src/test/app.ts`: a comment.
- `e2e/me.spec.ts` (outside owns: the tiles' screen `me-stats` in en and am, as AC 2 asks; lane B doesn't touch it).
- `docs/tasks/F47/**`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `contracts/VERSION` 0.13.29; `pnpm contract:sync --check`; `pnpm check` (the marks tests) | the sync |
| 2 (tiles) | a me test: the tiles show `stats`' values; none without `stats`; e2e `me-stats-{en,am}` (checkScreen) | red with the tiles from another source |
| 2 (checklist) | get-started.test: shown from `onboarding` (first visit), gone with `dropJoined` or `checklistHidden`, none without `onboarding` | red with a break |
| 2 ("Don't show") | home-checklist.test: 200 → gone; 403 → A1, the card stays, no error line; a replay 200 without the field → the card stays, the next tap a new key | red before the fix (the replay, the 403's line) |
| 2 (mocks) | join handlers' test: a join counts, leaving takes it back | red without the counters |
| 3 | the smoke step: waiting on F44 (named in the report) | — |
| 4 | `pnpm verify`; the panel: contract-keeper, quality, spec, design-match, security | — |

## Risks
- **Consent:** a 403 drops the key and leaves the card; A1 comes from the app QueryClient. A test builds the app QueryClient.
- **Contract:** the mocks stay inside the schema; the marks tests pin it.
- **Copy:** the English by script; the Amharic marked for review.
- **Live, money, budget:** untouched.

## Out of scope
- The smoke step (after F44).
- `join.sms`'s copy.
- B22g; B16b.
- A device-only checklist flag.
- `apps/admin`.

## Sub-tasks
None.
