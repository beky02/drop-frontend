> **DRAFT for legal review, 3 Dec 2026. Not legal advice. Version to match `/config` consent.currentVersion (today 2026-11-19).**
>
> Every statement about how DROP works cites its source in an HTML comment. Anything the project's documents don't
> settle is a placeholder in square brackets: `[OWNER: …]` for the owner, `[LAWYER: …]` for counsel.

# DROP Terms of Use

Version: 2026-11-19 · Last updated: [OWNER: date]

## 1. About these terms

1.1 These terms are an agreement between you and [OWNER: company legal name], registered in Ethiopia under
[OWNER: registration number], at [OWNER: registered address] ("DROP", "we", "us").

1.2 DROP is an app for scheduled product drops. Each drop is a live countdown for one real product. You pay a small
entry fee to join, each bid costs a small fee and puts the clock back, and when the clock reaches 0:00 with no new
bid, the last bidder wins the product.
<!-- src: docs/handoff/01-product.md §1; docs/v2/money-copy.md §12 (drops.sub) -->

1.3 Today DROP runs as a web app: you sign in with your phone number and a code sent by SMS, and you play with demo
money ("phase 1"). DROP will later also run inside telebirr.
<!-- src: CLAUDE.md rule 12; docs/handoff/01-product.md §6; docs/v2/backend-discussion.md §1 -->

1.4 When you create an account you tick a box to confirm you are 18 or older and accept these terms and our
Privacy Notice. We record which version you accepted.
<!-- src: packages/i18n/src/messages/auth/en.json (ageText); contracts/openapi.yaml POST /auth/signup (isAdult, consentVersion), POST /me/consent; docs/tdd.md §4 (consent_version, consent_at) -->

1.5 These terms are written in English and Amharic. [LAWYER: which language version prevails if they differ.]

## 2. Who may use DROP

2.1 You must be 18 or older. You confirm this with a tick when you sign up.
<!-- src: docs/v2/backend-discussion.md §2 (O9); contracts/openapi.yaml POST /auth/signup (isAdult: const true); docs/handoff/02-rules.md §10 (Age) -->

[LAWYER: whether a self-declared tick is enough in phase 1. The PRD planned a check against telebirr KYC date of
birth, which only comes with telebirr sign-in.]
<!-- src: docs/prd.md §7.2 -->

2.2 You need an Ethiopian mobile number (starting +251 9 or +251 7) that you use yourself.
<!-- src: docs/handoff/02-rules.md §12 (Phone format); contracts/openapi.yaml POST /auth/otp/request -->

2.3 One person, one account. Each phone number can hold only one account.
<!-- src: docs/prd.md §7.1 item 6; ../drop-backend/docs/tdd.md §8.3 (multiple accounts) -->

2.4 People who work for DROP may not join or bid in DROP's drops. This includes [OWNER: confirm the list: the PRD
names DROP, its staff, contractors, suppliers and their households; the app says "DROP and its staff"].
<!-- src: docs/prd.md §7.1 item 1; packages/i18n/src/messages/fairness/en.json (pledgeBody); ../drop-backend/docs/tdd.md §8.3 (staff or insider bidding) -->

2.5 [LAWYER: any other eligibility limits, for example residence in Ethiopia.]

## 3. Your account

3.1 **Signing in.** Enter your phone number and the 6-digit code we send by SMS. A code lasts 5 minutes and works
once. After 3 wrong codes, the number is locked for 10 minutes. Signing in and signing up are the same steps.
<!-- src: docs/handoff/02-rules.md §12; contracts/openapi.yaml GET /config (otp), POST /auth/otp/request, POST /auth/otp/verify; docs/v2/backend-discussion.md §2 (O10) -->

3.2 **Keep it to yourself.** Don't share your sign-in codes. DROP will never ask for your telebirr PIN.
<!-- src: docs/handoff/02-rules.md §12 (PIN); docs/handoff/01-product.md §4 -->

3.3 **Your nickname.** Other players see your nickname. It must:
- be 3 to 16 characters: English or Amharic letters (one script per name), digits and `_`, starting with a letter,
  with at most 5 digits;
- be unique (ignoring capital letters);
- not pretend to be someone else, offend, or contain a phone number.

We may refuse a nickname on our blocked list.
<!-- src: contracts/openapi.yaml Config.handle, POST /auth/signup; ../drop-backend/docs/tdd.md §8.3 (handle row); docs/v2/backend-discussion.md §2 (O13) -->

3.4 You can change your nickname once every 30 days, but not while a drop you joined is live or paused, or in the
minute before it starts. Bids you already placed keep the nickname they were placed with.
<!-- src: contracts/openapi.yaml PATCH /me/handle; packages/i18n/src/messages/me/en.json (nickRule, nickLocked) -->

3.5 We don't ask for your real name when you sign up. We ask for it only when you claim a prize.
<!-- src: contracts/openapi.yaml POST /auth/signup ("No name is asked here"); docs/handoff/02-rules.md §12, §13 -->

3.6 **Staying signed in.** You stay signed in on your device. A sign-in ends 30 days after you last used it, and 90
days after you signed in at the latest. You can log out in Me.
<!-- src: docs/handoff/02-rules.md §12 (Session); contracts/openapi.yaml (Sessions); docs/v2/backend-discussion.md §2 (tier 3: 30-day sliding session, 90-day cap); docs/handoff/03-flows.md §1c -->

3.7 **Lost your phone?** Report a problem in Help and choose "My account": our team will log you out of every
device. Also ask your mobile operator to block your SIM, because whoever holds your number can receive your
sign-in codes.
<!-- src: packages/i18n/src/messages/help/en.json (q.5, a.5); docs/handoff/02-rules.md §12 (Session); ../drop-backend/docs/decisions/ADR-018-phone-login.md "As built" B16d ("a lost number also needs its SIM blocked") -->

3.8 [LAWYER: your duty to keep your details accurate and your responsibility for use of your account.]

## 4. Phase 1: demo money

4.1 In phase 1 your DROP balance is **demo money**. Demo money is for trying DROP. It isn't real money.
<!-- src: docs/v2/money-copy.md §10 (money.demo, money.demoNote); contracts/openapi.yaml Config.money.demo; CLAUDE.md rule 12 -->

4.2 A new account gets demo money when it is created. DROP sets the amount (ETB 1,000 by default, which is also the
most new money a balance can receive). If your demo balance runs out, you can ask the DROP team for more.
<!-- src: contracts/openapi.yaml POST /auth/signup ("Demo money"), Wallet.balanceCapSantim; packages/i18n/src/messages/help/en.json (q.6, a.6); docs/v2/money-copy.md §10 (money.demoLow) -->

4.3 Demo money has no cash value. You can't withdraw it, cash it out, send it to telebirr or move it to another
person. DROP never sends money to telebirr.
<!-- src: CLAUDE.md rule 12 (O1); docs/v2/backend-discussion.md §2 (O1); contracts/openapi.yaml info ("DROP never sends money to telebirr"); docs/prd.md §6 (no transfers) -->

4.4 Amounts in the app are shown in ETB. In phase 1 they are demo amounts. [LAWYER: whether ETB labels on demo
money need more wording.]

4.5 **Prizes in phase 1.** [OWNER: say whether phase-1 drops award and deliver real products. Shipping real prizes
is behind a switch that needs the prize tax treatment confirmed first.]
<!-- src: docs/prd.md §10.1 (PRIZE_FULFILLMENT_ENABLED), §10.2 (prize taxation) -->

4.6 **Real money comes later.** telebirr sign-in and top-ups with real money come in a later phase. Before then we
will update these terms and ask you to accept the new version. [OWNER: placeholder clause, to be written with the
lawyer before real money.]
<!-- src: CLAUDE.md rule 12; docs/v2/backend-discussion.md §1; contracts/openapi.yaml (Consent gate) -->

4.7 **Safer-play tools.** In phase 1 DROP doesn't offer spending limits, breaks, self-exclusion or reality checks.
[OWNER/LAWYER: whether they must be on before real money.]
<!-- src: docs/v2/backend-discussion.md §2 (O20); docs/design/design-spec.md §2 item 10; contracts/openapi.yaml Config.flags.saferPlay -->

## 5. How a drop works

5.1 Each drop has a code like `DR-7K2Q9`.
<!-- src: docs/handoff/01-product.md §9 (Drop); contracts/openapi.yaml DropSummary.code -->

5.2 **The terms of each drop.** Before you join, the app shows the drop's entry fee, its bid prices, how many bids
you can make, and the most the drop can cost you. Once a drop is published, its product, entry fee, bid prices and
phases never change.
<!-- src: CLAUDE.md rule 7; docs/v2/money-copy.md §1, §2 (dropDetail.costLine, bidPricesSheet.sheetSub); contracts/openapi.yaml POST /admin/drops/{dropId}/{action} (publish: "never change") -->

5.3 **The entry fee.** You pay an entry fee from your DROP balance to join a drop (usually ETB 10; some drops may be
free). You join once per drop. You can join before the drop starts, or while it is live until the clock hits 0:00.
You can't join while a drop is paused.
<!-- src: docs/handoff/02-rules.md §2; contracts/openapi.yaml POST /drops/{dropId}/registrations; docs/v2/money-copy.md Approvals (29 Nov, F12c free entry); docs/decisions/ADR-F10-join-while-live.md -->

5.4 The first time you join, you tick a box to confirm that **entry fees aren't refunded, even if you don't bid**.
We ask only once per account.
<!-- src: docs/v2/money-copy.md §1 (join.consent, join.consentOnce); contracts/openapi.yaml POST /drops/{dropId}/registrations (acknowledgeNonRefundable) -->

5.5 **Joining a live drop.** A live drop can end before you bid. The entry fee isn't refunded. If your join reaches
our server as the clock hits 0:00, it is refused and you aren't charged.
<!-- src: docs/v2/money-copy.md §1 (join.liveWarn, states.closedBody); contracts/openapi.yaml POST /drops/{dropId}/registrations (JOIN_CLOSED) -->

5.6 **No watching without paying.** Only players who joined can open a drop's live room. Anyone else sees only the
clock, the phase and the counts.
<!-- src: CLAUDE.md rule 11; docs/design/design-spec.md §2 item 7; contracts/openapi.yaml POST /live/ticket -->

5.7 **Bids.** In the live room, each tap places one bid at your next price, paid from your DROP balance. You pay
only when our server accepts the bid. Your price depends on how many bids you have made in that drop, not on what
others do. By default:

| Your bid | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Price (ETB) | 2 | 3 | 5 | 8 | 10 | 15 | 20 | 25 | 30 | 40 |

You can make at most 10 bids in a drop (the number of prices in its list).
<!-- src: docs/handoff/02-rules.md §3, §5 (Charge timing); contracts/openapi.yaml POST /drops/{dropId}/bids, DropDetail.ladderSantim (maxItems 10), Config.defaultDrop -->

5.8 **Paid bids only.** There are no free bids, bonus credit or rewards for sharing.
<!-- src: CLAUDE.md rule 11; docs/handoff/01-product.md §4, §11; docs/decisions/ADR-F09-paid-bids-only.md -->

5.9 You can't bid while you are leading.
<!-- src: docs/handoff/02-rules.md §5 (While leading); docs/prd.md §4.4 -->

5.10 **The most a drop can cost you** is its entry fee plus all its bid prices. By default that is ETB 168 (ETB 10
entry + ETB 158 in bids). The app shows it before you join and in the waiting room. DROP's own rules never let a
drop cost more than ETB 200.
<!-- src: docs/handoff/02-rules.md §3; contracts/openapi.yaml DropDetail.maxSpendSantim; CLAUDE.md rule 7; ../drop-backend/docs/tdd.md §3.4 (entry fee + ladder ≤ ETB 200) -->

5.11 **The clock.** Our server keeps the clock, not your phone. When a drop goes live, the clock starts at the first
phase's time. Each accepted bid puts the clock back to the current phase's time. It never adds time on top, and a
bid never makes the clock shorter. As the drop goes on, the clock resets to less time. By default:

| Phase | From the start | Each bid puts the clock back to |
|---|---|---|
| Warm-up | 0 min | 5:00 |
| Heating | 20 min | 3:00 |
| Hot | 35 min | 1:00 |
| Final | 45 min | 0:30 |
| Last call | 60 min | 0:10 |

Time while a drop is paused doesn't count.
<!-- src: docs/handoff/02-rules.md §4; contracts/openapi.yaml Phase, Config.defaultDrop; ../drop-backend/docs/tdd.md §5.1, §5.3 (Start); docs/v2/backend-discussion.md §2 (O4, O18); packages/i18n/src/messages/fairness/en.json (how.0) -->

5.12 **Who wins.** When the clock reaches 0:00 with no new bid, the drop ends and **the last accepted bid wins**.
Our server decides the order of bids. Two bids are never "at the same time".
<!-- src: docs/handoff/02-rules.md §4 (Ending, Order); ../drop-backend/docs/tdd.md §5.3 (Closer); docs/v2/money-copy.md §12 (drops.sub) -->

5.13 **Late or refused bids.** A bid that reaches our server after the clock hits 0:00 is refused and never
charged. A bid our server refuses for any reason is not charged.
<!-- src: docs/handoff/02-rules.md §4 (Too late); packages/i18n/src/messages/fairness/en.json (how.2); docs/v2/money-copy.md §3 (liveRoom.refused); ../drop-backend/docs/tdd.md §3.3 -->

5.14 **One tap, one charge.** The bid button locks until our server answers, so one tap can't charge you twice. If
your connection drops, the button is disabled until you reconnect. Your connection and device are your
responsibility. [LAWYER: wording on network and device risk.]
<!-- src: docs/handoff/02-rules.md §5 (While sending, Connection lost); docs/v2/money-copy.md §3 (liveRoom.loading, liveRoom.hCheck) -->

5.15 **Our server's records decide.** If the app and our server disagree (for example about the clock, a bid or
your balance), our server's records are final.
<!-- src: CLAUDE.md rule 2; docs/handoff/02-rules.md §4 ("The server owns the clock") -->

5.16 **No bids at all.** If nobody bids, there is no winner. Entry fees aren't refunded.
<!-- src: docs/v2/backend-discussion.md §2 (O7); docs/v2/money-copy.md §5 (resultStates.noBody); contracts/CHANGELOG.md 0.13.34 -->

5.17 **Pauses.** DROP may pause a live drop. While it is paused, nobody can bid and the clock stops. When it
resumes, nobody loses time. The app shows the reason for the pause.
<!-- src: contracts/openapi.yaml POST /admin/drops/{dropId}/{action} (pause, resume; requester's reason shown to users); ../drop-backend/docs/tdd.md §5.3 (Pause/resume) -->

5.18 **Practice drops** are free, use simulated bidders, run only on your phone, and have no money and no prize.
They are clearly labelled.
<!-- src: docs/handoff/02-rules.md §8; CLAUDE.md rule 6; docs/decisions/ADR-F04-practice-client-only.md -->

## 6. Fees aren't refunded, except when a drop is cancelled

6.1 Entry fees and bid fees are **not refunded**, even if you don't bid, don't win, or the drop ends before you
bid.
<!-- src: docs/handoff/02-rules.md §2 (Refund); docs/v2/money-copy.md §12 (howItWorks.refund), §1 (join.consent); contracts/CHANGELOG.md 0.13.34 ("Only a cancel refunds") -->

6.2 **Cancelled drops.** DROP may cancel a drop before it starts or while it runs (for example, because of a
technical problem). If it does, **every entry fee and bid fee you paid in that drop comes back to your DROP
balance** automatically. The app shows the reason, and we tell you in the app and by SMS.
<!-- src: docs/handoff/02-rules.md §1 (cancelled), §9 (Refunds), §14 (Drop cancelled / refund: in-app + SMS); contracts/openapi.yaml POST /admin/drops/{dropId}/{action} (cancel), DropResult.cancelReason, Preferences.smsReminders ("Money and win notices go by SMS whatever it says"); docs/v2/money-copy.md §5 (resultStates.cancelBody), §9 (notifications.refund) -->

6.3 Refunds go to your DROP balance only, never to telebirr.
<!-- src: docs/design/design-spec.md §2 item 13; docs/v2/backend-discussion.md §2 (O1) -->

6.4 [OWNER/LAWYER: whether a fee charged because of a DROP system error is refunded after a support review. The
PRD says yes, reviewed within 48 hours, and the backend has a "dispute refund" entry type; the approved app copy
says only a cancelled drop is refunded. Decide and state the rule here.]
<!-- src: docs/prd.md §6 (Refunds); ../drop-backend/docs/tdd.md §2.3, §3.4 (DISPUTE_REFUND); contracts/openapi.yaml LedgerEntry.type; docs/v2/money-copy.md §12 (howItWorks.refund note) -->

## 7. Postponed drops

7.1 Before a drop starts, DROP may move its start to a later time. [LAWYER: there is no limit today on how far
ahead or how often a start can move. Check this is fair to players who already paid.]
<!-- src: contracts/openapi.yaml POST /admin/drops/{dropId}/postpone ("no cap on how far ahead or how often"); docs/decisions/ADR-F12-postpone-moves-the-start.md -->

7.2 If a drop you joined moves, **your entry carries over to the new time and isn't refunded**, even if you can't
make the new time.
<!-- src: docs/v2/money-copy.md §8 (waitingRoom.moved, join.moved); docs/v2/backend-discussion.md §2 (O6); contracts/openapi.yaml POST /admin/drops/{dropId}/postpone ("nothing is refunded") -->

7.3 Joining stays open. We tell you the new time in the app, and by SMS if your SMS notices are on. You get the
15-minute reminder again before the new start.
<!-- src: contracts/openapi.yaml POST /admin/drops/{dropId}/postpone, Preferences.smsReminders; docs/v2/money-copy.md §8 (SMS DROP_POSTPONED) -->

## 8. Winning and claiming your prize

8.1 The winner gets the product and pays nothing extra for it: the app shows "Extra to pay for the prize: ETB 0".
[LAWYER: tax on prizes (Proclamation No. 1395/2025) and who pays it.]
<!-- src: docs/handoff/01-product.md §1; docs/v2/money-copy.md §5 (resultStates.payForItem); docs/prd.md §10.2 (prize taxation) -->

8.2 **Claim within 14 days** after the drop ends.
<!-- src: docs/v2/backend-discussion.md §2 (O17); contracts/openapi.yaml Claim.claimDeadline; ../drop-backend/docs/tdd.md §5.3 (claim_deadline = closed_at + 14 days) -->

8.3 **Confirm your name and phone.** Type your full name as it appears on your ID (3 to 60 letters) and the phone
number we should call (it can differ from your account's number). You can change both until a delivery is agreed.
<!-- src: contracts/openapi.yaml POST /awards/{dropId}/claim, Config.claimName, Claim.detailsEditable; docs/design/design-spec.md §2 item 15; docs/v2/backend-discussion.md §2 (O16) -->

8.4 **We call you** from the number shown in the app to agree a time and place for delivery or pickup. We will never
ask for your telebirr PIN.
<!-- src: docs/handoff/02-rules.md §11 items 2–3; contracts/openapi.yaml Config.support.callsFrom, Claim.agreedSlot -->

8.5 **At hand-over** you show an ID with the same name. We take a photo at hand-over as proof of delivery.
<!-- src: docs/handoff/02-rules.md §11 items 3–4; contracts/openapi.yaml POST /awards/{dropId}/claim ("checked against an ID at handover"); packages/i18n/src/messages/claimStatus/en.json (c4b) -->

8.6 **Delivery** is free. Outside Addis Ababa we deliver by courier at DROP's cost. [OWNER: the areas you deliver
to, delivery times, and any pickup points.]
<!-- src: docs/prd.md §4.5 (free, including delivery in Addis Ababa); docs/v2/backend-discussion.md §2 (O17: courier outside Addis at DROP's cost, which replaces PRD §4.5's "elsewhere … delivery at cost"); docs/handoff/01-product.md §3 item 6 -->

8.7 **If we can't reach you,** you can ask us to call again until the deadline. At the deadline, a prize that was
never claimed, or whose winner we couldn't reach, is forfeited and offered again in a new drop. If you have
confirmed your details and are waiting for our call, the deadline doesn't take the prize from you.
<!-- src: contracts/openapi.yaml POST /awards/{dropId}/callback, Claim (description, claimDeadline), Me.pendingClaim; ../drop-backend/docs/tdd.md §4.1 (B10: "At the deadline only an UNCLAIMED or UNREACHABLE award is forfeited"); docs/v2/backend-discussion.md §2 (O17) -->

8.8 [OWNER: the product's condition and warranty, what happens if it is faulty, and whether a prize can be
exchanged for another product or cash.]

## 9. Fairness

9.1 **No house bidding.** DROP and its staff never bid in our own drops. There are no bots in real drops.
<!-- src: packages/i18n/src/messages/fairness/en.json (pledge, pledgeBody); docs/handoff/01-product.md §4; docs/prd.md §7.1 items 1–2 -->

9.2 **Every bid is on record.** Each accepted bid is saved with our server's time and its place in order, and
can't be changed later. Each bid has a receipt number you can quote to support.
<!-- src: packages/i18n/src/messages/fairness/en.json (logBody); contracts/openapi.yaml BidAccepted (bidId, seq, acceptedAt); docs/prd.md §6 (Receipts) -->

9.3 **The bid log.** While a drop is live, its players can see its bids. Once it ends, anyone can open its full bid
log: nickname, bid number and time for every bid.
<!-- src: docs/v2/backend-discussion.md §2 (O5); contracts/openapi.yaml GET /public/drops/{dropId}/log.csv; docs/design/design-spec.md §2 item 7 -->

9.4 **A daily fingerprint.** From 00:05 Addis Ababa time, we publish a SHA-256 fingerprint of the previous day's
bid logs. If a log were changed later, it wouldn't match. The method is published so anyone can check it.
<!-- src: contracts/openapi.yaml GET /public/hash/daily/{date}, GET /public/drops/{dropId}/log.csv; packages/i18n/src/messages/fairness/en.json (codeNote); ../drop-backend/docs/tdd.md §8.1 -->

## 10. Rules of play

10.1 You must not:
- use bots, scripts or any automated tool to bid;
- hold more than one account, or use someone else's account or number;
- join or bid if you are excluded by 2.4;
- use a nickname that breaks 3.3;
- make false reports or claims to get a refund.
<!-- src: docs/prd.md §7.1 items 1, 2, 6; ../drop-backend/docs/tdd.md §8.3 (multiple accounts, bots, staff, handles, "abuse of the support refund process") -->

10.2 Playing in the same drop as friends is allowed, as long as each person uses only their own account and their
own bids.
<!-- src: ../drop-backend/docs/tdd.md §8.3 ("Collusion (friends taking turns): Allowed within the rules (each person is capped at 10 bids)") -->

10.3 [LAWYER: a general clause on misuse, for example trying to break, overload or get around DROP's systems.]

## 11. Suspension and ending your account

11.1 We may suspend or close an account, or stop it from joining and bidding for a time, for example for bots or
more than one account. A suspended or closed account can't sign in.
<!-- src: contracts/openapi.yaml (any authenticated endpoint: 403 FORBIDDEN "when the account is suspended or closed"), POST /auth/otp/verify (403), Me.excludedUntil ("an exclusion set by DROP operations"); ../drop-backend/docs/tdd.md §8.3 ("suspension + refund review") -->

[LAWYER: the grounds, notice and how to appeal.] [OWNER: what happens to the balance, entries and unclaimed prizes
of a suspended or closed account.]

11.2 **Leaving a drop.** You can leave a drop before it starts only if you paid no entry fee.
<!-- src: contracts/openapi.yaml DELETE /drops/{dropId}/registrations ("only if no entry fee was paid") -->

11.3 **Closing your account.** [OWNER: how a user closes their account. No in-app option is documented today.]
<!-- src: docs/v2/money-copy.md §13 ("account closure is a finance case outside DROP"); docs/handoff/02-rules.md §16 item 6 (open) -->

## 12. Changes

12.1 We may change these terms. When we do, the app shows the new version and asks you to accept it. Until you do,
you can still look around but can't join, bid or change most settings. You can always turn off a setting or a
consent without accepting the new version.
<!-- src: contracts/openapi.yaml (Consent gate), PATCH /me/preferences; packages/i18n/src/messages/auth/en.json (consentChanged) -->

[LAWYER: how much notice we give before a change takes effect.]

12.2 [LAWYER: our right to change, pause or stop DROP or a feature.]

## 13. Responsibility

13.1 [LAWYER: availability of the service, interruptions and network problems.]

13.2 [LAWYER: limits on DROP's liability, and what can't be limited by law.]

13.3 [LAWYER: product descriptions, photos and reference prices.]

## 14. Complaints and disputes

14.1 If something goes wrong, use **Help & support** in the app: report a problem (you can attach your bid
receipts), or call us. [OWNER: how fast you reply. The PRD says disputes are reviewed within 48 hours.]
<!-- src: packages/i18n/src/messages/help/en.json; contracts/openapi.yaml POST /support/cases, Config.support; docs/prd.md §6 (Refunds) -->

14.2 [LAWYER: governing law and court.]

14.3 [LAWYER: any required complaint route to a regulator.]

## 15. Contact

[OWNER: company legal name]
[OWNER: registered address]
Email: [OWNER: contact email]
Phone: [OWNER: support phone number] (also shown in the app under Help & support)
<!-- src: contracts/openapi.yaml Config.support.phone -->
