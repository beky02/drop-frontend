# Home today: each part and what it reads (5 Dec 2026, main ba240ee0)

The PM's map for planning the owner's new Home design with drop-backend's PM. Step (1) of the agreed order:
1. we list what each part reads;
2. drop-backend says what it already serves;
3. we split what ships on today's contract from what needs a backend task.

Code: `apps/miniapp/src/features/home/home-screen.tsx` and its parts, `apps/miniapp/src/shell/`.

| # | Part (top to bottom) | What it shows | Reads | Notes |
|---|---|---|---|---|
| 1 | Top bar (shell) | handle or avatar, balance chip, bell with the unread count | `GET /me` (handle, unread count), `GET /wallet` (balance) | private; `/me` once a session, the bell on return (F75b R8) |
| 2 | Offline banner | "You're offline" above a list that loaded | the browser's online state | no API |
| 3 | Get started (first visit only) | onboarding card, "Don't show on Home" | `GET /me` (`onboarding.checklistHidden`); dismiss is `PATCH /me/preferences` `{ homeChecklistHidden: true }` (needs current consent, else 403 `CONSENT_REQUIRED`) | private |
| 4 | Your drops | the player's own upcoming and live drops: product, date, "You're in", the clock | `GET /me/drops?tab=…` (rows) + the live socket per row (`useFollowedDrop`: status, clock) | private; at most one read per navigation (F75b) |
| 5 | Stories row | round tiles linking to `/story?id=` (today "how" only) | none: bundled in the app (`features/story/stories`) | new stories need copy, not API |
| 6 | Live now | live drops' cards: product, prize worth, clock, players, bids, Join or "You're in" | `GET /drops?status=live` (public, token-less, server-cached 5 s) + `isRegistered` from `GET /me/drops` + Home's live slots (socket lobby: clock, counts) | a live card follows its drop on the shared socket (≤ 10 drops a connection) |
| 7 | Starting soon | upcoming drops' cards: product, prize worth, start time and countdown, players, Join · ETB fee | `GET /drops?status=upcoming` (public) + `isRegistered` from `GET /me/drops` | the fee is the drop's own entry fee |
| 8 | All drops button | "See all N drops" → `/drops` | the two lists' counts | — |
| 9 | Recent winners | winner cards: prize, worth, "won for ETB …", handle, phone mask or "Verified · number hidden" | `GET /winners` (public, 10 min) | the mask only while the winner opts in (privacy rule 9) |

Card fields in use (`features/drops/drop-card.tsx`): `id`, `product`, `startAt`, `postponedFromStartAt`, `registeredCount`,
`bidCount`, `isRegistered` (from My drops), the entry fee, and the live slot's clock and counts.

Not on Home today: config-driven content (beyond flags), notifications' content, the wallet's history, practice (it's
reached from How it works and the stories).

Checked by drop-backend's PM against contract 0.13.40 (5 Dec 2026):
- `/me/drops?tab=active` gives SCHEDULED, LIVE and PAUSED drops, LIVE and PAUSED first, in pages of 20.
- `status=live` includes PAUSED drops; token-less answers are shared and up to 5 s old.
- `status=upcoming` is SCHEDULED drops, soonest first, with postponed ones kept and carrying `postponedFromStartAt`.
- `Me.unreadNotifications` equals `GET /me/notifications`'s `unreadCount`.
