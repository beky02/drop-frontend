---
id: F81
title: "V3 Home, part 5: sync the contract to 0.13.44, then the vote — \"You pick the next prize\" on both Homes"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F83] # and drop-backend B34a (0.13.43, merged) + B34b (0.13.44)
frames: ["V3 Guest home (hero slides)", "V3 Home (Next up outbid)"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: true # the sync, GET /polls/current, POST /polls/{pollId}/votes, Me.openPollChoice
touches_security: false
owns:
  - docs/tasks/F81/**
  - contracts/** # only via `pnpm contract:sync` (its own commit "contracts: sync 0.13.44")
  - packages/api/** # regenerated types, the two new operations' query/mutation, mocks and fixtures
  - apps/miniapp/src/mocks/**
  - apps/miniapp/src/features/home/vote/** # new
  - "apps/miniapp/src/features/home/guest-home.tsx and signed-in-home.tsx: one mount line each"
  - packages/i18n/src/messages/home/** # the vote keys
  - e2e/home-vote*.spec.ts
---
# F81 — V3 Home, part 5: the vote

**Read first:**
- `docs/v3/plan.md`;
- `docs/tasks/F77/v3-map.md` (the B34 sections);
- the handoff's `FRONTEND.md` §2.9 and §4.8;
- `strings/*.json` (`voteT`, `voteSub`, `voted`, `voteNow`, and the guest "Sign in to vote");
- drop-backend's CHANGELOG 0.13.43 and 0.13.44 (the sync work they list).

## Scope
1. **Sync first, as its own commit.** The owner, in drop-backend's session, 5 Dec 2026: "Yes, sync 0.13.43", then
   "Yes, both".
   - Run `pnpm contract:sync`, 0.13.42 → 0.13.44.
   - Mocks:
     - area `currentPoll`: `{503: [INTERNAL]}`, handlers for `{poll: null}` and a poll, scenarios `:INTERNAL` and
       `:NETWORK`;
     - area `pollVote`: 9 coded scenarios plus NETWORK and LOST;
     - `contract.test.ts` counts: 41 → 43 operations, 230 → 240 coded, LOST 16 → 17;
     - its "answers outside the contract" test gets a `pollId` and a `bodyFor {optionId}` row;
     - Me fixtures gain `openPollChoice`.
   - Commit it as "contracts: sync 0.13.44", with `pnpm check` green.
2. **The read:** `GET /polls/current`, token-less, read with Home's lists, not at any other time. Its lifetime is the
   shared 30 s (F75b's classes). `{poll: null}` hides the section.
3. **Guest** (FRONTEND §2.9):
   - the options as rows with their percent bars;
   - **Sign in to vote** opens the sign-in sheet (`reason=general`, `next` back to Home);
   - the foot line "{totalVotes} votes so far · voting ends {day}".
4. **Signed in** (FRONTEND §4.8):
   - Tap an option to vote: `POST /polls/{pollId}/votes` `{optionId}` with one Idempotency-Key per tap, reused on retry.
     The option row locks with a spinner until the answer (the server is always right; no optimistic choice).
   - On 201, write `poll` over the cached current poll and `choice` into `Me.openPollChoice`. No re-read.
   - After voting:
     - your option has a 2 px indigo border;
     - the bars show percents;
     - the foot reads "You voted for {label} · results update live".
   - Show a choice only when `Me.openPollChoice.pollId` is the shown poll's id.
5. **Errors:**
   - **401:** open sign-in.
   - **403 CONSENT_REQUIRED:** the rules screen, as on `/me/preferences`.
   - **409 ALREADY_VOTED:** show `Me.openPollChoice`. Read `/me` once only if our copy is null or for another poll.
   - **410 POLL_CLOSED:** hide the section at once, even while the shared copy still shows it (up to 30 s).
   - **422, 429, 503 and network:** the app's usual inline error, and the key is kept for a retry.
6. **Placement:**
   - guest Home: after "They tapped last", before the final card;
   - signed-in Home: after kits, before winners (FRONTEND §4 order).

Out:
- admin polls;
- a socket for results;
- analytics.

## Acceptance criteria
1. The sync commit stands alone, with `pnpm check` green on it.
2. Unit tests, red first:
   - null hides the section;
   - a guest sees "Sign in to vote";
   - a vote locks the row, then writes `poll` and `choice` without a re-read;
   - one key per tap, reused on retry;
   - each error case above, including 410 hiding the section and 409 showing the choice;
   - a choice for another poll isn't shown.
3. Screens at 360×800 in en and am: guest, signed in before the vote, after the vote, with no poll. `checkScreen()` is
   green.
4. Home's request count is at most one higher than on main (the poll read, guest and signed in).
5. `pnpm verify` green; the smoke (a vote against drop-backend's local stack at 0.13.44, with a poll opened through the
   admin API).

## Notes
- Size M (~2–3 h). Reviewers: spec-verifier, quality-reviewer, design-match, contract-keeper.
- On staging the poll routes answer only after the owner's redeploy with migrations 0025–0027.
