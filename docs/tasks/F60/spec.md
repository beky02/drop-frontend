---
id: F60
title: "Sign in first: every screen needs an account except sign-in, Practice, How it works and Fairness; a shared drop link lands on that drop after sign-in"
status: superseded # the owner reversed it, 3 Dec 2026: "lets remove the sign in first options, i think is bad decision. the user mostly want to explore first before sign in". Branch task/F60-sign-in-first kept, unmerged
lane: A # after F59 (the PM, 3 Dec 2026); lane B has F57
depends_on: [F59] # the lane's order only
frames: ["V2Auth", "V2Home"]
touches_money: false
touches_live: false
touches_ui: true # what a signed-out person sees: Welcome instead of Home; signed-out states that become unreachable
touches_api: false
touches_security: true # the session gate and `next` (in-app paths only, never an open redirect)
owns:
  - apps/miniapp/src/lib/session-gate.tsx # PROTECTED lists → an allow-list of open routes
  - apps/miniapp/src/lib/session-gate.test.tsx
  - apps/miniapp/src/features/auth/** # Welcome's links (Practice stays), next after sign-in or sign-up
  - apps/miniapp/src/features/{home,drops,drop,winners,result,bid-log,practice,how,fairness}/** # signed-out branches that go, and links out of the open screens
  - e2e/**/*.spec.ts # signed-out journeys (F36's visitor journey changes)
  - e2e/live-backend.smoke.ts # only if a step opens a screen signed out
  - docs/tasks/F60/**
---
# F60 — Sign in first

> **Superseded (the owner, 3 Dec 2026):** "lets remove the sign in first options, i think is bad decision. the user mostly
> want to explore first before sign in". Signed-out browsing stays as F36 made it. The branch is kept unmerged; its
> report lists anything worth keeping.

**Read first:** `lib/session-gate.tsx` (`isProtected`: today only `/me/**`, `/claim/**`, the waiting room, joining,
You're in and the live room; anonymous users elsewhere browse); `features/auth/use-with-next.ts` (F33's safe `?next=`);
`lib/back.tsx` (`isInAppPath`); F36's report (the owner, 29 Nov 2026: a signed-out visitor could open a drop link and
browse, with "Log in or sign up" on Detail's bar); `features/auth/welcome-screen.tsx` (A1: Log in, Sign up, "Try a free
practice first").

## Goal
The owner, 3 Dec 2026: "the user should login first to go home other screens". This replaces the 29 Nov signed-out
browsing (F36). Someone without a session sees Welcome first. Home and every screen behind it need an account.

## The owner's answers (3 Dec 2026)
- **Open without signing in:** the sign-in pages (`/welcome`, `/login`, `/login/code`, `/signup`), **Practice**
  (`/practice`, `/practice/quiz`, `/practice/live`, `/practice/done`), **How it works** (`/how-it-works`, `/story`) and
  **Fairness** (`/fairness`). The owner picked "Nothing else" together with those three; read as "those three and
  nothing else" (the PM's reading; confirm at the plan if the lead doubts it). The Terms and Privacy pages stay open
  when they exist (see Notes).
- **A shared drop link** (Telegram, SMS, `/d/<code>` → `/drop?code=`): Welcome → sign in or sign up → **that drop**,
  never Home.

## Scope
1. **The gate becomes an allow-list.** Every route not in the open list above, `/` included, sends an anonymous user to
   `/welcome?next=<the path and query>` (today's mechanism, now for every protected route). The protected screen never
   shows or fetches anything first: no Home flash, no `/winners` or drop lists signed out.
2. **Cold start with no session lands on Welcome**, not Home. Log out → Welcome (today).
3. **`next` after sign-in and after sign-up** returns to the page that sent the user there, including
   `/drop?code=…&sheet=join` from a shared link or a card. Only in-app paths are honoured (`isInAppPath`); anything else
   goes Home. A user arriving with no `next` goes Home after signing in.
4. **Links out of the open screens** go through the same rule: Fairness's "See recent drops" (`/winners`), Practice's
   end ("Join a real drop" or similar), How it works' links. An anonymous user goes to Welcome with `next`, then lands
   where they meant to go.
5. **Signed-out states that can no longer appear** go (Detail's "Log in or sign up" bar, Home's and Winners' signed-out
   reads) where removing them simplifies the code, with their tests. Keep any that a session ending mid-visit can
   still reach (a refresh failure while on a screen: today's sign-in error and offline states stay).
6. **Inside telebirr (phase 2, `flags.telebirrLogin`)** nothing changes: the bridge signs in by itself and the gate
   waits for it, as today.

Out:
- New copy. Welcome already explains the app. If a "Sign in to see this drop" line seems needed for shared links,
  draft it through the PM (`money-copy.md` isn't involved).
- The Terms and Privacy pages themselves (see Notes).
- `apps/admin`.

## Acceptance criteria
1. Unit tests on the gate: every route in `ROUTES` is open or protected as the list says (a table test over all
   routes); a new route is protected unless added to the open list.
2. e2e (mock build, en and am): a cold start signed out → Welcome; `/`, `/drops`, `/winners`, `/drop?code=`, `/me` →
   Welcome with `next`. Practice, How it works, the story and Fairness open signed out. A shared link
   `/drop?code=X&sheet=join` → Welcome → sign in → Detail of X with the join sheet. A signed-out cold start fetches only
   `/config` (no `/winners`, no drop lists).
3. Security: `next` with another host, `//evil`, a scheme or an encoded newline goes Home (`isInAppPath`'s tests
   extended if needed).
4. Each test seen failing first; `pnpm verify` green; the real-backend smoke still passes; no BLOCKER or MAJOR open.
   Reviewers: security, quality, spec, design-match.

## Notes
- Size S–M (~2 h).
- **Terms and Privacy links are dead on staging today** (the PM, 3 Dec 2026). `/config`'s `consent.termsUrl` and
  `privacyUrl` point to `https://drop-frontend-gamma.vercel.app/legal/terms?lang=…` and `/legal/privacy?lang=…`. The
  mini-app has no `/legal` route, so they open the 404 page. The owner's open ask "the Terms/Privacy URLs" decides
  whether the mini-app hosts them (a small task: two pages, open signed out) or drop-backend points them elsewhere.
  BACKLOG §2.
- Fewer calls: a signed-out cold start reads `/config` only (today it reads `/winners` ×3 and both drop lists:
  `docs/tasks/F57/api-audit.md`).
