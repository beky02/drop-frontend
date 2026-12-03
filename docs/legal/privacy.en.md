> **DRAFT for legal review, 3 Dec 2026. Not legal advice. Version to match `/config` consent.currentVersion (today 2026-11-19).**
>
> Every statement about how DROP works cites its source in an HTML comment. Anything the project's documents don't
> settle is a placeholder in square brackets: `[OWNER: …]` for the owner, `[LAWYER: …]` for counsel.

# DROP Privacy Notice

Version: 2026-11-19 · Last updated: [OWNER: date]

## 1. Who we are

1.1 DROP is run by [OWNER: company legal name], [OWNER: registered address] ("DROP", "we", "us"). We decide how
your personal data is used in the DROP app.

1.2 Privacy contact: [OWNER: contact email]. [LAWYER: name a data-protection contact if the law requires one.]

1.3 [LAWYER: our registration with the Ethiopian Communications Authority under the Personal Data Protection
Proclamation No. 1321/2024, and whether a data-protection impact assessment is needed.]
<!-- src: docs/prd.md §10.2 (Data protection: "register with the Ethiopian Communications Authority … data-protection impact assessment") -->

1.4 This notice covers the DROP app. Today it is a web app where you sign in with your phone number and a code sent
by SMS, and play with demo money. DROP will later also run inside telebirr (see section 11).
<!-- src: CLAUDE.md rule 12; docs/handoff/01-product.md §6 -->

## 2. What we collect

2.1 **Your account**
- your phone number;
- your nickname;
- your language;
- your confirmation that you are 18 or older;
- which version of our terms you accepted, and when;
- your settings (the switches in section 6);
- how your number was checked ("Verified by SMS").
<!-- src: contracts/openapi.yaml POST /auth/signup (handle, locale, smsReminders, isAdult, consentVersion), Me (consentVersion, verification), Preferences; docs/tdd.md §4 (consent_version, consent_at); docs/v2/money-copy.md §10 (me.verification) -->

2.2 **Signing in.** The codes we send you. We store a code only in a scrambled (hashed) form, never in plain text.
<!-- src: contracts/openapi.yaml POST /auth/otp/request ("The code is stored hashed; its plain value goes only to the SMS provider"); ../drop-backend/docs/decisions/ADR-018-phone-login.md "As built" B16 items 4–5 -->

2.3 **Your play**
- the drops you join, and your one-time tick that entry fees aren't refunded;
- each bid you place: its number, its time on our server, its place in order and its receipt number;
- your results and any prizes you win.
<!-- src: contracts/openapi.yaml POST /drops/{dropId}/registrations, Me.entryFeeAcknowledged, BidAccepted, DropResult.mine, Me.stats -->

2.4 **Your money**
- your DROP balance;
- every change to it: demo money added, entry fees, bids, refunds and any adjustment by DROP;
- your spending totals for each day and month.
<!-- src: contracts/openapi.yaml Wallet, LedgerEntry.type, Limits (todaySpentSantim, monthSpentSantim: "counted, not limited" while safer play is off) -->

2.5 **Prize claims** (winners only)
- the full name you type for delivery;
- the phone number we should call;
- the time and place agreed for delivery or pickup;
- a record of our calls to you (when, and whether you answered);
- the delivery record: a photo taken at hand-over and a note that your ID was checked;
- if you agree, a second photo we may show on the Winners page.
<!-- src: contracts/openapi.yaml POST /awards/{dropId}/claim, Claim (recipientName, contactPhone, agreedSlot, attempts, lastAttemptAt, showDeliveryPhoto), PUT /awards/{dropId}/photo-consent; ../drop-backend/docs/tasks/B10/plan.md (proof {photoUrl, idChecked}); ../drop-backend/docs/tdd.md §4.1 (B10 call outcomes); docs/handoff/02-rules.md §11 item 4 -->

2.6 **Support.** When you report a problem: the topic you choose, your message, and the drop and bid receipts you
attach.
<!-- src: contracts/openapi.yaml POST /support/cases -->

2.7 **Notices.** The notices in your in-app inbox, and a record of each message we send you (its type, channel and
whether it was sent, but not its text or your number).
<!-- src: contracts/openapi.yaml Notification; ../drop-backend/docs/tdd.md §2.4 (B10: "kind, channel, status; no text and no number"; B22a inbox: "no phone number or mask in a row") -->

2.8 **Technical data.** Your IP address and network, which we use to limit repeated requests (for example, how many
sign-in codes one network can ask for). [OWNER: confirm what else servers record (logs, error reports) and whether
device information is collected. The design plans a device fingerprint against multiple accounts.]
<!-- src: contracts/openapi.yaml (Rate limits: per client IP, per number and client network), POST /auth/otp/request; ../drop-backend/docs/tdd.md §8.3 (device fingerprint plus MSISDN clustering), §1.3 (Sentry) -->

2.9 **On your device.** The app keeps your sign-in on your device, and a few settings there (such as sound, and
whether you finished the practice). It doesn't use cookies to sign you in. Practice drops run only on your phone:
we don't receive your practice taps. [OWNER: confirm the app uses no analytics or advertising tools.]
<!-- src: contracts/openapi.yaml (Sessions: "no cookies"); apps/miniapp/src/lib/api.ts (session storage); apps/miniapp/src/state/storage.ts (drop.devicePrefs.v1, drop.practiceDone.v1; "Nothing secret or personal goes through it"); CLAUDE.md rule 6; docs/decisions/ADR-F04-practice-client-only.md -->

2.10 **What we don't collect.** We never ask for your telebirr PIN. In phase 1 we don't ask for your real name
unless you win, and we don't collect your date of birth or ID number.
<!-- src: docs/handoff/02-rules.md §12 (PIN, New account fields); contracts/openapi.yaml POST /auth/signup ("No name is asked here"), Me.displayName ("null for an account made by phone") -->

## 3. Why we use it

We use your data to:
1. create your account and sign you in;
2. run drops: joins, bids, the clock, results and your balance;
3. keep the public bid log and the daily fingerprint, so anyone can check that drops are fair;
4. deliver prizes: call winners, agree delivery and prove hand-over;
5. send the notices in section 5;
6. answer your reports and questions;
7. keep DROP safe: one account per person, no bots, limits on repeated requests;
8. [LAWYER: legal and regulatory duties, for example reports to Ethio Telecom or a regulator].
<!-- src: docs/prd.md §7.1, §8 (Reports); ../drop-backend/docs/tdd.md §8.1, §8.3; contracts/openapi.yaml (Rate limits), POST /support/cases, /awards/* -->

[LAWYER: the legal basis for each use under Proclamation No. 1321/2024.]

## 4. Who sees what

4.1 **Other players see your nickname** in these places:
- the live room of a drop you joined (only its players can see it);
- the bid log of a drop you bid in (public once the drop ends);
- the result and the Winners page, if you win;
- notices to other players ("… outbid you", "… won").

Bids you placed keep the nickname you had then, even if you change it later.
<!-- src: docs/handoff/02-rules.md §13; docs/v2/backend-discussion.md §2 (O5); contracts/openapi.yaml PublicBid.handle, GET /public/drops/{dropId}/log.csv, DropResult.winnerHandle, Winner.winnerHandle, Notification.params.handle, PATCH /me/handle ("Past bids keep the handle they were hashed with") -->

4.2 **Your phone number is never shown in full to other players.**
- "Show my phone to others" (in Me) is **off** unless you turn it on.
- When it is on, others see only the last 2 digits, like `+251 9•• ••• •42`.
- When it is off, others see "Verified · number hidden".
- If you turn it off, your digits disappear at once everywhere, past bid logs and the Winners page included.
- Your own screens show the last 3 digits. Apart from when you type it to sign in, only your prize-claim screens
  show your full number.
<!-- src: CLAUDE.md rule 9; docs/design/design-spec.md §2 item 12; docs/v2/backend-discussion.md §2 (O15); contracts/openapi.yaml Preferences.showMaskedPhone, Me.phoneMaskedOwn, PublicBid.phoneMask ("their current choice"), Winner.winnerPhoneMask ("an opt-out hides it at once") -->

4.3 **Your real name is never public.** We use it only for your prize claim and delivery.
<!-- src: docs/handoff/02-rules.md §13 (Real name); contracts/openapi.yaml Me.displayName ("private (only ever sent to its owner)") -->

4.4 **The Winners page** shows the winner's nickname, the product, how many bids they made, what they spent, when
the drop ended, and "Delivered" once it is. It never shows an address, a delivery date or a full phone number. Your
delivery photo appears only if you tick "Show my delivery photo in Recent winners", and you can untick it at any
time. [OWNER: photos aren't published yet; confirm the date.]
<!-- src: contracts/openapi.yaml Winner (deliveryStatus: "never an address, a date or a phone"; deliveryPhotoUrl: null until B23f), PUT /awards/{dropId}/photo-consent; packages/i18n/src/messages/claimStatus/en.json (share); docs/v2/backend-discussion.md §2 (O24) -->

4.5 **Share links** carry no information about you or about the person who opens them.
<!-- src: contracts/openapi.yaml GET /share/{code} ("nothing about the sharer or the visitor is read or shown (O25)"); docs/design/design-spec.md §2 item 16 -->

4.6 **DROP staff** see only what their role needs.
- Only our operations and support teams can see a winner's contact phone and delivery place.
- Only our support and operations teams read your reports. Other players never see them.
- When staff look up an account by phone number, the search is recorded.
- Every staff action is recorded in an audit log that can't be erased.
<!-- src: ../drop-backend/docs/tdd.md §8.2 (Phone privacy: "visible to the Ops and Support roles only"; audit_log); contracts/openapi.yaml POST /support/cases ("never shown to other users"), Admin endpoints (roles), POST /admin/drops/{dropId}/{action} ("hash-chained audit log, which can't be erased"); ../drop-backend/docs/tasks/B11/report.md (support message "kept for the support team only"); ../drop-backend/docs/decisions/ADR-018-phone-login.md "As built" B16a (search audited) -->

4.7 **Service providers.** We use:
- **AfroMessage** to send our text messages (your phone number and the message);
- [OWNER: hosting provider];
- [OWNER: any other provider, for example error monitoring or chat support].

[OWNER: confirm a data-processing agreement with each, and where each stores data.]
<!-- src: ../drop-backend/docs/decisions/ADR-018-phone-login.md Decision 2; docs/v2/backend-discussion.md §2 (SMS provider: AfroMessage); ../drop-backend/docs/sms-providers.md ("Where AfroMessage and GeezSMS host their servers is unverified"; ask for "a data-processing agreement under Proclamation 1321/2024") -->

4.8 [LAWYER: what we share with Ethio Telecom, regulators or the police, and when. DROP prepares a monthly
compliance report and may send its daily fingerprint to Ethio Telecom.]
<!-- src: docs/prd.md §8 (Reports: "Monthly: compliance pack for Ethio Telecom and the regulator"); ../drop-backend/docs/tdd.md §8.1 (daily root "optionally sent to Ethio Telecom by email"); ../drop-backend/docs/tasks/B11/report.md (monthly compliance CSV contents) -->

4.9 We don't sell your personal data. [OWNER: confirm.]

## 5. Messages we send you

5.1 **By SMS, always:**
- sign-in codes, when you ask for one;
- wins and money: that you won, updates on your prize claim (for example, that we couldn't reach you), and refunds
  from a cancelled drop.
<!-- src: contracts/openapi.yaml POST /auth/otp/request, Preferences.smsReminders ("Money and win notices go by SMS whatever it says"); docs/v2/money-copy.md §9 (auth.smsSub "Wins and money always come by SMS"); docs/handoff/02-rules.md §14; ../drop-backend/docs/tdd.md §2.4 (the claim's "couldn't reach you") -->

5.2 **By SMS, if "SMS notices" is on** (you choose at sign-up; it starts on):
- a reminder 15 minutes before a drop you joined starts;
- the result of a drop you joined and didn't win, or that ended with no winner;
- a change to the start time of a drop you joined;
- a cancelled drop where you had nothing to refund.
<!-- src: contracts/openapi.yaml Preferences.smsReminders, POST /auth/signup (smsReminders); docs/v2/money-copy.md §9 (auth.smsLabel, auth.smsSub); docs/v2/backend-discussion.md §2 (O14, O21) -->

5.3 **New-drop alerts**, only if you turn on "Drop alerts" in Me (it starts off). These are marketing messages: we
never send them between 11 PM and 7 AM Addis Ababa time, or more than 3 a week. [OWNER: confirm whether they come
by SMS.]
<!-- src: contracts/openapi.yaml POST /auth/signup (newDropAlerts "starts at the server's default (off)"), Preferences.newDropAlerts; ../drop-backend/docs/tdd.md §2.4 ("new-drop alerts (marketing: not 23:00–07:00 Addis, at most 3 a week)"); apps/miniapp/src/features/me/me-screen.tsx ("Drop alerts" → newDropAlerts) -->

5.4 **In the app:** outbid notices, reminders, results, prize updates, cancellations, time changes and demo money
added. The app sends no push notifications in phase 1.
<!-- src: contracts/openapi.yaml Notification.type; ../drop-backend/docs/tdd.md §2.4 ("no push is queued"); docs/v2/money-copy.md §4 (waitingRoom.c.4 note: "no push in phase 1") -->

## 6. Your choices

6.1 **Switches.**
- **Show my phone to others** (Me): off unless you turn it on.
- **Drop alerts** (Me): new-drop alerts, off unless you turn them on.
- **SMS notices**: chosen at sign-up; you can also switch them after joining a drop. Win and money messages still
  come by SMS.
- **Show my delivery photo in Recent winners** (on your prize status screen).
- **Language** (Me).

You can always turn any of these off, even before accepting a new version of our terms.
<!-- src: packages/i18n/src/messages/me/en.json (alerts, phone, lang); apps/miniapp/src/features/me/me-screen.tsx; apps/miniapp/src/features/join/join-sheets.tsx (join.sms switch); packages/i18n/src/messages/claimStatus/en.json (share); contracts/openapi.yaml PATCH /me/preferences ("withdrawing is never gated"), PUT /awards/{dropId}/photo-consent -->

6.2 **Your nickname.** You can change it once every 30 days (see the Terms, 3.4).
<!-- src: contracts/openapi.yaml PATCH /me/handle -->

6.3 **Log out** in Me. If you lose your phone, report a problem in Help and choose "My account": our team will log
you out of every device.
<!-- src: docs/handoff/03-flows.md §1c; packages/i18n/src/messages/help/en.json (a.5); contracts/openapi.yaml POST /auth/logout; ../drop-backend/docs/tdd.md §2.1 item 4 -->

6.4 **See, correct or delete your data.** [OWNER: how to ask, for example Help → Report a problem → "My account", or
by email; and how fast you answer.] [LAWYER: the rights a user has under Proclamation No. 1321/2024 and their
limits.]

6.5 **What can't be deleted.** The bid logs and daily fingerprints are built so that nobody, DROP included, can
change them. Your nickname stays in the logs of drops you bid in. [LAWYER: how this fits with deletion rights.]
<!-- src: contracts/openapi.yaml GET /public/drops/{dropId}/log.csv, GET /public/hash/daily/{date} ("Once published, a day's root never changes"), PATCH /me/handle ("the public log and the bid list never change"); docs/prd.md §7.1 item 4 -->

## 7. Where your data is stored

7.1 [OWNER: hosting provider and country.]

7.2 Ethiopian law (Proclamation No. 1321/2024) requires personal data collected in Ethiopia to be kept in Ethiopia,
with transfers abroad only under conditions. [OWNER/LAWYER: confirm DROP meets this before real users, and list any
transfer abroad.]
<!-- src: docs/prd.md §10.2 (Data protection); ../drop-backend/docs/tdd.md §1.4 (production "runs in Ethiopia"); ../drop-backend/docs/sms-providers.md (Data residency) -->
<!-- note for the owner: today's staging runs on Render (Frankfurt) and Vercel, which drop-backend's B28 limits to team phone numbers and demo money (../drop-backend/docs/tasks/B28/spec.md; docs/tasks/README.md, 1 Dec 2026). Don't publish 7.1 as "Ethiopia" while users are on that staging. -->

## 8. How long we keep it

| Data | How long |
|---|---|
| Sign-in codes | Deleted soon after they expire (a code lasts 5 minutes) |
| Records of codes sent | 24 hours |
| Sign-up link (the step after the code) | Deleted when used or when it expires (15 minutes) |
| A winner's typed name, contact phone and delivery place | Deleted 90 days after the claim ends (delivered or forfeited) |
| In-app notices | 90 days |
| Your delivery photo on the Winners page | Shown until you untick it; then taken off the page within a minute |
| Bid logs (nickname, bid number, time) and daily fingerprints | Kept for good; they can't be changed |
| Staff audit log | Kept for good; it can't be erased |
| Your account, balance and transaction history | [OWNER: retention period] |
| The rest of a prize claim (hand-over photo, ID-check note, call record) | [OWNER: retention period] |
| Support reports | [OWNER: retention period] |
| Records of messages sent | [OWNER: retention period] |
| Server logs and IP addresses | [OWNER: retention period] |
<!-- src: ../drop-backend/docs/decisions/ADR-018-phone-login.md "As built" B16 items 4–5 (purge_auth_secrets: dead codes, "sends older than 24 h", spent sign-up tokens), contracts/openapi.yaml POST /auth/otp/verify (sign-up token 15 minutes), POST /auth/signup ("Once used, the token's number is no longer kept with it"); contracts/openapi.yaml POST /awards/{dropId}/claim ("deleted with the phone and the place, 90 days after the claim ended"), Claim.contactPhone; ../drop-backend/docs/tdd.md §8.2, §2.4 (B22a inbox "Kept 90 days"), §4.1 (B10: "the row, the proof and the attempts stay"); contracts/openapi.yaml PUT /awards/{dropId}/photo-consent ("within a minute it is gone"), GET /public/hash/daily/{date}, POST /admin/drops/{dropId}/{action} (audit log "can't be erased"); ../drop-backend/docs/tasks/B11/report.md §7 item 5 (support message retention: "nothing specifies") -->

[LAWYER: any minimum period the law sets, for example for financial records.]

## 9. Security

In plain words, this is what we do:
- You sign in with a 6-digit code that works once and expires after 5 minutes. After 3 wrong codes the number is
  locked for 10 minutes.
- Your sign-in uses short-lived keys that are replaced as you go. If an old key is used again, that whole sign-in
  ends. A sign-in ends 30 days after you last used it, and 90 days after you signed in at the latest.
- The app connects to our servers over encrypted connections (HTTPS).
- We don't write full phone numbers, sign-in codes or sign-in keys into our logs.
- Staff access depends on their role, and every staff action is recorded.
- We never ask for your telebirr PIN.
<!-- src: contracts/openapi.yaml GET /config (otp), POST /auth/otp/verify, (Sessions), servers (https), ("A problem's detail never holds a phone number, a code or a token"), Admin endpoints (roles); ../drop-backend/CLAUDE.md rule 11 ("Never log tokens, PINs, full phone numbers"); ../drop-backend/docs/tdd.md §8.2; docs/handoff/02-rules.md §12 (PIN) -->

[LAWYER: wording that no system is perfectly secure, and what we do if there is a data breach.]

## 10. Children

DROP is for adults only. You must be 18 or older to sign up. [OWNER: what you do if you learn that a user is under
18, for example closing the account and deleting its data.]
<!-- src: docs/v2/backend-discussion.md §2 (O9); contracts/openapi.yaml POST /auth/signup (isAdult: const true; "an account is for adults only") -->

## 11. When DROP runs inside telebirr

In a later phase you will be able to sign in with telebirr. telebirr will then share your verified name and phone
number, and its identity (KYC) details, after its own consent prompt. Top-ups will go through telebirr. Before that,
we will update this notice and ask you to accept it. [OWNER: placeholder section, to be written with the lawyer
before telebirr sign-in and top-ups.]
<!-- src: docs/handoff/01-product.md §6; ../drop-backend/docs/tdd.md §2.1 ("open id, MSISDN, name and KYC fields"), §2.2; CLAUDE.md rule 12; contracts/openapi.yaml (Consent gate) -->

## 12. Changes to this notice

If we change this notice, the app shows the new version and asks you to accept it. You can always turn a setting or
a consent off without accepting it.
<!-- src: contracts/openapi.yaml (Consent gate), PATCH /me/preferences; packages/i18n/src/messages/auth/en.json (consentChanged) -->

[LAWYER: notice period for changes.]

## 13. Contact

[OWNER: company legal name]
[OWNER: registered address]
Email: [OWNER: contact email]
Phone: [OWNER: support phone number] (also shown in the app under Help & support)
<!-- src: contracts/openapi.yaml Config.support.phone -->
