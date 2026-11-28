# F27c report: You're in (C4) and the real-backend join flow

## Review brief
- **C4 You're in** (`apps/miniapp/src/features/join/joined-screen.tsx`, `app/drop/joined/page.tsx`).
  - It decides only on reads that landed after it opened (plan D2): `dropMe` and `wallet` use `refetchOnMount:
    "always"` and count only through `answeredHere()` (`isFetchedAfterMount && !isError`).
  - "You're in!" and the entry paid (`entryPaidSantim`) wait for `GET /drops/{id}/me`; the balance waits for
    `GET /wallet`. There is no arithmetic on amounts.
  - The sub is `join.joined.doneSub` with `smsReminders` on, else "The drop starts {when}." (D1).
  - Redirects (D3): not joined or signed out → Detail; LIVE/PAUSED → `/drop/live/?id=`; ended → Detail.
  - Starts-in runs on core-ts `remainingMs` with `useLiveDrop(id, { lifecycleOnly: true })`'s offset, on the shared
    ticker. The socket's start, end or move re-reads the drop (Detail's pattern).
- **Wiring:** pay success in `features/drop/drop-detail.tsx` → `dropHref("/drop/joined", drop)`. `routes.ts` row
  (`headingKey: detail.title`, D4). `page-messages.ts` `joined: { join, detail }`.
- **Copy:** `join.joined.*` in en and am. The money lines are pasted by script from money-copy.md (`paidL`/`balNow`
  existing, `doneSub` approved); the rest come from the handoff's `join` namespace.
- **Tests:**
  - unit: `joined-screen.test.tsx` (AC 2);
  - e2e: `e2e/detail.spec.ts` + `e2e/detail.ts` `joined-sms-{off,on}` (AC 1);
  - `e2e/live-demo.spec.ts` (**lane A's file**): the journey goes through C4;
  - the smoke `e2e/live-backend.smoke.ts`: the app's join, then the API replays the app's key.
- **Where the risk is:** a stale balance or a stale "not joined" from the pre-join cache, and the tracked-props
  re-render (fixed during the build: see Tests proven).
- **Deliberately not done:** the moved line on C4 (D9), the share sheet (F31), "Today" mid-sentence (`format.ts`,
  outside owns), and the live smoke run (drop-backend's API is down).
