# Tasks

Each folder here is one unit of work for the `/task` workflow (`.claude/skills/task/SKILL.md`):
**plan → implement → verify → finish**, on its own branch `task/<ID>-<slug>`, ending in one reviewable PR.

- `<ID>/spec.md` — the task: frontmatter (status, dependencies, frames, which reviewers it needs) + scope
  and acceptance criteria. New or split tasks (`F04a`, `F04b`) start from [`_template.md`](_template.md).
- `<ID>/plan.md` — written in Phase 1: decisions, conflicts, screens and states, files, AC → tests.
- `<ID>/report.md` — written in Phase 3–4: review brief, gate results, AC evidence, tests proven,
  screenshots, review findings, deviations, contract requests, follow-ups.
- [`BACKLOG.md`](BACKLOG.md) — every open follow-up across tasks, by the task that should take it (see
  [Backlog](#backlog)).

Status: `todo` → `in_progress` → `planned` → `verifying` → `done`, or `blocked`, or `superseded` (the work moved
to other tasks; the board counts it as done, F20a). `/task` keeps the spec's frontmatter and this table in step. A
parent task (F07) stays `in_progress` until its last split is closed (`done` or `superseded`). Original order: F01 →
F02 → F03 → (F04 ∥ F05) → F06 → F07 → F08 → F09 → F10 → F11 → F12 (KICKOFF §6); F13 and F14 were added on 24 Nov
2026 for the product changes (ADR-F09, ADR-F10). What comes next is under [Next up](#next-up).

## Next up

Kept by the `project-lead` agent (`.claude/agents/project-lead.md`). `/task` rewrites it when a task
starts and when it finishes. `/next` reads it, and `/pm` runs it task by task. To change the order, add a
line under "Owner's notes" and the agent follows it.

Updated 10 Dec 2026, main `f424f33c` = origin (F104, F105 and the smoke's update; pushed on the owner's "Yes, push"). Contract
**0.13.47** in main (B37 + B38); staging stays 0.13.44 until the owner's drop-backend redeploy. No admin
([F11](F11/spec.md)) work until the mini-app is finished.

- **Pushed (10 Dec):** [F104](F104/spec.md) My drops + Me and [F105](F105/spec.md) Wallet + Transactions, the
  owner's row-11 phone and row-5 desktop boards. The PM's full check on `e00e88f4`:
  - **verify:** check, both builds and size passed (largest `/` 298.16 kB of 300); live 109; static 1459, then the 78 that
    failed when the Mac's hotspot dropped mid-run (every one a reconnect or a second page showing "You're offline")
    passed on `--last-failed`; dev 2.
  - **smoke:** 43 passed, 3 data skips (no B36 kit, no open poll, no DELIVERED in dev). F34a's step needed F105's layout
    (no own-number row on Wallet, "Demo money" inside the Balance label, the folded "Bids #…" row a button, the bottom
    bar's list items): the PM's smoke commit.
- **In flight:** [F110](F110/spec.md) the practice drop, phone + desktop (lane A, verifying). Lane B is free. Merged, not
  pushed since the owner's push of `58ad8408`: [F111](F111/spec.md) Terms and Privacy (`4107c92c`, today's legal text in
  the final layout), [F108](F108/spec.md) the
  bell's panel (`c03e557c`), [F109](F109/spec.md) Claim your prize (`79ab36e7`) and [F107b](F107b/spec.md) the desktop
  You're in pop-up + the waiting room's "Connecting…" clock (`34c69e24`; F109 and F107b by the PM on the owner's "Yes,
  merge both", both sides kept in the desktop page list). Earlier: [F106](F106/spec.md) (`81127f4d`; owner ask not
  raised: the bid log's fee per row needs `BidRow.bidNumber`), [F107](F107/spec.md) (`58ad8408`). Review fixes aren't
  re-reviewed.
- **Next (the owner's final design, 10 Dec):** lane A: F106 → [F108](F108/spec.md) bell panel → [F107b](F107b/spec.md)
  You're in pop-up → [F110](F110/spec.md) practice; lane B: F107 → [F109](F109/spec.md) claim → [F111](F111/spec.md)
  Terms and Privacy. Each starts in its own
  session when its lane frees up. The final canvas also has My limits (row 12, Desktop row 5: goes with
  [F06i](F06i/spec.md), safer play) and Joining · paying the entry after a top-up (goes with [F04g](F04g/spec.md),
  phase 2). The pages already built changed only in where their links go.
- **Then:** the next desktop page once its board comes; F82 after B35; [F53](F53/spec.md) after the winner design.
- **Alongside, own session:** none; [F12b](F12b/spec.md) needs your devices and a time.
- **Your asks:** the board's Terms and Privacy text (with legal); a Welcome/Story board or the polish go; F105's two
  top-up copy questions for F04g ("within 2 minutes" against the contract's no time bound; the limit line's wording); F103's copy ("everyone refunded", the Amharic endings, "On its
  way"); F99's copy ("final phase"; the delivery wording and the 24-hour call are answered: the final boards' lines, the owner's "Yes, use it", 10 Dec); the One tap tile (BACKLOG §2); a time for
  F12b; the go for B35; staging's redeploy to 0.13.47.
- **Waiting on others:** B35 (your go) and your Telegram bot → F82; your winner design → F53; Ethio Telecom's telebirr
  bridge names → F12b part B; request 014 → F04g; 015 → F06i.
- **Before real users:** the combined re-review of BACKLOG §1 (F90 through F105's review fixes), the native Amharic
  review, the real support link, the gap hunt's asks; a full smoke with every step run (no data skips).
- **Deferred:** [F04g](F04g/spec.md) phase 2 top-ups (the unrouted V1 Detail goes with it); [F06i](F06i/spec.md) with
  safer play; [F04f](F04f/spec.md) folded; [F11](F11/spec.md) until the mini-app is finished (the owner, 29 Nov 2026).

Owner's notes:
- **Owner's notes, speed-up (26 Nov 2026):** V2 UI and integration first, quality through tests ([plan §2](../v2/plan.md)):
  rolling lane sessions (the PM messages a lane's session its next task), no 2-hour splits for screen tasks (split past
  ~4 h), `checkScreen()` and size-limit replace the `a11y-i18n` and `perf-budget` reviewers, light board closes, F20f
  dropped (its checks go to F24, F26, F27, F30, F36), a real-backend smoke e2e from F25 on.
- **Owner's notes (7 Dec 2026, mid-F90):** "do not worry about the under 290 KB for now": the route gate is no longer a
  design constraint. The PM raised `.size-limit.js` to CLAUDE.md rule 10's 300 KB per route (main d190bce5).
- **PM, 30 Nov 2026 (F42):** merged into local main 0d0a993 (not pushed), `pnpm check` green; its final verify passed
  at 08ce1b2 with main 90267e0 in (live 67, static 915 + 4 flaky: `ENOSPC`, the disk at 99%, each green on retry; dev 2).
  Six reviewers, MINORs only, fixed. Largest route 284.51 kB. Lane A's F12e is in its smoke and budgets.
- **Owner's notes (30 Nov 2026, after F12e):** "lets come back such performance and other related task. i want to complete
  functionalies and integration with our backend." The load-time budget (Slow 3G vs Lighthouse mobile) and F12e's speed
  follow-ups wait. What's left for the backend: drop-backend's ready tasks the mini-app reads (B22f the inbox's
  CLAIM_UPDATE and DEMO_CREDIT, B22e Me's stats and onboarding, B23b bid receipts, B23c the delivery photo and photo
  consent, B25 postpone, B27c the room over wss in dev); our screens for them run on mocks until each lands, then a
  sync and the smoke.
- **Owner's notes (30 Nov 2026, 022, in drop-backend's session):** "B: DELIVERED only (Recommended)": winner cards show a
  "Delivered" pill only, never "Delivery booked". Served by 0.13.30 (B23c); F50 syncs it.
- **Owner's notes (30 Nov 2026, F48b):** "Yes, use minutes": a sign-in wait of a minute or more reads "Try again in 40
  minutes", never a clock (Amharic "በ1:00:00" reads as a time of day). Three lines approved in English (money-copy.md);
  lane A builds F48b after F47b.
- **Owner's notes (1 Dec 2026, B25's gate, in drop-backend's session):** the cap "No cap"; cancel's creator rule "No, any
  2nd admin (Recommended)"; the funding gate "Postponed drops skip it (Recommended)"; the SMS "Approve the draft
  (Recommended)". B25 merged (0.13.32); F54 syncs it.
- **Owner's notes (1 Dec 2026, F12g):** "Yes, start F12g": the third combined re-review of the rows after F12f.
- **PM, 1 Dec 2026 (F55):** merged into local main e197de8 (not pushed), `pnpm check` green; its final verify passed. A 4409 on
  a dropped socket is ignored (pinned), the room's "over" comes off the shared ticker, Help quotes fresh receipts. MINORs
  only. Lane A → F56.
- **PM, 1 Dec 2026 (F56):** merged into local main e9f33a0 (not pushed), `pnpm check` green; its final verify passed (live 100
  with the 33 Vercel checks, static 967). `pnpm build:vercel` writes Vercel's Build Output with each page's own CSP, the
  nginx headers and `/d/:code` → the API's share page; a mock build or a local API base is refused; the owner's README.
  Unproven until the owner's first deploy. Then the owner stopped the sessions.
- **Owner's notes (1 Dec 2026, staging):** "the web deployement will be handled on vercel": the mini-app's static export on
  Vercel; drop-backend's B28 (merged 40fe5cd) puts the API and the live gateway on Render. F56 makes the Vercel deploy
  (per-page CSP, headers, `/d/<code>` → the API's share page). Open for the owner: the Vercel host (or domain) and the
  Terms and Privacy URLs.
- **PM, 1 Dec 2026 (F12g):** merged into local main cdfe836 (not pushed), `pnpm check` green; its final verify passed (static
  967, no flaky) and the full smoke on drop-backend (37 passed, 2 admin-token skips). Every original BLOCKER and MAJOR of
  F12f's row and F43–F52 still holds; two earlier fixes made whole (a multi-certificate dev CA; the smoke's step order);
  four small fixes; none re-reviewed. Lane A free.
- **PM, 1 Dec 2026 (F52):** merged into local main 242fda3 (not pushed), `pnpm check` green; its final verify passed (static
  967, no flaky). **The full real-backend smoke: 39 passed, none skipped** (every F52 step, F34c, F32b by paging, F49's
  four, F50's pill). One quality MAJOR fixed, not re-reviewed. Both lanes free.
- **Owner's notes (30 Nov – 1 Dec 2026, F53):** a winner moment when a live drop ends (the room, Home's card): "when live
  ended … should see the live is ended and know the winner". Two mockups turned down (falling drops: "not premium"; a
  calm reveal: "i don't like it"); **the owner will provide a design**. F53 is blocked until it arrives.
- **Open for the owner (F52's finding):** the live room doesn't show the admin's public pause reason (`paused.reason`);
  show it, or keep "paused" only.
- **PM, 30 Nov 2026 (F51):** merged into local main ff4c644 (not pushed), contract **0.13.31** (in sync), `pnpm check` green;
  its final verify passed (static 967, no flaky); the full smoke on drop-backend 31 passed, 3 admin-token skips, **F34c
  green again**. The bid log's "(you)" and Report a problem's bids from the server's receipts. MINORs only.
- **PM, 30 Nov 2026 (integration audit):** the new integration-auditor agent's report: every player screen is PROVEN on
  drop-backend, or waits on B25 ("Moved to…", the WS postpone with a new start, DROP_POSTPONED) or B23f (the delivery
  photo), or is hidden in phase 1, or client-only; **nothing BROKEN**. 0.13.31's receipts are F51 (in progress). A set
  of screens is served but unproven (inbox rows of the win and the cancel, My drops' Finished, the lobby before a join,
  pause/resume, the `/config` flags, the Drops lists, F32b by code): F52, lane B.
- **PM, 30 Nov 2026 (F49):** merged into local main 60375d3 (not pushed), `pnpm check` green; its final verify passed (static
  967, no flaky); the smoke on drop-backend passed twice (31 passed, 1 skipped). The live cards, the room opened offline,
  4409 and a close during an outage now run on the real server; **F50's Delivered pill passed on drop-backend** (the
  fulfilment flag on). No app finding; one for drop-backend (closed sockets counted toward 4409). F51 adds its smoke now.
- **PM, 30 Nov 2026 (F48b):** merged into local main fa35942 (not pushed), `pnpm check` green; its final verify passed
  (static 967, no flaky). Sign-in waits of a minute or more read in minutes, rounded up and ticking down; the Amharic
  drafted for the native review. MINORs only. Lane A → F51.
- **PM, 30 Nov 2026 (F50):** merged into local main 678bd45 (not pushed), contract **0.13.30**, `pnpm check` green; its final
  verify passed (static 967, no flaky); the smoke on drop-backend 27 passed, the photo switch on and off with the server's
  Claim; the Delivered pill skips while drop-backend's dev fulfilment flag is off. **The smoke's F34c fails on any
  drop-backend at 0.13.31** until F51 (lane A). Lane B → F49.
- **PM, 30 Nov 2026 (F47b):** merged into local main 8695f7c (not pushed), `pnpm check` green; its final verify passed (live
  67, static 963, dev 2, no flaky); the smoke on drop-backend 27 passed, 2 admin-token skips. Me's stats, Get started and
  Don't show proven on the real server; the smoke reads SMS codes by the sink's window (the sink keeps its last 200).
  Two quality MAJORs fixed, not re-reviewed. Lane A → F48b; lane B's F50 and F49 may edit the smoke now.
- **PM, 30 Nov 2026 (F48):** merged into local main 5e42d03 (not pushed), `pnpm check` green; its final verify passed with
  F47 in (live 67, static 962, dev 2; 1 flaky: F43c's `conn-wait-replaced-retrying-en`, passed on retry). The code
  request's 503 shows its wait on A2 and A3 (up to an hour) and is never sent again by itself. Copy notes for the owner
  (a minutes form; the Amharic reading). Lane B → F49.
- **PM, 30 Nov 2026 (F47):** merged into local main c79bf75 (not pushed), contract **0.13.29**, `pnpm check` green,
  `contract:sync --check` clean; its final verify passed with main 786db85 in (live 67, static 961, dev 2, no flaky). Me's
  tiles and Home's Get started from the server; "Don't show" needs consent; the SMS switch reads "SMS notices".
  MINORs only. Its smoke step → F47b (lane A), now that F44 is in.
- **PM, 30 Nov 2026 (F44):** merged into local main 172c7d2 (not pushed), `pnpm check` green; its final verify passed on
  attempt 2 (attempt 1 failed on machine load: load average 50, Spotlight indexing and Docker, e2e 54 min). **The live
  room runs on drop-backend over wss:** the server's snapshot with the phase word, Bid locked until the 201, leading
  from the server, a rival's outbid live, a reconnect with the bid made meanwhile, the close to the result (smoke 24
  passed, 2 skipped). The dev CA is trusted by the smoke only. B27c's hand proof sent to drop-backend. Lane B → F48.
- **PM, 30 Nov 2026 (F43c):** merged into local main 720aa06 (not pushed), `pnpm check` green; its final verify passed
  (live 67, static 959, dev 2, no flaky). The waiting room's 4409 Try again answers offline (one `useRetryWhenOnline` in
  `lib/`), sign-in with no answer while offline shows the offline state, the Drops page's cards cut off and offline.
  MINORs only. Lane A goes on to F47.
- **Owner's notes (30 Nov 2026, F47):** "Yes, use it": the SMS switch reads "SMS notices" / "A reminder before a drop you
  joined starts, and its result or any change to its time. Wins and money always come by SMS." (drop-backend B22e: what
  `smsReminders` covers). In `docs/v2/money-copy.md` §9; Amharic drafted by F47, to the native review.
- **PM, 30 Nov 2026 (F45):** merged into local main 4421514 (not pushed), `pnpm check` green; its final verify passed with
  main f2dc5f4 (0.13.28) in. The smoke proves both inbox rows on drop-backend (21 passed, 2 skipped by seed conditions);
  F29b now follows `wss:` tickets. MINORs only. Lane B goes on to F44.
- **PM, 30 Nov 2026 (F46):** merged into local main 323ad5f (not pushed), contract **0.13.28** (0.13.27 too), `pnpm check`
  green, `contract:sync --check` clean; its final verify passed with main d948dc6 in (live 67, static 951, dev 2). Real
  drops' phase word now comes from `kind` only; a null or missing kind shows the reset clause alone. MINORs only. Lane
  A goes on to F43c.
- **PM, 30 Nov 2026 (F43b):** merged into local main 8337991 (not pushed), `pnpm check` green; its final verify passed (931
  e2e, no flaky) with main fcc73e2 in, before F43; main's full verify with both (8337991) passed: live 67, static 942, dev 2, **7 flaky** (acceptance en/am, 5 Detail states), each green
  on retry: timeouts while lane A's checks and lane B's smoke build ran at the same time (static took 13 min, usually 5; one
  test hung 6 min), not the code. One MAJOR (Home's offline
  banner over loaded cards untested) fixed. Lane B goes on to F45 (no sync), then F44 after F46.
- **PM, 30 Nov 2026 (F43):** merged into local main d028611 (not pushed), `pnpm check` green; its final verify passed at
  ac5e9f9 (live 67, static 937, dev 2, no flaky). 18 room scenarios; the offline and 4409 Try again answer while offline;
  a real bug fixed (one render of "ended" when a reconnect moved the deadline after 0:00 while cut off). The room's
  clock while cut off: dimmed, counting toward the last known deadline (the PM). Lane A goes on to F46.
- **Owner's notes (30 Nov 2026, F43):** "we have to think every scenarios" (connection loss), then "Yes, start it": lane A
  takes F43. The owner, on an outbid alert on every screen: "Bell and room only": no app-wide alert; the bell (focus and
  every 60 s) and the room's "outbid while away" toast stay as they are.
- **Owner's notes (30 Nov 2026, B26b):** "Yes, add B26b": relayed to drop-backend's PM; it runs right after B22f (phase
  names on real drops: `Phase.kind` in `DropDetail`, the snapshot and the lobby; today a real drop shows only the reset
  clause, no "Hot" or red "Last call").
- **PM, 30 Nov 2026 (F12f):** merged into local main 6d3b5ee (not pushed), `pnpm check` green; its final verify passed at
  5d711d3 with F12e in (live 67, static 919, dev 2, no flaky). Every §1 row from F40 through F12e re-reviewed; F40's own
  row (missed by F12c) included; fixes: the room's resync ladder per spell, F40's SEC1 and F12e's SEC3 made whole, the
  nginx syntax tests without Docker. Both lanes wait for drop-backend's next contract.
- **Owner's notes (30 Nov 2026, drop-backend):** "Yes, tell it": the PM relayed to drop-backend's PM, with the owner's
  words, to build B22f, B22e, B23b, B23c, B25 and B27c next (its order). Each contract bump → a lane syncs, wires the
  screen from mocks to the server, extends the smoke.
- **PM, 30 Nov 2026 (F12e):** merged into local main 4f3bb7b (not pushed), `pnpm check` green (the nginx tests 38 with
  F42's `render.mjs`); its final verify passed at f02fe59 with F42 in (live 67, static 919, dev 2, no flaky). Smoke 22 + 1
  skipped: the live join, a cancelled drop's 1,200 santim back, a win and its claim in the app. **The Slow 3G budget is
  missed** (TTI 11–20 s; Lighthouse mobile: Home 3.1 s, Detail 4.5 s): a question for the owner. F12f adds F12e's row.
- **Owner's notes (30 Nov 2026, F42):** "Approve all": My drops' four lines say "1 bid" for one, "bids" for more; in
  Amharic only the refund line changes (ቢዶች → ቢድ: a noun stays singular after a number); am keeps TODO(am-review).
- **PM, 30 Nov 2026 (F41, F39):** both merged into local main (F41 f30f06b, F39 4fbbfe6; not pushed); no file in
  common; `pnpm check` green after `next typegen`. F41's final verify passed at c227c11 with the smoke 19 + 1 skipped
  (F32b: no seeded award); F39's at 418a058 (live 65, static 915). Sizes +0.2 kB per route, largest 284.41 kB, under
  290: accepted. Main's full verify with both (4fbbfe6, under the lock) passed: live 65, static 917, dev 2, no flake. F12b split: F12e (lane A) takes what a laptop can prove;
  lane B takes F42 (release polish).
- **PM, 28 Nov 2026 (lanes):** lane A: F29 (waiting room, result), then F31 (Winners, share); lane B: F30b. Contract 0.13.14 on main
  since F37 (aa17b22); the real-backend smoke passes 8/8 (`make seed-drop` first).
- **Owner's notes (29 Nov 2026, F31b):** Share only on a scheduled drop (Detail, You're in); hidden live, paused, ended and on
  the result (Copy link stays); the shared message gives an absolute day ("Fri 28 Nov, 7:30 PM").
- **Owner's notes (29 Nov 2026, F34):** `transactions.rowBids`, `transactions.refundSub`, `transactions.noResults` approved
  (Amharic to the native review); a waiting top-up shows nothing while `flags.topup` is off. F34 splits: F34a (Wallet,
  Transactions), F34b (How it works, Fairness, Help).
- **Owner's notes (29 Nov 2026, F34a's copy):** every demo credit reads "Demo money"; phase 1's empty history drops
  "Top-ups"; the Wallet shows the low-balance line. F34b builds them.
- **PM, 29 Nov 2026 (F31b):** merged into local main 75a228f (not pushed; `format.ts` conflict with F34a: both
  formats kept), contract **0.13.21** (0.13.20 too), `pnpm check` green after `next typegen` (F34a's deleted `/wallet`).
  Its final verify passed on attempt 2 (live 36, static 801; attempt 1 hit `live-joined-toast-am`). **Main's full verify
  with F31b and F34a together: 822 passed, `live-room › live-joined-toast-{am,en}` failed, 6/6 alone (a real regression:
  a live join stays on Detail instead of opening the room).** Lane A fixes it on `fix/live-joined-toast` before F33. Lane A rolls on to F33 (the spec said lane B; lane B has F34b, F34c).
- **PM, 29 Nov 2026 (contract 0.13.25):** `fix/auth-retry-0.13.25` merged into local main dda8f10 (not pushed), `pnpm check`
  green; A3/A4 already followed 0.13.25's retry rule (six pin tests), the auth mocks now do. Lane A starts F12.
- **PM, 30 Nov 2026 (F30e):** merged into local main 6774cc2 (not pushed), contract **0.13.26**, `pnpm check` green; its final
  verify passed, the real-backend smoke 19/19. Lane B resumes F39; lane A merges main for F41's `features/me` callers.
- **PM, 29 Nov 2026 (F12d):** merged into local main 7e66987 (not pushed), `pnpm check` green; its final verify passed (static
  910, live 31). The re-review's MINORs: real bugs and test gaps fixed, the rest closed with reasons. Lane A goes on to F41
  (links by code, one busy-retry helper); F12b waits for the owner's phone and telebirr.
- **Owner's notes (29 Nov 2026, F30e):** the terms screen stays before Me even though drop-backend now allows the
  opt-outs without consent (no gate change). PM: the mock's sample user is a phone account (`SMS`, no KYC name).
- **PM, 29 Nov 2026 (F12c):** merged into local main 2099150 (not pushed), `pnpm check` green; its final verify passed with
  F40 in (static 910, live 31, no flaky; largest route 284 kB). §1 is re-reviewed through F40 except F40's own row (corrected 30 Nov: F12f takes it). A free
  entry says "Free" everywhere (12 owner-approved lines). Lane A goes on to F12d (the MINORs), then F12b (the owner's
  phone and telebirr).
- **PM, 29 Nov 2026 (F40):** merged into local main 3cb9e54 (not pushed), `pnpm check` green; its final verify passed
  first try. Walked in the browser pane on main: all 11 wrong trips now land on the screen they came from, the 4 right
  ones still do, Detail opened first falls back to Home, and the phone's Back after a join shows Detail with no sheet.
  Lane B goes on to F30e (Me, sync 0.13.26), then F39.
- **Owner's notes (29 Nov 2026, F12a):** a free entry says "Free" (`ነፃ`) wherever its fee shows: Detail, the join sheet,
  its toast and the waiting room too, like the cards; lane A drafts each line from the approved "Join · Free" for the
  owner. F12b (devices, telebirr UAT) no longer waits for F11.
- **PM, 29 Nov 2026 (F12a):** merged into local main 6118a19 (not pushed), `pnpm check` green; its final verify passed
  (static 880, live 31). Every original BLOCKER and MAJOR fix still holds; new L1 (the room's resync, retries at 1, 2,
  4 s) and Q1 (the config gate's reload) fixed, not re-reviewed. 10 §1 rows close on proof; 28 go to F12c.
- **Owner's bug (29 Nov 2026):** "the route when clicking back sends you to different screens". The PM checked it in
  the browser pane: every in-app Back is a fixed path (11 wrong trips, table in F40's spec). F40 fixes it first in
  lane B; F39 waits behind it.
- **Owner's notes (29 Nov 2026, lane B):** "Yes, start it": lane B takes F39, the release gaps F36 couldn't prove (no
  cut-off text, the CSP and security headers, the States board). The `?id=` removal and the shared busy-503 helper
  follow F12's re-review.
- **Owner's notes (29 Nov 2026, later): no admin app work until the mini-app is finished.** F11 (F11a–F11f) is on
  hold; nothing was built (`task/F11-admin` has no commits beyond main). The admin answers below stay for when it resumes.
- **Owner's notes (29 Nov 2026, F11 admin):** the admin token lives in the browser's memory only (the contract's CORS
  design; a dev-only sign-in until ops picks the identity proxy); the admin is English only (strings in packages/i18n's
  `admin` namespace; `admin/am.json` exempt from rule 8); the console may show the server's problem `detail` to admins;
  F11f (support cases, user search, test credit, revoke sessions) is in. Out: products CRUD (27 Nov), flag changes, live
  metrics, a product list (no route). The split F11a–F11f is the PM's, from the lead's scope.
- **PM, 29 Nov 2026 (after V2; withdrawn, see the owner's note above):** the owner's order "F11, F12 after F36": lane B starts F11 (the admin app; its plan
  splits by area, each one PR); lane A, after its 0.13.25 auth-retry fix, starts F12's first part, the combined
  re-review of BACKLOG §1's unreviewed fixes in the mini-app (read-only reviewers, then fixes), split out at F12's plan.
- **PM, 29 Nov 2026 (F36, V2 done):** merged into local main 5034b6d (not pushed), `pnpm check` green; its final verify
  passed with main 2d286e7 (static 878, live 31), the smoke 17/17 with F32b left out. Every V2 task is merged. **Main's
  full verify with F36 and F30d together: green** (live 31, static 880, dev 2, no flaky; largest route 283.07 kB). Left for release: F12 (the combined review of the
  unreviewed fixes, devices, telebirr UAT), the native Amharic review, the pending copy rows, lane A's 0.13.25
  auth-retry fix, F04g (top-ups, phase 2), F11 (admin).
- **PM, 29 Nov 2026 (F30d):** merged into local main cb62143 (not pushed), contract **0.13.24**, `pnpm check` green;
  its final verify passed (static 876, live 31, no flaky) and the real-backend smoke 18/18 with F32b left out (the seed
  winner's daily code cap). After the 18:27 reboot the shell's PATH put an old Node 20.9 (`/usr/local/bin`) before
  Homebrew's Node 26: the root vitest step needs Node ≥ 22.18 (`styleText`), so run with `/opt/homebrew/bin` first.
  Lane A next: the 0.13.25 auth-retry fix.
- **PM, 29 Nov 2026 (F38):** merged into local main 254e302 (not pushed), `pnpm check` green once the main checkout's
  untracked `packages/ui/storybook-static/` (a 25 Nov Storybook build, no longer ignored) was moved aside; a checkout
  with that folder must delete it. Its final verify passed first try. Lane B starts F36 part 2 (V1's removal); lane A
  goes on to F30d.
- **Owner's notes (29 Nov 2026, F36's acceptance pass):** a signed-out visitor on Detail gets a "Log in or sign up"
  button (`auth.phTitle`) → Welcome, then back to the drop; Get started's practice step ticks once a practice round is
  finished on this phone, and the card hides at 2 of 2; the live room shows "You were outbid while away" on return
  from the background (the handoff's en, am to the native review); the 1-minute reminder stays out (the contract has
  the 15-minute one). Lane B builds the first three in F36.
- **PM, 29 Nov 2026 (contract 0.13.24):** drop-backend's B22b part 1 (6f05447) serves `GET /me/drops` and answers
  request 021 (`MyDropRow.product.image`). New task F30d syncs it and moves My drops and Home's strip onto the real
  route; lane A takes it after F38 (lane B's F36 doesn't sync).
- **PM, 29 Nov 2026 (F25b):** merged into local main 5100ac4 (not pushed; `packages/api` now depends on `@drop/core-ts`),
  `pnpm check` green; its final verify passed with F35 in (static 874 with no retries, live 31); smoke 17/18 (F32b's
  known 429). F25a superseded. Lane B starts F36: the acceptance pass first, V1's removal in `packages/ui` after F38.
- **PM, 29 Nov 2026 (F35):** merged into local main bc74f25 (not pushed), `pnpm check` green; its final verify passed
  with main 692e86a in (static 874, live 31; `live-demo` and `live-socket` flake under load 10–13). Every V2 screen is
  now on main. Lane A rolls on to F38 (Storybook out); F36 follows F38 and F25b.
- **Owner's notes (29 Nov 2026, F34c's points):** Help opened from a drop quotes that drop's own maximum in the first
  answer (rule 7); the demo-money answer names the chip exactly: "choose “My balance or a payment”". Lane B does both
  with F25b.
- **PM, 29 Nov 2026 (F34c):** merged into local main b3bb51a (not pushed), contract **0.13.23**, `pnpm check` green;
  its final verify passed with F33 in (static 854, live 31); smoke 17/18 (F32b's known 429). F34 closes. Lane B rolls
  on to F25b with F25a's remainder (most of F25a is on main already); F38 waits for F35 (the owner's order).
- **Owner's notes (29 Nov 2026, F35):** consent sends the server's current version (`config.consent.currentVersion`,
  request 009), so nobody accepts again, and the view keeps only V2's lines; practice's money lines from the handoff
  approved, amounts from `config.defaultDrop`; the quiz's wrong-tap line approved; only the "how" story ships, with
  no sample amount. The claim and prices stories wait for copy.
- **Owner's notes (29 Nov 2026, the consent view):** it drops V1's rules list (two lines now false: "Join before the
  drop starts", "Clock shrinks 5:00 → 0:30") for V2's approved lines: A1's title and two facts, then A4's `auth.ageText`
  tick. No new copy. F35 does it (it touches Welcome for the practice link).
- **PM, 29 Nov 2026 (F33):** merged into local main 7db96c5 (not pushed), `pnpm check` green; its final verify passed
  with main c934c1f in (live 31, static 844); smoke 16/17 (F33's sign-up, login, logout pass with a fresh number;
  F32b's known 429). F04f's SEC1–SEC3 close with it. Lane A rolls on to F35 (the spec said lane B), one task.
- **Owner's notes (29 Nov 2026, F34c):** Help's questions as the board writes them (amounts from `/config`), plus
  "Lost your phone?" and, in phase 1, "How do I get more demo money?"; the report form and its lines as drafted
  (PAYMENT reads "My balance or a payment"); Me's lost-phone note under Log out comes back (lane A, F33).
- **PM, 29 Nov 2026 (F34b):** merged into local main 770139d (not pushed), contract **0.13.22**, `pnpm check` green
  (after `next typegen`: `/settings/*` deleted). Its final verify passed with main d5e1934 in (static 806, live 31);
  smoke 16/17 (F32b's known 429). Lane B rolls on to F34c.
- **Owner's notes (29 Nov 2026, F33 A2–A4):** the handoff's number lines take the server's values; five new
  refusal and one-try lines approved in en; A4's switch reads "SMS reminders". Main's live room is green again after
  the fix (116/116, twice).
- **Owner's notes (29 Nov 2026, F33's size):** 9–11 h is too long for login; F33 is one task again (F33a's branch
  builds A2–A4 too) with one review panel and one final verify. The PM's estimate: ~4–5 h in all (code ~3 h). Splits
  repeat the plan, panel, verify and smoke, so split only when a task can't be one PR.
- **Owner's notes (29 Nov 2026, F33a):** A1's phone button reads "Log in or sign up"; A1 shows two facts (the fee
  fact waits for approval); Log out without the lost-phone note until Help; no copy for "no sign-in at all". F33 splits
  at its plan gate (the lead: ~9–11 h) into F33a (~4 h), F33b (~3.5–4 h), F33c (~2.5 h), all lane A. Lane A's
  call: a refused token refresh in phase 1 signs the user out.
- **Owner's notes (29 Nov 2026, F34b):** How it works' bid line takes its count from the API; Fairness shows the latest
  published day's code with its date ("the daily verification code"). F34b splits at its plan gate (the lead: ~6 h):
  Help and Report a problem go to F34c (lane B, after F34b); their copy has no source yet and comes with F34c's plan.
- **PM, 29 Nov 2026 (F34a):** merged into local main 181eafb (not pushed), `pnpm check` green; its final verify passed
  (static 813, live 35), real-backend smoke 14/15 (F32b's claim test hit drop-backend's 429 on the seed winner's code
  request, not F34a code). Lane B rolls on to F34b; it leaves `detail-screen.tsx`'s limits link until F31b merges.
- **PM, 29 Nov 2026:** F31a's phone-shaped Winners search is answered on the screen and never sent (contract and O23 win over F31
  AC 6). F34 doesn't sync; F31b syncs 0.13.19 next.
- **Owner's notes (28 Nov 2026, F31):** Winners' search hint "Search by prize or code" (no phone, O23); Winners rows show
  "Won with · {bids} bids" and the approved "Won for" with the winner's spend; the share sheet's "{when} · entry {entry}"
  and "Join me in the {product} drop {when}. Entry is {entry}." approved (Amharic from the handoff, to the native
  review). F31 splits: F31a (bid log, Winners), F31b (share sheet, the join-tick test). F31a's new lines approved:
  `bidLog.liveGate`, `winners.noResults`, `winners.empty` (Amharic drafted by the lane, to the native review).
- **Owner's notes (28 Nov 2026, F32):** F32's 17 draft lines approved (`docs/tasks/F32/copy.md` on its branch; Amharic to the
  native review); a cancelled drop's inbox row ships its first half until a contract request adds the refunded amount;
  the call-back screen masks the claim's own `contactPhone` in the app. F32 splits: F32a (inbox, bell), F32b (claim).
- **Owner's notes (28 Nov 2026, F30c):** the nickname sheet's 16 new lines approved (Amharic to the native review);
  "nickname" everywhere, the ✎ reads "Edit nickname"; `auth.nickHelp` left out (O15), F33 rewords it; no Suggest when
  renaming.
- **Owner's notes (28 Nov 2026, F29):** `waitingRoom.moved` only when `postponed` carries a new `startAt` (else re-read and
  go to the result's refund); POSTPONED results show as cancelled with `result.refunded`; the FORFEITED line waits for
  the owner's wording; F29's five no-new-copy proposals accepted. F29 splits: F29a Result, then F29b Waiting room.
- **Owner's notes (28 Nov 2026, F30b):** no counts on My drops' tabs until the contract has totals; no "Reminder on" badge
  (no field); the empty state's "Join live" names the open live drop with its own fee, no button when none is open.
- **Owner's notes (27 Nov 2026, F26b):** the Drops tab's chips cover Phones and TVs only (the board's labels);
  APPLIANCE, AIRTIME and OTHER chips wait for the owner's en and am labels. One page per status (20) is enough for
  phase 1.
- **Owner's notes (27 Nov 2026, F27b):** join refusals ship without a "not charged" line for now (`join.notCharged`
  pending in money-copy); the "Entry fees aren't refunded" tick shows on every join, free entries included (the
  contract), and on every live join until drop-backend's B20 records it; "drop alerts are on" means
  `Preferences.smsReminders` only.
- **Owner's notes (27 Nov 2026):** the app never reads `/config`'s `defaultDrop` (the admin form's starting point;
  a drop's own terms win). WalletChip's amber `low` and the Drops tab's `drops.sub` `{entry}` both use the cheapest entry
  fee among the open drops the app has loaded (F26).
- **Owner's notes (26 Nov 2026):** F23 syncs whatever drop-backend's `main` has when it starts (0.13.2 since B18a merged,
  drop-backend `8012444`), with no new ask. F20c splits into F20c → F20e → F20f. F20c's checks exempt V1's utilities through a
  pinned list that F36 deletes. One final `pnpm verify` at a time across the lanes ([plan §2](../v2/plan.md)). F21d: both languages
  per page (active-locale-only stays for F12), `not-found.tsx` and `packages/ui`'s provider mounts join its `owns`. F21b's
  +2 kB accepted. F23 drafts the ADR superseding ADR-F10's postponed-join and funding-gate points, for the owner's OK.

## All tasks

| ID | Title | Frames | Depends on | Status |
| --- | --- | --- | --- | --- |
| [F01](F01/spec.md) | Monorepo skeleton, apps, tooling, CI, contract sync | — | — | done |
| [F01a](F01a/spec.md) | Split from F01: workspace, apps and gates | — | — | done |
| [F01b](F01b/spec.md) | Split from F01: contract sync and API client | — | F01a | done |
| [F01c](F01c/spec.md) | Split from F01b: MSW mocks | — | F01b | done |
| [F01d](F01d/spec.md) | Split from F01c: API mode and the mock-free live build | — | F01c | done |
| [F02](F02/spec.md) | core-ts, i18n, telebirr bridge, session | A1 | F01 | done |
| [F02a](F02a/spec.md) | Split from F02: core-ts against the golden CSVs | — | F01 | done |
| [F02b](F02b/spec.md) | Split from F02: i18n, telebirr bridge and session | — | F01 | done |
| [F02c](F02c/spec.md) | Split from F02: A1 Welcome and consent | A1 | F02b, F03a | done |
| [F02d](F02d/spec.md) | Follow-up to F02b/F05b: the session's identity signal — live rebuild and query cache | — | F02b, F05b | done |
| [F02e](F02e/spec.md) | Follow-up to F02d: hand-over hardening — mounted state and spectator reads | — | F02d | done |
| [F03](F03/spec.md) | UI kit from the design system | DesignSystem, DesignSystem2 | F01 | done |
| [F03a](F03a/spec.md) | Split from F03: tokens, Storybook harness and shared primitives | DesignSystem | F01 | done |
| [F03b](F03b/spec.md) | Split from F03: live-room kit | DesignSystem, DesignSystem2 | F03a | done |
| [F03c](F03c/spec.md) | Split from F03: navigation, cards, rows and edge states | DesignSystem, DesignSystem2, G1–G7 | F03a | done |
| [F04](F04/spec.md) | Home, Detail, Join, edge states | A2–A4b, G1–G3, G5 | F02, F03a, F03c | done |
| [F04a](F04a/spec.md) | Split from F04: Home and its edge states | A2, G1–G3 | F02, F03a, F03c | done |
| [F04b](F04b/spec.md) | Split from F04: Detail, Join and G5 | A3, A4, A4b, G5 | F04a | done |
| [F04c](F04c/spec.md) | Fix: a write belongs to its tap — identity, and a join that may have charged | — | F04b, F02e | done |
| [F04d](F04d/spec.md) | Split from F04c: one top-up that telebirr may pay — kept order, lock, honest button | A4b, G4 | F04c | done |
| [F04e](F04e/spec.md) | Follow-up to F04d: the join's keys and the session's resend (real top-ups wait for F04g) | — | F04d | done |
| [F04f](F04f/spec.md) | Split from F04e: part A's second half — clocks, aborted reads, fast tests, G3's wrap | G3 | F04e | blocked |
| [F04g](F04g/spec.md) | Split from F04e: part B — a top-up order that may still be paid (waits for contract request 014) | A4b, G4 | F04d, F07b | blocked |
| [F05](F05/spec.md) | packages/live | — | F02 | done |
| [F05a](F05a/spec.md) | Split from F05: live client — ticket, socket, seq, time sync, useLiveDrop | — | F02 | done |
| [F05b](F05b/spec.md) | Split from F05: fake live server and mini-app wiring | — | F05a | done |
| [F05c](F05c/spec.md) | Follow-up to F05a/F02d: the live client's close() aborts its ticket and stays closed | — | F05a, F02d | done |
| [F05d](F05d/spec.md) | Follow-up to F05c: bound the wait for a token — session and live client | — | F02e, F05c | done |
| [F05e](F05e/spec.md) | Follow-up to F05d: refresh rules and sign-in limit (safe core) | — | F02e, F05c, F04c, F04d | done |
| [F05f](F05f/spec.md) | Follow-up to F05e: screen reset after a failed refresh, false offline | — | F05e | done |
| [F05g](F05g/spec.md) | Follow-up to F05: the live rules contract 0.6.0–0.10.0 added (feed order, error, 4409, pausedAt, refetch jitter) | — | F05f, F06b | done |
| [F06](F06/spec.md) | Live room — every state | C1–C11, F7 | F03a, F03b, F05, F05e, F05f | done |
| [F06a](F06a/spec.md) | Split from F06: the live room and every state the server's state produces | C1, C4–C11 | F03a, F03b, F05, F05e, F05f | done |
| [F06b](F06b/spec.md) | Split from F06: the bid — one tap, one key, the server's answer | C1–C3, C8 | F06a | done |
| [F06c](F06c/spec.md) | Split from F06: C9a's top-up (F7 moved to F06i) | C9a | F06b, F07b | done |
| [F06d](F06d/spec.md) | Follow-up to F06b: "Use free bids first?" once per drop | — | F06b | done |
| [F06e](F06e/spec.md) | Follow-up to F06b: an in-page demo panel for the live room in pnpm dev | — | F06b | done |
| [F06f](F06f/spec.md) | Follow-up to F06: live-room polish — the bid answer before a stopped room, hand-over and C1 tests, Amharic layout | C1, C4–C11 | F06b, F05g | done |
| [F06g](F06g/spec.md) | Follow-up to F06e: a simulated drop that runs by itself in pnpm dev (mock mode) | — | F06e, F06f | done |
| [F06h](F06h/spec.md) | Follow-up to F06g: a connected demo drop — one drop from Home to the result in pnpm dev | — | F13, F06g, F07a, F08a, F09 | done |
| [F06i](F06i/spec.md) | Split from F06c: F7, the reality check (waits for contract request 015) | F7 | F06c, F08a | blocked |
| [F07](F07/spec.md) | Waiting room, top-up, telebirr hand-off | B1–B4, G4 | F04, F04d | done |
| [F07a](F07a/spec.md) | Split from F07: the waiting room (B1) | B1 | F04, F05 | done |
| [F07b](F07b/spec.md) | Split from F07: the top-up sheet and the telebirr hand-off | B2–B4, G4 | F04d, F07a | done |
| [F08](F08/spec.md) | Results + Practice drop (F08a done; F08b superseded by F35) | D1–D4, A5a–c | F06a, F06b | done |
| [F08a](F08a/spec.md) | Split from F08: the result screen (D1–D4) | D1–D4 | F06a, F06b | done |
| [F08b](F08b/spec.md) | Split from F08: the practice drop (A5a–c) (superseded by F35, V2 practice) | A5a–c | F06a, F06b, F06f | superseded |
| [F09](F09/spec.md) | Claim flow | E1–E3, G7 | F08a | done |
| [F10](F10/spec.md) | Wallet, Settings, limits, help (F10a, F10b done; F10c, F10d superseded by F34) | F1–F6, G6 | F04 | done |
| [F10a](F10a/spec.md) | Split from F10: Settings, My limits and G6 | F2, F5, G6 | F04 | done |
| [F10b](F10b/spec.md) | Split from F10: How it works, Fairness and Help (F6 moved to F10d) | F3, F4 | F10a | done |
| [F10c](F10c/spec.md) | Split from F10: the wallet (F1) (superseded by F34, V2 wallet) | F1 | F07b, F10a | superseded |
| [F10d](F10d/spec.md) | Split from F10b: Help and Report a problem (superseded by F34, V2 help) | F6 | F10b | superseded |
| [F11](F11/spec.md) | Admin app (**on hold until the mini-app is finished**, the owner; its split F11a–F11f and drafts in `F11/parked/`) | — | F01, F03a | blocked |
| [F12](F12/spec.md) | Hardening (split: F12a, F12c, F12d, F12e, F12f, F12g done; F12b) | all | all | in_progress |
| [F12a](F12a/spec.md) | The combined re-review of BACKLOG §1's BLOCKER fixes (all still hold; two new MAJORs fixed) | — | F36 | done |
| [F12c](F12c/spec.md) | The re-review's later pass (28 §1 rows hold) and "Free" for a free entry everywhere | — | F12a | done |
| [F12d](F12d/spec.md) | The re-review's MINORs (F12a, F12c and the free-entry pass) | — | F12c | done |
| [F12b](F12b/spec.md) | Devices and telebirr UAT (the owner's phone and telebirr; the laptop part is F12e) | all | F12a, F12c, F12e, F12f | todo |
| [F13](F13/spec.md) | Paid bids only: remove free bids from the mini-app | A2, C1, C3, C5 | F06d, F06g | done |
| [F14](F14/spec.md) | Join a drop while it is live (superseded by F27, join while live, and F28, into the room; request 019 accepted into 0.13.0) | A2, A3, A4, A4b, G5 | F13, F04b, F06a, F07a | superseded |
| [F20](F20/spec.md) | Storybook out, one screen-quality check, lanes made safe (F20a–F20e done; F20f dropped) | — | — | done |
| [F20a](F20a/spec.md) | Lanes made safe: ports per checkout, a scope per run, the e2e glob, superseded | — | — | done |
| [F20b](F20b/spec.md) | V1 token aliases: free the three names V2 reuses | — | F20a | done |
| [F20c](F20c/spec.md) | checkScreen() and its self-test | — | F20a | done |
| [F20d](F20d/spec.md) | Fake timers in the kept-order and use-join tests | — | F20b | done |
| [F20e](F20e/spec.md) | One e2e spec per area, every state ending in checkScreen() | — | F20c | done |
| [F20f](F20f/spec.md) | Storybook's real-browser checks on today's screens, and a typecheck for e2e/ (dropped: its checks go to F24, F26, F27, F30, F36) | — | F20e | superseded |
| [F21](F21/spec.md) | V2 base: tokens, i18n per namespace, every V2 route, links (F21a, F21b, F21c, F21d done) | — | F20b | done |
| [F21a](F21a/spec.md) | V2 tokens: the handoff's tokens and theme, V1 kept by aliases, contrast | — | F20b | done |
| [F21b](F21b/spec.md) | V2 base: i18n per namespace folders | — | F21a | done |
| [F21c](F21c/spec.md) | V2 base: every V2 route, drop links in one place, the shell slots | — | F21d | done |
| [F21d](F21d/spec.md) | V2 base: each page loads its own copy (WithMessages) | — | F21b | done |
| [F22](F22/spec.md) | Mocks and queries per area, the x-implemented gate (F22a, F22b, F22c done) | — | F20a | done |
| [F22a](F22a/spec.md) | Mocks per area | — | F20a | done |
| [F22b](F22b/spec.md) | Queries per area, and every read aborts | — | F20a | done |
| [F22c](F22c/spec.md) | The x-implemented gate: the contract's marks as tables | — | F20a | done |
| [F23](F23/spec.md) | Contract 0.13.x (0.13.2): sync and the breaking changes | — | F22, F20e | done |
| [F23a](F23a/spec.md) | Contract 0.13: the lobby in today's rooms, the fake live server and the sim (with the 0.13.4 sync) | — | F23 | done |
| [F23b](F23b/spec.md) | Contract 0.13.5 → 0.13.9: sync and what it changes | — | F25 | done |
| [F24](F24/spec.md) | V2 kit, app shell, zustand (F24a, F24b done) | V2Home, V2HomeFirst, V2Drops, V2Winners, V2Me, V2Detail, … | F21 | done |
| [F24a](F24a/spec.md) | V2 kit (@drop/ui/kit), its tokens, copy and dates | — | F21 | done |
| [F24b](F24b/spec.md) | V2 app shell, zustand stores, e2e/shell.spec.ts | — | F24a | done |
| [F25](F25/spec.md) | Fake server for the core loop, /config, the real-backend smoke (`pnpm smoke`) | — | F23 | done |
| [F25a](F25a/spec.md) | Safer play hidden by /config (on main via F27a, F31b, F34b, F34c; evidence in F25b's report) | — | F25 | superseded |
| [F25b](F25b/spec.md) | Drops paging, the sim's five phases and Postpone, the owner's two Help points (the bid log's order was on main) | — | F25 | done |
| [F26](F26/spec.md) | Home and the Drops tab (F26a, F26b done) | V2Home, V2HomeFirst, V2Drops | F24, F25 | done |
| [F26a](F26a/spec.md) | Home (V2Home, V2HomeFirst) | — | F24, F25 | done |
| [F26b](F26b/spec.md) | The Drops tab (V2Drops) | — | F26a | done |
| [F27](F27/spec.md) | Detail, bid prices, join, You're in (F27a, F27b, F27c done) | V2Detail, V2DetailLow, V2DetailJoined, A3cLive, … | F24, F25 | done |
| [F27a](F27a/spec.md) | The join's money logic: the tick, the 409 order, Retry-After, monotonic deadlines, V2's bar | — | F24, F25 | done |
| [F27b](F27b/spec.md) | Detail, bid prices, join sheet, You're in (the screens) | — | F27a | done |
| [F27c](F27c/spec.md) | You're in (C4) and the real-backend join flow | — | F27b | done |
| [F28](F28/spec.md) | Live room V2 (F28a, F28b done) | V2LiveJoined, V2Live, V2LiveLeading, V2LiveLoading, … | F27 | done |
| [F28a](F28a/spec.md) | Live room V2: the room and the send | — | F27 | done |
| [F28b](F28b/spec.md) | Live room V2: feedback and the demo panel | — | F28a | done |
| [F29](F29/spec.md) | Waiting room and result (F29a, F29b done) | V2Waiting, V2Result, D1Won, D3Cancelled, D4NoWinner | F24, F25, F27 | done |
| [F29a](F29a/spec.md) | Result (G4) | — | F27 | done |
| [F29b](F29b/spec.md) | Waiting room (C5) | — | F29a | done |
| [F30](F30/spec.md) | Me, My drops, language (F30a, F30b, F30c done) | V2Me, V2MeStates, V2MeLanguage, V2MyDrops, … | F26 | done |
| [F30a](F30a/spec.md) | Me (H0) and the language sheet; /settings goes | — | F26 | done |
| [F30b](F30b/spec.md) | My drops (G2) and the handle change | — | F30a, F23b | done |
| [F30c](F30c/spec.md) | The handle change (split from F30b) | — | F30b | done |
| [F30d](F30d/spec.md) | My drops and Home's Your drops on the real backend (contract 0.13.24, request 021 synced) | V2MyDrops, V2MyDropsFinished, V2MyDropsEmpty | F30b, F25b | done |
| [F30e](F30e/spec.md) | Me on the real backend (contract 0.13.26: own mask, verification, pending claim by status, rename date) | V2Me, V2MeStates, V2MeStatesEN | F30d, F40 | done |
| [F31](F31/spec.md) | Bid log, share sheet, Winners (F31a, F31b done) | A8BidLog, V2Share, V2Winners | F27, F29 | done |
| [F31a](F31a/spec.md) | Bid log (G5) and Winners (G3) | — | F27, F29 | done |
| [F31b](F31b/spec.md) | Share sheet (G6) and the join tick by entryFeeAcknowledged (contract 0.13.21) | — | F31a | done |
| [F32](F32/spec.md) | Notifications inbox and claim (F32a, F32b done) | V2Notifications, V2NotificationsEmpty, E1Confirm, … | F30 | done |
| [F32a](F32a/spec.md) | Notifications inbox and the bell (split from F32) | — | F30 | done |
| [F32b](F32b/spec.md) | The claim on the kit (split from F32) | — | F32a | done |
| [F33](F33/spec.md) | Login: welcome, phone, code, new account, logout (one task again, the owner) | V2Auth, V2AuthPhone, V2AuthPhoneError, V2AuthCode, … | F30, F31 | done |
| [F33a](F33a/spec.md) | The phase-1 session, the gate, A1 welcome, the consent view, logout (built as part of F33) | V2Auth | F31 | done |
| [F33b](F33b/spec.md) | A2 phone and A3 code (folded back into F33, the owner) | V2AuthPhone, V2AuthPhoneError, V2AuthCode, V2AuthCodeError, V2AuthCodeResend | F33a | superseded |
| [F33c](F33c/spec.md) | A4 new account (nickname, 18+) (folded back into F33, the owner) | V2AuthProfile | F33b | superseded |
| [F34](F34/spec.md) | Wallet, transactions, How it works, Fairness, Help (F34a, F34b, F34c done) | V2Wallet, V2Transactions, V2TransactionsEmpty, … | F30 | done |
| [F34a](F34a/spec.md) | Wallet (H1) and Transactions (H2), `/wallet` deleted | — | F30 | done |
| [F34b](F34b/spec.md) | How it works, Fairness and limits, `/settings/*` deleted, F34a's copy answers, contract 0.13.22 (lane B) | — | F34a, F31a | done |
| [F34c](F34c/spec.md) | Help (I5) and Report a problem, contract 0.13.23 (split from F34b; F10d closes with it) | F6Help | F34b | done |
| [F35](F35/spec.md) | Practice and stories (the "how" story; prices and claim wait for copy) | V2Practice, V2PracticeQuiz, V2PracticeDone, A5Intro, … | F28, F33 | done |
| [F36](F36/spec.md) | V2 acceptance pass and V1 removal (V1 Detail stays unrouted until F04g) | V2Auth, V2AuthPhone, V2AuthPhoneError, V2AuthCode, … | F20, F21, F22, F23, F24, F25, F26, F27, F28, F29, F30, F31, F32, F33, F34, F35, F37, F38 | done |
| [F37](F37/spec.md) | Clock without a hard stop (with B26's golden patch) | — | F23 | done |
| [F38](F38/spec.md) | Storybook out, its 119 story states as component tests (am, en) | — | F35 | done |
| [F39](F39/spec.md) | Release gaps: no cut-off text (§8), the web server's security headers, the states against the States board (lane B) | States | F36 | done |
| [F40](F40/spec.md) | Back goes where you came from (the owner's bug; checked in the browser after the merge) | — | F36 | done |
| [F41](F41/spec.md) | Links by code only (old `?id=` links still land) and one busy-retry helper (lane A) | — | F12d, F40 | done |
| [F12e](F12e/spec.md) | F12b's part without a device: the real-backend journeys, the budgets under a low-end profile, release checks in scripts (lane A) | — | F12d, F39, F41 | done |
| [F42](F42/spec.md) | Release polish: a strict style CSP, the last busy resends, the States board's leftovers, clock-free tests (lane B) | States, F3HowItWorks, E1Confirm, G7Unreachable | F39, F41 | done |
| [F12f](F12f/spec.md) | The second combined re-review: BACKLOG §1's rows after F40, the last pass before real users (lane B) | — | F42 | done |
| [F43](F43/spec.md) | Connection loss in the live room, end to end (scenarios 1–8) and the offline and 4409 Retry (lane A; split at its plan) | V2Live, States | F12f | done |
| [F43b](F43b/spec.md) | Connection loss on the other live screens: the waiting room, Detail, Home's cards, You're in (F43's 9–12; lane B) | V2Waiting, V2Detail, V2Home, V2Joined | F12f | done |
| [F44](F44/spec.md) | The live room on drop-backend over wss: the smoke's bids through the room, its states on the real server (after F45 and F46) | V2Live | F12e, F45, F46 | done |
| [F45](F45/spec.md) | The inbox's CLAIM_UPDATE and DEMO_CREDIT rows on the real server (drop-backend B22f; no sync: F46's) (lane B, after F43b) | V2Notifications | F43b | done |
| [F46](F46/spec.md) | Sync 0.13.27 + 0.13.28 (drop-backend B22f, B26b part 1): the phase names on real drops (lane A, after F43) | V2Live, V2Home, V2Detail, V2HowItWorks | F43 | done |
| [F43c](F43c/spec.md) | Connection loss, the last cases: the waiting room's 4409 Try again, sign-in while offline, the Drops page's live cards (lane A) | V2Waiting, V2Auth, V2Home, States | F43, F43b, F46 | done |
| [F47](F47/spec.md) | Sync 0.13.29 (drop-backend B22e): Me's stats, Home's Get started and its Don't show from the server (lane A, after F43c) | V2Home, V2HomeFirst, V2Me, V2Auth | F43c | done |
| [F47b](F47b/spec.md) | The real-backend smoke for 0.13.29: Me's stats, Home's Get started and Don't show on drop-backend (lane A) | V2Home, V2HomeFirst, V2Me | F47, F44 | done |
| [F48](F48/spec.md) | Real SMS (drop-backend B16b): the code request's 503 with a long Retry-After shows the wait on A2 and A3 (lane B, after F44) | V2Auth | F44 | done |
| [F50](F50/spec.md) | Sync 0.13.30 (drop-backend B23c): the delivery-photo consent on the server, the winners' "Delivered" pill (lane B, before F49) | V2Claim, V2Winners, V2Home | F48 | done |
| [F49](F49/spec.md) | Connection loss on drop-backend: 4409, offline before the first snapshot, the live cards, a close during an outage (lane B) | V2Live, V2Home, States | F44, F43c | done |
| [F51](F51/spec.md) | Sync 0.13.31 (drop-backend B23b): the player's own bid receipts from the server (lane A, after F48b and F50) | V2BidLog, V2Help, V2MyDrops | F48b, F50 | done |
| [F52](F52/spec.md) | Real-backend coverage: every screen drop-backend serves but no smoke step proves yet (the integration audit's list) (lane B) | many | F49 | done |
| [F12g](F12g/spec.md) | The third combined re-review: BACKLOG §1's rows after F12f (F12f's own, F43 to F52), before real users (lane A) | — | F52 | done |
| [F54](F54/spec.md) | Sync 0.13.32 (drop-backend B25 part 1): postponed drops on the server — "Moved to …", the waiting room's new countdown, DROP_POSTPONED (lane B) | V2Home, V2Detail, V2Join, V2Waiting, V2MyDrops, V2Notifications | F52 | done |
| [F55](F55/spec.md) | Live room and Help clean-up: a 4409 on a dropped socket ignored, the room's "over" off the shared ticker, Help's fresh receipts (lane A) | V2Live, V2Help | F12g | done |
| [F56](F56/spec.md) | The mini-app's staging deploy on Vercel: a generated vercel.json (per-page CSP, headers, /d/<code> to the API), the release build, the checks (lane A, after F55) | — | F55 | done |
| [F57](F57/spec.md) | API calls only when needed, across the whole mini-app: a lifetime for every read, one refresh per event, a call budget per journey (the owner's call after the staging walk-through; after F54) | — | F54 | todo |
| [F57b](F57b/spec.md) | API calls, the owner's brave pass: 5-min /me and /wallet, the 30 s return rule, write answers instead of re-reads, by-code seeds the drop, a join in ≤ 2 calls (lane B, after F57) | — | F57 | todo |
| [F64](F64/spec.md) | Sync 0.13.35 (B31): the bell without an interval; public reads without the token so the server can share them; 'joined' from /me/drops (lane B, after F57b, before F57c) | — | F57b | todo |
| [F57c](F57c/spec.md) | A join in ≤ 2 calls: You're in and the waiting room show the join's answer and the socket's `you` instead of re-reading (split from F57b at its plan; lane B after F57b; its spec lands with F57b's merge) | — | F57b | todo |
| [F57d](F57d/spec.md) | The live client keeps a quiet socket through a short hide: no ticket on a return under 30 s (F57b review S1; lane A after F62, same file) | — | F62 | superseded (in F66) |
| [F58](F58/spec.md) | Phone Back closes Detail's sheets (join, bid prices, share) instead of leaving Detail; the waiting room's Back after a join lands on Detail (the owner, 3 Dec; lane A) | V2Detail, V2Join | — | todo |
| [F59](F59/spec.md) | Sync 0.13.33 + 0.13.34 (B29, B25a): no funding gate; a postponed drop is always a move; old POSTPONED drops still render (lane A, after F58) | V2Home, V2Detail, V2Waiting, V2MyDrops, V2Result | F58 | todo |
| [F60](F60/spec.md) | Sign in first: every screen needs an account except sign-in, Practice, How it works and Fairness; a shared link lands on its drop after sign-in (the owner's call, 3 Dec; **reversed the same day**: explore first) | V2Auth, V2Home | F59 | superseded |
| [F61](F61/spec.md) | Terms and Privacy pages (/legal/terms, /legal/privacy), showing the English drafts marked "draft" for the friends test (the owner, 3 Dec; lane B after F68) | — | F68 | todo |
| [F62](F62/spec.md) | Live diagnostics on staging (opt-in, in memory): why each socket was replaced, slow pongs, tickets — for drop-backend's B30a (lane A; merged 8e50b591, 4 Dec 2026: `?livelog=1`, read with `window.__dropSocketLog.text()`; `/drop/live` 286.66 kB; final verify green, 1 flaky outside F62; smoke 43 passed; review fixes not re-reviewed → F12i) | — | F66b | done |
| [F63](F63/spec.md) | Stay signed in between launches (phase 1): the refresh token kept on the phone, one silent refresh per launch, safe across tabs (the owner, 3 Dec; lane A next) | V2Auth | — | todo |
| [F65](F65/spec.md) | Keep F60's independent pieces: the gate fails closed on encoded and dot segments, a route table test, more `next` cases, the smoke's ticket helper (lane A, after F63) | — | F63 | superseded (in F66) |
| [F66](F66/spec.md) | All the fixes in one task (the owner, 3 Dec): the QA fixes, the gate's hardening (was F65), no ticket on a quick return (was F57d), the flaky tests (was F67) (lane A, after F63) | V2Auth, V2Join, V2Waiting, E1Confirm, E3Status, V2MyDrops | F63 | split (F66a, F66b) |
| [F66a](F66a/spec.md) | Fixes part 1: the QA fixes (log out without `next`, the double-tapped join, the claim's own number, the ETB 0 chip, the waiting room offline) and F60's kept gate pieces (split from F66 at its plan, 6–7 h; lane A; its spec lands with its merge) | V2Auth, V2Join, V2Waiting, E1Confirm, E3Status, V2MyDrops | F63 | in_progress |
| [F66b](F66b/spec.md) | Fixes part 2: the live client's timers (no ticket on a quick return), the flaky tests, a drop's start and status not cached as static (lane A, after F66a) | — | F66a | done |
| [F67](F67/spec.md) | Tests that don't flake under load: fake timers for the sign-in waits, the acceptance sim without a 150 s real wait (lane A, after F65) | — | F65 | superseded (in F66) |
| [F68](F68/spec.md) | Sync 0.13.36 + 0.13.37 (B26c, B16g): a lost refresh answer retried once inside drop-backend's 30 s window (lane B, now) | — | F63 | todo |
| [F69](F69/spec.md) | Test caches don't fill the disk: prune the turbo cache and clear test artifacts after each verify; `pnpm clean:test-caches` (the owner, 3 Dec; lane B, now) | — | — | todo |
| [F70](F70/spec.md) | Small follow-ups in one task: sign up's legal links, fallback legal URLs, log out ends other tabs, Try again waits for Retry-After, signIn under the lock, small refactors (lane B; merged 0d272f85, 4 Dec 2026) | V2Auth | — | done |
| [F70b](F70b/spec.md) | Sign up's legal line is links only: Terms · Privacy under the 18+ checkbox (the owner: "Links only"; lane B; merged 5a443bb3, 4 Dec 2026) | V2Auth | F70 | done |
| [F71](F71/spec.md) | Sync 0.13.38 (B31a, request 025): a drop's shared copies end about a second after a change; a lifecycle event's own fields win over a re-read (lane A; merged 16bc617c, 4 Dec 2026: the stop's live-demo.spec red not reproduced, green alone on main and on F71 at 3 and 6 workers, likely load; final verify green, 1,038 passed; smoke 43 passed; panel PASS, MINOR fixes not re-reviewed → F12i) | — | F66b | done |
| [F72](F72/spec.md) | F12h's minors and the small leftovers in one task: the replaced login's other tabs, a logout while waiting for the lock, the retry's 503 waits, the tap latch's clock, the legal links' targets, test hygiene (lane B; merged a4f432a8, 4 Dec 2026, without a review panel: the owner's stop) | V2Auth | F12h | done |
| [F73](F73/spec.md) | A small trim of `/drop/live`'s first load: the room's page drops the top-up sheet's copy (it comes with the lazy sheet) and all of Detail's but not-found (lane B; merged 8f6b4ac4, 4 Dec 2026: 289.52 → 285.96 kB with F71; final verify green with F71 in after a load-only red; spec PASS, quality's MAJOR and 3 MINORs fixed, not re-reviewed → F12i) | — | F72 | done |
| [F12i](F12i/spec.md) | The fifth combined re-review: F72 (its first review), F71, F73, F62 (lane B; merged 9b385b38, 4 Dec 2026: no BLOCKER or MAJOR; one regression from F72 fixed, the English legal line back on one line; 18 MINORs to BACKLOG §4; final verify green) | — | F72, F71, F73, F62 | done |
| [F75](F75/spec.md) | API calls at 10,000 players, part 1 (the live drop): no REST read per live event, none at the start, ≤ 1 jittered read at the close, an ended drop read once (the owner, 4 Dec: "what if we have 10k user"; tonight's client would send ~50,000 reads in the second a drop goes live; lane A; merged ba240ee0, 5 Dec 2026: final verify green on the second attempt (the first lost connection-room.spec under load, 38/38 alone), smoke 43 passed; `/drop` 289.55 kB, `/drop/live` 289.77 kB; review fixes, the list-row patch and the lazy move not re-reviewed) | — | F62 | done |
| [F75b](F75b/spec.md) | API calls at 10,000 players, part 2 (around the drop): Home, the lists and navigation read each thing once; private reads only on an action, a return or a missing number; no ticket for an ended drop (lane B; merged 818127ab, 5 Dec 2026: final verify green, smoke 40 + 3 skipped; `/drop` 289.94 kB; review fixes not re-reviewed) | — | F62 | done |
| [F76](F76/spec.md) | The socket's lifetime for 10,000 players: hold a hidden socket 5 min while a followed drop is live or about to start, keep it 60 s after the last screen leaves, check fast on return, full backoff when the server is the cause (from the 4 Dec architecture review; lane A after F75) | — | F75, F75b | done (merged c5bf79d7, 6 Dec 2026) |
| [F74](F74/spec.md) | F12i's minors outside the live client: the session's restore and C2 bound, the release check's loopback spellings, the money tests, the wallet comment, test hygiene (lane B; merged a70074a5, 5 Dec 2026: final verify green on the retry, smoke 40 + 3 skipped; review fixes f29b491b not re-reviewed) | — | F12i | done |
| [F77](F77/spec.md) | V3 Home, part 1: foundations, the Home's drop cards (short, row, live, small) with counters and states, the guest Home's body, Starting soon, the new winner cards (the owner's V3 handoff, 5 Dec 2026; lane A; `docs/v3/plan.md`) | V3 Guest home, Home (Next up outbid), Home · first visit | — | done (merged 518bc1f4, 5 Dec 2026) |
| [F78](F78/spec.md) | V3 Home, part 2: the hero slides on the guest Home, picked on the client from today's reads (lane A after F77) | V3 Guest home (hero slides) | F77 | done (merged b4e40c77, 5 Dec 2026) |
| [F79](F79/spec.md) | V3 sign-in: one bottom sheet over any page (phone and code, new player), replacing /welcome, /login, /login/code and /signup (lane B; then F80) | V3 Sign in ×5 | — | done (merged 2f032193, 5 Dec 2026) |
| [F80](F80/spec.md) | V3 Home, part 3: the signed-in top — greeting, Next up (no starter), Get started in 2 steps, Your drops (lane B) | V3 Home (Next up outbid), Home · first visit | F77, F79 | done (merged 24a6dab0, 5 Dec 2026) |
| [F83](F83/spec.md) | V3 Home, part 4: contract sync to 0.13.42 (the owner: yes, 5 Dec 2026), then the kits row and big cards, launch mode, the hero's kit slide and receipt split, cards' own max, a guest's offset from shared answers (lane A after F78) | V3 Guest home, Home | F78; drop-backend B33 + B28b | done (merged cae3ff4e, 5 Dec 2026) |
| [F84](F84/spec.md) | The bottom nav on the guest Home too (the owner, 5 Dec 2026; lane B after F80, before F76) | V3 Guest home | F80 | done (merged bbca7fa1, 5 Dec 2026, by the PM on the owner's word) |
| [F81](F81/spec.md) | V3 Home, part 5: sync to 0.13.44 (the owner: "Yes, both"), then the vote on both Homes (lane A after F83; drop-backend B34b merged a8e3f1e) | V3 Guest home, Home | F83; drop-backend B34a + B34b | done (merged 73356942, 6 Dec 2026) |
| [F85](F85/spec.md) | V3 Home, part 6: the guest hero as four poster slides — Last tap wins, Goes home tonight (a LIVE chip, no guest clock), Won for ETB {spent}, Win a business kit (one phrase per kit category) — the owner's new design, 6 Dec 2026 (lane B) | Final · Guest home (poster hero slides) | F83 | done (merged e7c2be19, 6 Dec 2026) |
| [F86](F86/spec.md) | V3 Home, part 7: the hero's dots as the design draws them, 6 px apart and only an indicator — the owner's "Dots only show", 6 Dec 2026 (lane B) | Final · Guest home (poster hero slides) | F85 | done (merged b3045a61, 6 Dec 2026) |
| [F87](F87/spec.md) | V3 Home, part 8: the guest's sign-up card as the Final design — the drop mark, the number-only line (the owner's "Number-only line", 6 Dec 2026), Sign up free → (lane B) | Final · Guest home (poster hero slides) | F86 | done (merged 14945d5e, 6 Dec 2026) |
| [F88](F88/spec.md) | V3 nav: the bottom nav as the Final design's D · Flat bar — full width, the mint line on the active tab, the live dot on Drops from what the app holds (the owner's pick, 6 Dec 2026) (lane A) | Final · D · Flat bar · guest / signed in | F84 | done (merged 437d876c, 7 Dec 2026) |
| [F89](F89/spec.md) | V3 Home, part 9: the sign-up card's third tile, One tap · telebirr or Telegram, as the Final design (the owner, 7 Dec 2026; the line stays number-only) (lane B) | Final · Guest home (poster hero slides) | F87 | done (merged ceb28384, 7 Dec 2026) |
| [F90](F90/spec.md) | V3 drop page and business-kit page, the MIX design: upcoming, signed in, on 0.13.44's data; blocks the contract lacks stay hidden until F90b (the owner, 7 Dec 2026) (lane A) | Mix · drop, upcoming (signed in); Mix · business kit, upcoming (signed in) | — | done |
| [F90b](F90b/spec.md) | V3 drop and kit pages, part 2: sync 0.13.45 (drop-backend B36) and fill in the rich prize content F90 hides (request 027) | Mix · drop, upcoming (signed in); Mix · business kit, upcoming (signed in) | F90 | done |
| [F91](F91/spec.md) | The two red e2e tests: the smoke's Home step on a hidden match, and live-joined-toast's flake (from F90b; unblocks the full smoke before a push) (lane A) | — | F90b | done |
| [F92](F92/spec.md) | The All drops page, Version B (the owner, 7 Dec): big cards for live and today, photo tiles for later, on 0.13.45 (no bell on unjoined drops, no guest clock, trust line only when true) (lane A) | Final · Version B | — | done |
| [F93](F93/spec.md) | Home on desktop, guest, 1024 px and wider (the owner, 8 Dec: "from now on we going to work on the desktop version"); phone layout centred at 480 px from 600 px (lane A) | Final · Home on desktop (guest, 1440 px) | F92 | done |
| [F94](F94/spec.md) | All drops on desktop (the owner, 8 Dec): sidebar + main column at 1024 px and wider, and the signed-in desktop top bar (lane A) | Desktop · All drops (guest, signed in) | F93 | done |
| [F95](F95/spec.md) | The drop and business-kit page on desktop (the owner, 8 Dec): content left, sticky decision panel, the join pop-up (lane A) | Desktop · Drop detail (guest, upcoming, kit, live) + Join | F94 | done |
| [F96](F96/spec.md) | Pin `e2e/back.spec.ts`'s clock at noon Addis: three F58 tests fail after ~19:30 Addis (F95's final verify; F42's `wallet.spec` fix) (lane A, light) | — | — | done (on main by the PM, 8 Dec 2026) |
| [F97](F97/spec.md) | The signed-in Home on desktop (the owner, 8 Dec: "Signed-in Home"): greeting, Next up, Starting soon, kits + vote, winners at 1024 px and wider (lane A) | Desktop · Home · Next up: outbid | F95 | done |
| [F98](F98/spec.md) | Desktop loading states (the owner, 8 Dec: "the loadings … are for mobile only"): every desktop page loads in its desktop shape at 1024 px and wider (lane A) | — (skeletons mirror the desktop boards) | F97 | done |
| [F99](F99/spec.md) | How it works, Fairness and Help on desktop (the owner, 8 Dec, lane B): sticky side menu + 820 px article, no new API (lane B) | Desktop · How it works / Fairness / Help | — | todo |
| [F100](F100/spec.md) | Winners on desktop (the owner, 8 Dec, lane B): header, 3-across cards, more by cursor, the Check any win band; stats (owner: "From 10 winners") and chips hidden until B37 (request 028) → F100b (lane B) | Desktop · Winners | F99 | done |
| [F101](F101/spec.md) | How it works and Fairness, the new mix (the owner, 9 Dec), phone and desktop (lane B) | Final/Desktop · How it works, Fairness (new mix) | F100 | done |
| [F100b](F100b/spec.md) | Contract 0.13.47 (the owner: "Yes, sync 0.13.47", 10 Dec): Winners' stats + chips (028) and the bid log's clock column (029, F103b folded in) (lane B) | Desktop · Winners, Winner detail | F103 | done |
| [F102](F102/spec.md) | Desktop code off the phone's first load (room under the 300 kB gate; the PM's call) (lane A) | — | F100 | done |
| [F103](F103/spec.md) | The Winner detail page (the owner, 9 Dec), phone and desktop; the clock column after request 029 (B38) → F103b (lane A) | Final/Desktop · Winner detail | F102 | done |
| [F104](F104/spec.md) | My drops and Me / Your account (the owner, 10 Dec), phone row 11 + desktop row 5 (lane A) | Final · My drops, Me; Desktop · My drops, Your account | F100b | done |
| [F105](F105/spec.md) | Wallet and Transactions (the owner, 10 Dec), phone row 11 + desktop row 5, one page on desktop (lane B) | Final · Wallet, Transactions; Desktop · Wallet | F100b | done |
| [F106](F106/spec.md) | The live room on desktop (the owner, 10 Dec): outbid, leading, final phase (lane A) | Desktop · Live room ×3 | F105 | done |
| [F107](F107/spec.md) | The waiting room and the result on desktop, plus the kit's You're in pop-up (lane B) | Desktop · Waiting room, Result ×2, Join done (kit) | F105 | done |
| [F108](F108/spec.md) | The notifications panel under the desktop bell (the first lane free after F106/F107) | Desktop · Notifications panel | F106 | done |
| [F109](F109/spec.md) | Claim your prize, phone + desktop (the owner's final design, 10 Dec): row 12 / Desktop row 6 (lane B after F107) | Final/Desktop · Claim ×3 | F107 | done |
| [F110](F110/spec.md) | The practice drop, phone + desktop: row 13 / Desktop row 7; the starter drop stays parked (lane A after F108) | Final/Desktop · Practice ×4 | F108 | in_progress |
| [F111](F111/spec.md) | Terms and Privacy, phone + desktop: one layout, today's text until legal approves the board's (lane B after F109) | Final/Desktop · Terms, Privacy | F109 | done |
| [F107b](F107b/spec.md) | The desktop You're in pop-up (split from F107; the owner saw the phone page after a join on staging) + the waiting room's clock before the first pong (lane A after F108) | Desktop · Join done, Join done (kit) | F108 | done |
| [F12h](F12h/spec.md) | The fourth combined re-review: BACKLOG §1 after F12g (F55, F56, F54, F58, F57, F59, F57b, F63, F64, F57c, F66a, F68, F61, F70, F66b), before real users (lane B, after F66b; once F63, F64 and F66 have merged) | — | F64, F63, F66b, F68, F61, F70 | done |
| [F53](F53/spec.md) | The winner moment when a live drop ends: the room, Home's and Drops' cards, Detail (**waits for the owner's design**) | — | F51 | blocked |
| [F48b](F48b/spec.md) | Sign-in waits in minutes (the owner's call): "Try again in 40 minutes", never a clock (lane A, after F47b) | V2Auth | F47b, F48 | done |

## Backlog

[`BACKLOG.md`](BACKLOG.md) holds every open follow-up, so none stays buried in an old report.
- **At a plan gate:** read the backlog rows for this task. Take each one into the plan, or leave it with a reason.
  The `project-lead` agent's scope brief lists them (`/task` phase 1).
- **At finish:** copy the report's new follow-ups into the backlog under the task that should take them. The report
  keeps its own list. The `project-lead` agent does this in its close-out (`/task` phase 4).
- **Fold, don't spawn:** a small follow-up goes into the next task that touches the same files. Write a new follow-up
  task (`F0Xx`) only for a MAJOR, a money or live bug, or work that can't wait for that task.
- **Done:** tick the row with the task that did it. Remove ticked rows when that task merges; git keeps the history.
- **Unreviewed fixes:** add a row to the backlog's §1 whenever a task merges fixes that weren't re-reviewed.
