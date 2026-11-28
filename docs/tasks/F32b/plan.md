# F32b plan: the claim on the kit

**Auto-approved** (`/task F32b auto`, chain mode, lane mode; the PM's start message 28 Nov 2026). The lead's scope at
F32's gate: ~3 h, no further split; take the backlog rows "the claim mock takes a typed name" and "`confirmedAt` in the
e2e claim states" (F30c's follow-ups). Copy approved (the owner, 28 Nov 2026; `docs/tasks/F32/copy.md`).

## Understanding
A winner opens their prize from Result, My drops, the smart button or a notification (`?code=`, or `?id=` from today's
links). H4 (`/claim`) shows the prize, a **Full name** field and the **Phone** field. A phone account types its name
(checked against `config.claimName`); a telebirr KYC name is read-only. **Confirm & request a call** sends
`POST /awards/{dropId}/claim` with one key per tap. Then H5 (`/claim/called`) says who we'll call and how, and H6
(`/claim/status`) follows the claim on a timeline, with the delivery-photo switch. G7 (couldn't reach you) and the
forfeited claim stay as today's states, on the kit. The full own number shows on H4 and H5 only (rule 9).

## Doc conflicts and decisions
- **D1: one route per screen, and the status decides.** Each page reads the claim. If it belongs on another screen,
  the page replaces the URL with that screen's (`router.replace`, so Back never returns to a stale form):
  - `/claim` (H4): while `detailsEditable` (UNCLAIMED to confirm, later statuses to change name or phone); else
    `/claim/status`. An UNCLAIMED claim past its deadline goes to H6, which says it can't be changed (quality review Q3).
  - `/claim/called` (H5): DETAILS_CONFIRMED or CALLBACK_REQUESTED; UNCLAIMED goes to `/claim`; anything else to
    `/claim/status`.
  - `/claim/status` (H6): everything else after UNCLAIMED (UNCLAIMED goes to `/claim`). It shows G7 while UNREACHABLE
    and the forfeited state for FORFEITED.
  - After H4's 200 the claim is read again, then H5 replaces H4.
  - A 409 reads the claim again; H4 is no longer the claim's screen, so H6 replaces it with `?refused=1`, and H6 shows
    the "can't be changed in the app any more" notice (V1's line).
- **D2: copy.**
  - The handoff's `claimConfirm`, `claimCallBack` and `claimStatus` lines as written (§2.18), and the 5 approved drafts:
    `nameHelp`, `nameRequired`, `nameRule`, `nameLocked`, `s3`.
  - V1's approved lines copied into the new namespaces: `phoneInvalid`, forfeited, not yours, the 409 notice, save
    failed, offline. `me.soon` is copied too.
  - G7 keeps V1's `States` "unreachable" (its `states` lines and `claim.editPhone`), so the pages also load V1's
    `claim` namespace, which Result reads too.
  - The handoff's H4 help mentions telebirr: a phone account gets `nameHelp`, and a KYC name gets `nameHelpKyc` (V1's
    approved line).
- **D3: phone numbers** (rule 9; the owner's answer 3):
  - H4's field is prefilled with `contactPhone`'s national digits;
  - H5 shows the full `contactPhone` grouped "+251 912 345 142";
  - H6's card and "We call …" and G7 show `maskMsisdn(contactPhone)`, never the full number. The number called can
    differ from the account's, and `Me.phoneMaskedOwn` isn't served before B22.
- **D4: the name.**
  - Typed only while `nameEditable` (a phone account). Checked before sending against `config.claimName`: `pattern`
    with the `u` flag, lengths in characters.
  - Empty → `nameRequired`; outside the rule → `nameRule` with its lengths. Sent trimmed.
  - Read-only (a KYC name) → shown in a read-only field and never sent (sending it is NAME_LOCKED).
- **D5: the answers.**
  - 422 NAME_REQUIRED → `nameRequired` under the name. 422 NAME_LOCKED → `nameLocked` under the name.
  - 422 VALIDATION → `nameRule` when a name was sent, else `phoneInvalid` under the phone (the client checked both
    first).
  - 409 → D1. No answer (NETWORK, UNKNOWN) → a line above the button, and the next tap with the same details resends the same key; a 503 INTERNAL changed nothing, so the next tap is a new key (money review M4).
- **D6: keys** (rule 5; `use-claim-writes.ts` kept and adapted). One key per tap, made at the tap.
  - It is kept after an unknown outcome while the details (phone, name) and the status it was sent from are the same.
  - Any answer, another detail or a new status starts a new action.
  - G7's "Call me again" works as today.
- **D7: the photo switch** ("Show my delivery photo in Recent winners", O24):
  - it shows `showDeliveryPhoto`; a tap sends `PUT /awards/{dropId}/photo-consent {show}` with one key per tap and stays
    busy until the claim is read again, then shows the server's value;
  - a failure shows `saveFailed` and the switch keeps the server's value;
  - live mode before B23c (no `showDeliveryPhoto`, the gate refuses the PUT) shows "Coming soon" in place of the switch.
- **D8: H6's timeline**, 4 steps (E3Status; 02-rules §11), adapted from `claim-view.ts`:
  - steps: Claim received (`confirmedAt`'s date line), Our team will call you (with the mask), Delivery arranged
    (`agreedSlot`'s date line and place when there is one, else the handoff's line), Delivered (`deliveredAt`'s date
    line, else the handoff's line);
  - where it stands: DETAILS_CONFIRMED, CALLBACK_REQUESTED and CALLING → step 2; DELIVERY_AGREED → step 3;
    OUT_FOR_DELIVERY → step 4; DELIVERED → all done.
- **D9: "Calls come from"** uses `config.support.callsFrom` (the spec), not `Claim.supportNumber`. The part is left out
  when it is empty.
- **D10: "Change name or phone"** (H5, H6) shows only while `detailsEditable`; Help → `/help`.
- **D11: the read.** `GET /drops/by-code` → `GET /awards/{dropId}` and the drop (the product's name and photo).
  - The claim is read again every 30 s while open, until DELIVERED or FORFEITED (V1's `claimPollMs`).
  - Signed out, 403, or a link that isn't a drop → "Only the winner can see this prize".
- **D12: the mock's claim** (the contract's order):
  - 422 VALIDATION first: an unknown field, a bad phone, or a `recipientName` outside `claimName` or null;
  - then the state: 409 from DELIVERY_AGREED on, or past the deadline;
  - then the name: NAME_LOCKED when there is a KYC name and a name was sent; NAME_REQUIRED on a phone account's first
    call with no name;
  - a sent name replaces the typed one.
- **Out of the frames:** the claim deadline isn't shown (the spec). V1's "Confirm by {date}" goes with the V1 screen.

## Design
- **API** (`queries/awards.ts`): `awardQuery` (kept), `postClaim(api, {key, body, middleware})`,
  `putPhotoConsent(api, {key, show, middleware})`; the screens invalidate `queryKeys.award(id)`, never patch it.
- **Feature** (`features/claim/`):
  - `claim-route.tsx`: the drop from the URL (`useDropId()` in `<Suspense>`), the claim and drop reads, the poll, the
    states (loading, error, offline, not yours), and D1's guard;
  - `confirm-screen.tsx`: H4;
  - `called-screen.tsx`: H5;
  - `status-screen.tsx`: H6, G7 and forfeited;
  - `components/claim-prize.tsx` (the timeline is drawn in `status-screen.tsx`);
  - `claim-name.ts`: D4's rule from `config.claimName`;
  - `use-claim-writes.ts`: the claim with a name, and the callback;
  - `use-photo-consent.ts`;
  - `claim-view.ts`: the V2 timeline and D1's screen per status.
- **Kit:** BackBar, TextField (read-only for a KYC name), PhoneField, Button, Skeleton, V1's `States`, V1's `Switch`.
- **Money:** none shown.
- **i18n:** `claimConfirm`, `claimCallBack` and `claimStatus` (en + am), and V1's `claim` for G7.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| E1Confirm | `/claim/?code=` | H4 empty (phone account) | `displayName: null`, `recipientName: null` | `claim-confirm-empty` |
| E1Confirm | `/claim/?code=` | H4 filled | the same, name typed | `claim-confirm-filled` |
| E1Confirm | `/claim/?code=` | H4 name error | an empty name confirmed | `claim-confirm-name-error` |
| E1Confirm | `/claim/?code=` | H4 read-only (KYC) | the sample (Selam Tesfaye) | `claim-confirm-kyc` |
| E2CallBack | `/claim/called/?code=` | H5 | DETAILS_CONFIRMED, `confirmedAt` | `claim-called` |
| E3Status | `/claim/status/?code=` | H6 at DETAILS_CONFIRMED, CALLING, DELIVERY_AGREED, OUT_FOR_DELIVERY, DELIVERED | the status set | `claim-status-{…}` |
| E3Status | `/claim/status/?code=` | photo on / off | `showDeliveryPhoto` | `claim-status-photo-{on,off}` (off also in every other H6 state) |
| E3Status | `/claim/status/?code=&refused=1` | the 409 notice | a 409 from H4 | `claim-status-refused` |
| G7 | `/claim/status/?code=` | UNREACHABLE | the status set | `claim-unreachable` |
| — | `/claim/status/?code=` | forfeited | FORFEITED | `claim-forfeited` |
| — | `/claim/?code=` | not yours, loading, error, offline | another drop; held; scenarios | `claim-{not-yours,loading,error,offline}` |

`checkScreen()` gets `ownPhone` on H4 and H5 only: any full number on another screen fails it.

## Files
- **Pages:** `apps/miniapp/app/claim/{page.tsx,called/page.tsx,status/page.tsx}`.
- **The feature:** `apps/miniapp/src/features/claim/**`, with tests `claim.test.tsx` (new) and `claim-view.test.ts`
  (adapted). Deleted: `claim-screen.tsx` and V1's `claim.test.tsx`.
- **i18n:** `packages/i18n/src/messages/{claimConfirm,claimCallBack,claimStatus}/{en,am}.json`.
- **API and mocks:** `packages/api/src/queries/awards.ts` (`postClaim`, `putPhotoConsent`, `postCallback`: writes, tested through `claim.test.tsx` and the mock's own tests), `packages/api/src/mocks/areas/awards/**`.
- **e2e:** `e2e/claim.spec.ts`, `e2e/claim.ts`.
- **Wiring:** `apps/miniapp/src/routes.ts` (the three rows), `apps/miniapp/src/lib/page-messages.ts` (the entries),
  `packages/ui/src/v1-files.txt` (the rewritten and deleted V1 files).
- **Outside `owns`:**
  - `e2e/live-backend.smoke.ts`: the claim step on drop-backend (as F30c's rename);
  - `e2e/live-demo.spec.ts`: the demo journey's claim step looks for H4's heading (it looked for V1's);
  - `e2e/check-screen.ts`: DROP's two support lines from `/config` (`support.phone`, `support.callsFrom`) are allowed
    numbers. They are the company's lines, which H5 and the forfeited state show; a person's full number still fails;
  - `packages/api/src/mocks/store.test.ts`: its 0.11.0 body test took any `recipientName` as an unknown field. Since
    0.13.16 that field is known, so the test uses another unknown field;
  - `packages/api/src/mocks/areas/drops/store.ts`: a closed drop's new claim carries `showDeliveryPhoto: false`, as the
    sample's does.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `claim.test.tsx` "NAME_REQUIRED and NAME_LOCKED show under the name" | the 422 scenarios |
| 1 | `claim.test.tsx` "the name follows config.claimName" | a digit, one letter or 61 letters is refused; nothing is sent |
| 1 | `claim.test.tsx` "one key per tap, reused after no answer" | the MSW log's keys |
| 1 | `claim.test.tsx` "Change name or phone only while detailsEditable" | H5 and H6 at editable and locked statuses |
| 1 | `claim.test.tsx` "the photo switch shows the server's value after the PUT" | the PUT held, then the re-read |
| 2 | `e2e/claim.spec.ts` | `checkScreen()` en + am for every row above; a full number only on H4 and H5 |
| 3 | report.md | the gate |

## Risks
- **Privacy:**
  - the full number on H4 and H5 only (`checkScreen` enforces it);
  - the typed name: the mock's log already redacts `recipientName` (F30c SEC2). It is never in a test snapshot (no
    snapshot files) or a console line. e2e screenshots use the sample's fake names.
- **Keys:** D6, tested.
- **a11y:**
  - the fields' errors are tied by `aria-describedby` (the kit);
  - the timeline is an ordered list with `aria-current="step"`;
  - the switch is labelled by its line.
- **Bundle:** three routes; V1's 700-line screen goes.

## Out of scope
The claim deadline and re-drop rules on screen; the delivery photo's upload (the call desk's, B23c); push.
