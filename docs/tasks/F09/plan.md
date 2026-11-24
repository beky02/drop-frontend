# F09 — plan: the claim flow (E1–E3, G7)

Branch `task/F09-claim`, from main `752d012` (contract 0.11.0 synced).

**Plan gate (24 Nov 2026), the user's answers:** Q1 plan approved as written · Q2 the drafted copy as written (Amharic
drafted and listed for the copywriter) · Q3 no contract request for `contactPhoneMasked`: mask the user's own contact
number on the client (a follow-up). The first commit carries the user's doc edits
(F09 depends on F08a; F08b deferred), at the user's choice in Phase 0.

## Understanding

`/claim?id=` is where the winner of a drop arranges to get the prize. The server's `GET /awards/{id}` says where the
claim stands and the page shows the matching screen: E1 to confirm the details (the KYC name, read-only, and an
editable contact phone, sent as `POST /awards/{id}/claim {contactPhone}`), E2 "We'll call you" (the number, the three
steps, the support line, "we never ask for your PIN"), E3 a status timeline once the call desk has started, G7 when two
calls went unanswered ("Call me again" → `POST /awards/{id}/callback`, or change the number), and a forfeited screen.
The page asks the server again every 30 s while it is open, so the screen follows the call desk. Nothing here
charges; every write waits for the server and then re-reads.

## Doc conflicts and decisions

Settled by the sources (no question):

- **C1 — PRD §5.2 E vs TDD §0 #4.** The PRD's claim (choose delivery or pickup, track with a photo) predates the
  design review; its status note says TDD §0 wins: a claim by phone call. The contract has no photo for the winner.
- **C2 — design-spec §8.2 applies:** the name is read-only (shown as text with a lock, never an input), only the
  contact phone is editable; E2's secondary button is "Change phone number".
- **C3 — no E frames, no E1/E3 copy.** `docs/design/frames/` is empty; `docs/design/copy` has E2's and G7's strings
  only (already in `packages/i18n`). Layout from design-spec §4 and the contract; new copy drafted below (**gate Q2**).
- **C4 — the entry stays as F08a built it.** The changelog says "offer the claim when `GET /drops/{id}/me` says
  `isLeader` on an AWARDED, FULFILLED or FORFEITED drop"; D1 offers it on the result's `mine.won` (the server's answer
  too) and the status. Its only other status, CLOSED, is "reserved and not produced today" (contract `DropStatus`), so
  no change.

Decisions (assumptions):

- **D1 — status → screen** exactly as the contract's `Claim` description: UNCLAIMED → E1; DETAILS_CONFIRMED,
  CALLBACK_REQUESTED → E2; CALLING, DELIVERY_AGREED, OUT_FOR_DELIVERY, DELIVERED → E3; UNREACHABLE → G7; FORFEITED →
  "forfeited". A pure `claimView(claim)` holds the table.
- **D2 — E3's timeline** is the `Stepper` with five steps: Details confirmed · We're calling you · Delivery agreed
  (detail: the slot's time and, when not null, place) · On its way · Delivered (detail: `deliveredAt`). The current
  (bold) step is where the claim stands: CALLING 1, DELIVERY_AGREED 2, OUT_FOR_DELIVERY 3, DELIVERED all done. Under it:
  "Have an ID ready that matches your telebirr name" (until delivered) and the support line.
- **D3 — polling:** `refetchInterval: 30 s` on the award's query in every status but DELIVERED and FORFEITED (they never
  change). TanStack pauses it while the page is hidden ("while on the page").
- **D4 — "Change phone number"** on E2 and G7 opens the same phone form as E1 (the name above it, read-only) with
  "Save number" / "Cancel". It shows only while the status allows a change (UNCLAIMED, DETAILS_CONFIRMED, CALLING,
  CALLBACK_REQUESTED, UNREACHABLE); a poll that moves past them closes it. A number saved from G7 also asks for a call
  (the server moves it to CALLBACK_REQUESTED → E2). Not offered on E3 CALLING (no design for it).
- **D5 — phone input:** prefilled with the API's `contactPhone`; `type="tel"`, `inputMode="tel"`, `autoComplete="tel"`.
  A new `normalizeMsisdn()` in `core-ts` (next to `maskMsisdn`, the same forms as drop-backend's `normalize_msisdn`:
  `+251…`, `00251…`, `251…`, `0…`, the bare 9 digits, with spaces, dashes, dots or brackets people type) turns it into
  `^\+251[79][0-9]{8}$`; anything else shows the inline error and sends nothing. A server 422 shows the same error.
- **D6 — privacy (rule 9, F03c's note):** the full number only on E1 (the input) and E2. G7 gets
  `maskMsisdn(claim.contactPhone)` — the number that was called, never `Me.phoneMasked`. `States`' G7 prop becomes
  `string | null`: `null` (no number, or deleted) reads `states.urBodyNoPhone`. E3 and "forfeited" show no number.
  So the deleted number (`contactPhone: null`, only 90 days after an end) is never on a screen that shows one, and no
  "number deleted" copy is needed; E2 with a null number omits the number line. `agreedSlot.place: null` → the time
  only. The number is never in a URL, a log or storage.
- **D7 — idempotency:** one key per action, made at the tap, kept with the action's body. Both writes document a
  same-key replay, so `retry` resends once on `NETWORK` and once after a short 429 (`shouldRetryMutation`,
  `shouldRetryRateLimited`), with the same variables. After an unknown outcome (`isOutcomeUnknown`) the key is kept: the
  next tap of the same action (the same number, or "Call me again") resends it; a different number is a new action
  with a new key (the last one wins on the server, so an earlier one landing is harmless). A definitive answer ends the
  action. Kept in a ref, not `sessionStorage`: nothing is charged and nothing leaves the page.
- **D8 — after a write:** a 200 invalidates the award's query and the mutation stays busy until the re-read lands
  (`onSuccess` returns the invalidation), so the old screen's button never comes back between the two. Never patched
  from the answer.
- **D9 — errors** (design-spec §6, contract):

  | Where | Code | UI |
  | --- | --- | --- |
  | read | 403 FORBIDDEN (not the winner, no award, unknown id), a non-UUID id, no session | "Only the winner can see this prize" + "See upcoming drops" (never "not found") |
  | read | NETWORK | G3 with retry |
  | read | anything else | `GenericError` with retry |
  | writes | 401, 403 CONSENT_REQUIRED | the session layer (refresh; A1) |
  | writes | 403 FORBIDDEN | re-read → the "not the winner" state |
  | writes | 409 INVALID_STATE | re-read → the screen of the new status, with the notice "This can't be changed in the app any more…" |
  | claim | 422 VALIDATION | the phone field's error |
  | writes | NETWORK (after the resend), UNKNOWN, 429 > 10 s, 503 INTERNAL | an inline alert above the button (offline copy for NETWORK, "We couldn't save this" otherwise); the button stays; the next tap of the same action reuses the key |
- **D10 — heading:** the page's `h1` is "Your prize" in every state (the exported HTML's too: `routes.ts` `headingKey`);
  each screen's title is an `h2`. Back goes to the drop's result (`/drop/result/?id=`). The claim deadline shows on E1
  ("Confirm by Dec 4").
- **D11 — product name:** E1/E2/forfeited name the product, from `dropQuery` (the result page has cached it).

## Design

- **Contract → API:** `GET /awards/{dropId}` → `awardQuery(api, id)` in `packages/api/src/queries.ts`, key
  `queryKeys.award(id) = ["award", id]` (user-scoped: `isUserScopedKey` already counts unknown roots as the user's; a row
  in `queries.test.ts`). `POST /awards/{dropId}/claim` and `/callback` → mutations in the feature (`api.POST` with
  `idempotencyHeader(key)` and `as.middleware`, `useActingAs`). `GET /drops/{dropId}` → existing `dropQuery`.
- **MSW:** the shared mock already serves all three (0.11.0) with `FIXTURE_IDS.won` UNCLAIMED; tests set other statuses
  on `mock.db.claims[id]` and codes with `mock.use("award:FORBIDDEN" | "claim:LOST" | "claim:INVALID_STATE" |
  "callback:NETWORK" …)`. No handler or fixture changes.
- **Feature** `apps/miniapp/src/features/claim/`: `claim-view.ts` (status → screen, E3 step), `use-claim-writes.ts`
  (both mutations, the kept key), `claim-screen.tsx` (`ClaimRoute` → `<Suspense>` → `useSearchParams().get("id")` →
  UUID check → `useSettledSession` → the two reads → one of E1/E2/E3/G7/forfeited/not-yours/G3/error/G1).
- **UI:** `@drop/ui` `Button`, `Stepper`, `States` (G1, G3, G7), `GenericError` (app), a lock icon from `icons.tsx` if
  there is one (else none). One change: G7's `phoneMasked: string | null`.
- **Route:** `apps/miniapp/app/claim/page.tsx` renders `ClaimRoute`; `routes.ts` gets `headingKey: "claim.pageTitle"`.
- **Money:** none shown, none charged. **Live:** none (REST only).
- **i18n keys** (en + am, under `claim.`): `pageTitle`, `confirmTitle`, `confirmBody`, `nameLabel`, `nameNote`,
  `phoneLabel`, `phoneNote`, `phoneInvalid`, `deadline`, `confirm`, `save`, `cancel`, `statusTitle`, `stepConfirmed`,
  `stepCalling`, `stepAgreed`, `stepOut`, `stepDelivered`, `slot`, `idNote`, `forfeitedTitle`, `forfeitedBody`, `help`,
  `notYoursTitle`, `invalidState`, `saveFailed`, `offline`, `home`. Draft English (gate Q2):

  | Key | English |
  | --- | --- |
  | pageTitle | Your prize |
  | confirmTitle / confirmBody | Confirm your details / We'll call you to arrange delivery of your {product}. |
  | nameLabel / nameNote | Name / From your telebirr account. It must match the ID you show when you receive the prize, so it can't be changed. |
  | phoneLabel / phoneNote | Phone number to call / It can be different from your telebirr number. |
  | phoneInvalid | Enter an Ethiopian mobile number, like 0912 345 678. |
  | deadline | Confirm by {date} |
  | confirm / save / cancel | Confirm details / Save number / Cancel |
  | statusTitle | Prize status |
  | steps | Details confirmed · We're calling you · Delivery agreed · On its way · Delivered |
  | slot | {when} · {place} |
  | idNote | Have an ID ready that matches your telebirr name. |
  | forfeitedTitle / forfeitedBody | This prize can't be claimed any more / The claim for your {product} has ended. |
  | help | Questions? Call {phone} |
  | notYoursTitle | Only the winner can see this prize |
  | invalidState | This can't be changed in the app any more. Here's where your claim stands. |
  | saveFailed / offline | We couldn't save this. Please try again. / You're offline. Check your mobile data or Wi-Fi, then try again. |
  | home | Back to drops |

  Amharic drafted for each, listed in `packages/i18n/README.md` for the copywriter.

## Screens and states

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| E1 | /claim?id=won | UNCLAIMED, prefilled | fixture | `claim-confirm-{am,en}` |
| E1 | 〃 | invalid number | type "12345", tap Confirm | `claim-invalid-{am,en}` |
| E1 | 〃 | save failed | `claim:INTERNAL`, tap | `claim-failed-{am,en}` |
| E2 | 〃 | DETAILS_CONFIRMED | db status | `claim-we-call-{am,en}` |
| E2 → edit | 〃 | change phone form | db status, tap "Change phone number" | `claim-edit-{am,en}` |
| E3 | 〃 | CALLING | db status | `claim-calling-{am,en}` |
| E3 | 〃 | DELIVERY_AGREED + slot | db status + agreedSlot | `claim-agreed-{am,en}` |
| E3 | 〃 | OUT_FOR_DELIVERY | db | `claim-out-{am,en}` |
| E3 | 〃 | DELIVERED | db + deliveredAt | `claim-delivered-{am,en}` |
| G7 | 〃 | UNREACHABLE, masked called number | db status + another contactPhone | `claim-unreachable-{am,en}` |
| — | 〃 | FORFEITED | db | `claim-forfeited-{am,en}` |
| — | 〃 | 409 notice | db DETAILS_CONFIRMED, `claim:INVALID_STATE`, change and save | `claim-invalid-state-{am,en}` |
| — | /claim?id=lost | not the winner (403) | lost drop id | `claim-not-yours-{am,en}` |
| G3 | /claim?id=won | read offline | `award:NETWORK` | `claim-offline-{am,en}` |
| G1 | 〃 | loading | the read held | `claim-loading-{am,en}` |

## Files

- `packages/core-ts/src/phone.ts`, `phone.test.ts`, `index.ts` — `normalizeMsisdn()` and its tests.
- `packages/api/src/queries.ts`, `queries.test.ts`, `index.ts` — `queryKeys.award`, `awardQuery`, the scope row.
- `packages/ui/src/states/States.tsx`, `States.test.tsx` — G7 `phoneMasked: string | null`, and `focusTitle` (the title
  takes focus when G7 replaces another screen).
- `packages/i18n/src/messages/en.json`, `am.json`, `packages/i18n/README.md` — the claim keys and the drafts list.
- `apps/miniapp/src/features/claim/claim-view.ts`, `claim-view.test.ts` — status → screen and step.
- `apps/miniapp/src/features/claim/use-claim-writes.ts` — the two writes, one key per action.
- `apps/miniapp/src/features/claim/claim-screen.tsx` — the route and every screen.
- `apps/miniapp/src/features/claim/claim.test.tsx` — the app's wiring against the shared mock.
- `apps/miniapp/app/claim/page.tsx`, `apps/miniapp/src/routes.ts` — the real screen and its heading.
- `e2e/claim.ts`, `e2e/screens.spec.ts`, `e2e/a11y.spec.ts` — reach every state for screenshots and axe.
- `e2e/live.ts` — *added in Phase 3:* a run id in `scopeFor()` (the backlog chore). `pnpm verify` failed on
  `live-socket.spec.ts` (no live code here) because the user's long-running fake live server kept an earlier run's
  connection in the same scope; F08a hit it too.
- `docs/tasks/F09/{plan,report}.md`, `spec.md`, `docs/tasks/README.md` — status.

## Acceptance criteria → tests

| AC | Test (file › name) | How it proves it |
| --- | --- | --- |
| 1 | `claim.test.tsx` › E1 shows the KYC name as text, never a field, and sends only the contact phone | the only textbox is the phone; the name is the API's `recipientName`; `mock.log` body keys are exactly `["contactPhone"]` |
| 1 | `claim.test.tsx` › Change phone number from G7: the name stays read-only, and the new number asks for a call | the same on the change form; UNREACHABLE → CALLBACK_REQUESTED → E2 |
| 2 | `claim-view.test.ts` › maps every claim status to its screen and step | all 9 statuses, the contract's table, E3's current step |
| 2 | `claim.test.tsx` › E2 for DETAILS_CONFIRMED and CALLBACK_REQUESTED…; E3 for CALLING / DELIVERY_AGREED / OUT_FOR_DELIVERY; E3 for DELIVERED…; forfeited…; G7 › shows the called number masked… | each status's screen: E2's number, steps and support line; E3's `aria-current` step, slot and delivered date; G7; forfeited |
| 2 | `claim.test.tsx` › asks again every 30 s while on the page and follows the new status | no read at 29.9 s, one at 30 s; a db change shows the new screen |
| 2 | `claim.test.tsx` › stops asking once DELIVERED / FORFEITED (it never changes) | no read in 90 s |
| — | `phone.test.ts` › normalizeMsisdn | the forms accepted and refused |
| — | `claim.test.tsx` › a lost answer is resent with the same key…; after no answer, the next tap of the same number sends the same key…; a 503 says it couldn't save… | `mock.log` keys (D7) |
| — | `claim.test.tsx` › stays busy until the re-read lands… | D8 |
| — | `claim.test.tsx` › Call me again sends one callback and shows E2; Cancel closes the form and sends nothing | the writes, the re-read, focus on the new title |
| — | `claim.test.tsx` › 403 reads as not the winner…; an id that isn't one…; 409 re-reads the claim…; a 422 from the server…; refuses a number that isn't…; the read offline shows G3… | D9 |

Screens: every row above in am and en (`pnpm screens --grep claim-`).

## Risks

- **Privacy:** the full number on E1/E2 only — tests assert no 9-digit run on G7, E3, forfeited; G7 bound to the
  called number; `security-reviewer`.
- **Idempotency on a non-money write:** a resend after a lost answer must reuse the key (the mock refuses a reused
  key with another body, 422) — tested with `claim:LOST`.
- **Stale screen after a write:** busy until the re-read lands (D8); a test holds the re-read.
- **a11y:** errors in `role="alert"`, the field's error via `aria-describedby` and `aria-invalid`; the Stepper's
  `aria-current`; axe on every state. **Amharic:** ≥ 13 px via the tokens; drafted copy flagged.
- **Bundle:** one more route chunk, no new dependency; `size-limit` in the gate.

## Out of scope

- Delivery or pickup choice and a delivery photo (not in the contract).
- Changing the number or "Call me again" from E3 (no design); the admin call desk (F11).
- A server-side `contactPhoneMasked` (F03c's "possible contract request"): not needed, `maskMsisdn` on the user's
  own contact number is the house rule (gate Q3).
- Push/SMS for G7.

## Sub-tasks

None: about 1,200 changed lines, one area.
