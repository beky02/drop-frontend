# F32b report: the claim on the kit

## Review brief
- **Three pages, one per screen** (`apps/miniapp/src/features/claim/`; `claim-route.tsx`): `/claim` (H4), `/claim/called`
  (H5), `/claim/status` (H6, with G7 and forfeited).
  - The drop comes from `?code=` (or `?id=`); then the claim (polled every 30 s) and the drop (its product).
  - A claim in another status replaces the URL with its own page (`claim-view.ts` `belongsOn`/`pathFor`; plan D1).
- **H4** (`confirm-screen.tsx`):
  - a phone account types the recipient's name, checked against `config.claimName` before sending (`claim-name.ts`);
  - a KYC name is read-only and never sent;
  - NAME_REQUIRED, NAME_LOCKED and VALIDATION show under their field (plan D5).
- **Writes:**
  - the claim keeps one key per tap, reused after no answer while the number, the name and the status are the same
    (`use-claim-writes.ts`, adapted);
  - the photo consent sends one key per tap and shows the server's value after the re-read (`use-photo-consent.ts`).
- **Numbers (rule 9; the owner's answer 3):** the full own number on H4 and H5 only. H6's card, its "We call …" and G7
  show `maskMsisdn(contactPhone)`.
- **H5:** "Calls come from" `config.support.callsFrom`. H5 and H6 show "Change name or phone" only while
  `detailsEditable`.
- **Mocks:**
  - the claim takes `recipientName` in the contract's order (body rules, then state, then name);
  - `showDeliveryPhoto` is in the sample claim.
- **API** (`queries/awards.ts`): `postClaim` and `putPhotoConsent`.
- **Where the risk is:**
  - the typed name: it is personal data, never logged (the mock's log redacts it, F30c SEC2) and never in a snapshot;
  - the page guard (a redirect loop is tested against every status);
  - `e2e/check-screen.ts` now allows DROP's two support lines.
- **Copy:** all approved (the owner, 28 Nov 2026; `docs/tasks/F32/copy.md`): the handoff's lines, the 5 drafted lines,
  and V1's approved lines copied over. The drafted Amharic keeps TODO(am-review).
- **Not done:**
  - the claim deadline on screen (no frame shows it);
  - a phone account's claim on drop-backend (the seed's winner has a KYC name);
  - the photo consent live (B23c).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| unit, golden, i18n, contract types, Prettier | PASS after one fix (a V1 type name, `text-body`, in three claim files; `text-v2-body` now): miniapp, api 1,616, ui 785, live 237, core-ts 179 | `pnpm check` |
| static build (live) | PASS | `pnpm build` |
| size | PASS: `/claim` 268.32 kB, `/claim/called` 265.32 kB, `/claim/status` 267.49 kB; the largest route 281.78 kB | `pnpm size` |
| the claim e2e | PASS 60/60 | `pnpm build:mock && playwright test --project=static --grep claim` |
| smoke on drop-backend | PASS (the claim step) | see below |

## Review findings
Panel on b9ba502: quality FAIL (3 MAJOR), contract FAIL (1 MAJOR), design FAIL (2 MAJOR); spec, money and security
PASS. Fixes in the commit after b9ba502.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| C1 = Q1 | contract, quality (spec, money notes) | MAJOR | G7's "Call me again" failed silently: no failure line, no 409 notice (V1 had both) | fixed: the line under G7 (offline or saveFailed; the next tap resends the key) and the notice; tested |
| Q2 | quality | MAJOR | H4 navigated after its answer though the user had left, or another account held the session | fixed: a mounted ref and `acting.current()` before either `replace`; tested |
| Q3 | quality | MAJOR | an UNCLAIMED claim past its deadline bounced H4 → H6 → H4 | fixed: it opens on H6 with the notice (`pathFor`, `belongsOn` read `detailsEditable`); every status tested before and after the deadline |
| D1 | design (spec S2) | MAJOR | the screenshots predated the last two UI commits | fixed: retaken on the fixed code |
| D2 | design | MAJOR | the offline state's button ran edge to edge | fixed: inside the page padding |
| Q4 = M1 = S1 | quality, money, spec | MINOR | the status-change key reset (F09 Q1) was dropped with V1 | fixed: `forgetOpen` on each new status in H4 and G7; tested A→B→A |
| SEC2 | security | MINOR | `?refused=1` could make an editable claim say it can't change | fixed: the notice shows only while `!detailsEditable`; tested |
| SEC1 | security | MINOR | the allowed support lines are trusted as written | fixed: the check throws for a mobile-looking support line |
| C3 = M2 | contract, money | MINOR | the photo mock stored any body | fixed: exact `{show: boolean}` or 422; tested |
| M3 = S5 | money, spec | MINOR | the switch's failure path untested | fixed: a failure keeps the value, says so, the next tap is a new key; a lost answer shows the server's value |
| C2 = Q6 | contract, quality | MINOR | `ClaimBody` hand-written; the callback inline | fixed: the generated body type; `postCallback` in `queries/awards.ts` |
| Q5 | quality | MINOR | the read-only KYC name was a mount-time copy | fixed: the field shows `claim.recipientName` |
| Q7, S7 | quality, spec | MINOR | a loose key count; two test names | fixed: exactly 4 requests; renamed |
| Q8, C5 | quality, contract | MINOR | `+ 10` unexplained; VALIDATION's mapping unexplained | fixed: named `NAME_SLACK`; comments |
| S3 | spec | MINOR | own full number allowed by path (not-yours, loading, error, offline too) | fixed: by state (H4's and H5's only) |
| S4, M4 | spec, money | MINOR | the plan's file names, photo-off and 503 wording | fixed: plan updated; `status-photo-off` added |
| D4, D7 | design | MINOR | H4 and H5 on white; H5's top spacing | fixed |
| D3, D5, D6, D8, D9 | design | MINOR | G7 top-aligned and its link green; the read-only field looks editable; field heights; the switch's off track; "Yesterday, 8:15 PM" with a comma | kept: the kit's and V1's components and the shared date line (Deviations); follow-ups |
| C4 | contract | MINOR | contracts at 0.13.16, drop-backend at 0.13.18 | follow-up: F31a's sync (nothing F32b reads changed) |
| S6 | spec | MINOR | README's F32b row says todo | the PM's (lane mode) |

Notes: quality confirmed the guard can't loop; security found the links, the name's handling and the smoke clean;
money confirmed no amount is shown or invented.

### Fix proofs
Each test failed against the break, then passed restored (`proofs-f32b-fix.json`, `proofs-f32b-fix2.json`):

| test | what was broken |
|---|---|
| "Q2: an answer that comes after the user left H4 moves nobody anywhere" | the mounted/acting check removed |
| "Q3: an UNCLAIMED claim past its deadline opens on H6 …" | `belongsOn("/claim")` taking UNCLAIMED again |
| claim-view "an UNCLAIMED claim past its deadline … opens on H6" | `pathFor` sending UNCLAIMED to H4 always |
| "SEC2: a link carrying refused=1 can't make an editable claim say it …" | the notice without `!detailsEditable` |
| "Q4: a new status settles an action whose answer never came" | H4's `forgetOpen` effect removed |
| "C1/Q1: G7's Call me again with no answer says so …" | G7's failure line removed |
| "C1/Q1: G7's Call me again refused for the claim's state shows the notice" | G7's notice removed |
| "the server kept the choice though no answer came: the re-read shows it" | the switch re-read only on success |
| mock "a body that isn't exactly {show: boolean} is VALIDATION" | the photo mock's body check removed |

### Final gate (after the fixes, with main merged: b684c4d)
`pnpm verify` under the lock (released): **PASS** on 7a36151.
- check: miniapp 1,441, api 1,618, ui 785, live 237, core-ts 179, i18n 36, config 59, telebirr 15, root 181;
- size 36/36: `/claim` 268.43 kB, `/claim/called` 265.38 kB, `/claim/status` 267.67 kB; the largest route 281.8 kB;
- e2e: live 36, static 774, dev 2; nothing flaky.

The first final run failed one test, twice: `e2e/live-demo.spec.ts`'s demo journey looked for V1's claim heading
("Confirm your details"). It now looks for H4's heading ("Check your name and phone", 7a36151).
Before it: `pnpm check` passed on 7c59ca9, and the claim e2e passed 62/62 on the fixed code (screenshots retaken).

## Self-review
- **Server is right:** the claim is never patched. The button stays locked until the answer; H5 shows only after the
  re-read; the switch shows the server's value after its re-read.
- **Money:** none shown.
- **Clock:** no countdown. The timeline's date lines use the shared ticker (`useNow(60_000)`).
- **Idempotency:**
  - the claim: one key per tap; resent after no answer for the same details; new for another name or number or after
    any answer (tested);
  - the photo consent and "Call me again": one key per tap.
- **New values:**
  - `recipientName` shows on H4's field, H5's body and H6's card;
  - `nameEditable` decides whether the field is read-only and whether the name is sent;
  - `detailsEditable` decides the edit links and H4's guard;
  - `confirmedAt` is "Claim received"'s date;
  - `showDeliveryPhoto` drives the switch, or "Coming soon" when it is absent.
- **Async tests:** each runs the timers past the answer and the re-read before asserting. The photo test holds the PUT.
- **Static export:**
  - each page is a server file rendering a client route component (passing a function across the boundary broke the
    export, fixed);
  - `useSearchParams` sits inside `<Suspense>`;
  - each route's heading is in the exported HTML.
- **Privacy:**
  - full number on H4 and H5 only (`checkScreen` `ownPhone` on those states alone);
  - masks on H6 and G7;
  - the typed name never logged.
- **Copy:** every string goes through `claimConfirm`, `claimCallBack`, `claimStatus` or V1's `claim` and `states`
  (G7).
- **Screens:** 18 states × en, am.

## Tests proven
Each test failed against the break, then passed restored (`proofs-f32b.json`):

| test | what was broken |
|---|---|
| "the name follows config.claimName …" | the client checked only for an empty name |
| "NAME_REQUIRED from the server shows under the name" | NAME_REQUIRED not mapped |
| "NAME_LOCKED shows under the name" | NAME_LOCKED not mapped |
| "no answer: the resend keeps the key …" | a new key on every tap |
| "no answer: … another name is a new key" | the name left out of the key's comparison |
| "a telebirr KYC name is read-only and never sent" | the name sent for a KYC account |
| "a 409 sends the winner to H6 with the notice" | H6 without `refused=1` |
| "H6 once delivery is agreed: no Change name or phone" | the link always on H6 |
| "H5: … the link while editable" | the link inverted on H5 |
| "the photo switch shows the server's value …" | no re-read after the PUT |
| "Claim received at confirmedAt, … masked, never in full" | the full number in "We call …" |
| "Claim received at confirmedAt, …" (the current step) | DELIVERY_AGREED at step 2 |
| "H4 sends a claim past its details to H6" | `belongsOn("/claim")` always true |
| mock "a name outside config.claimName, or null, is VALIDATION" | the name rule skipped |
| mock "its first call needs the name (NAME_REQUIRED)" | the name requirement skipped |
| mock "a KYC name is read-only: … NAME_LOCKED, after the state" | the name checked before the state |

## Screens
`e2e/claim.spec.ts`, `checkScreen()` at 360×800, en and am: 62/62 on the fixed code (19 states × en, am and the route rows), retaken after the review.
`ownPhone` is given only on H4 and H5: no full number shows anywhere else.

| frame | states | matches? |
|---|---|---|
| E1Confirm | confirm-empty, confirm-filled, confirm-name-error, confirm-kyc | yes |
| E2CallBack | called | yes; the PIN line sits under "Calls come from" |
| E3Status | status-confirmed, -calling, -agreed, -out, -delivered, -photo-on, -refused | yes; done steps in `green-text` |
| G7 (States) | unreachable | V1's state, as today |
| — | forfeited, not-yours, loading, error, offline | the kit's states |

## Smoke on drop-backend
`docs/tasks/F32b/smoke-output.txt`: `DROP_PORT_BASE=4173 npx playwright test -c playwright.smoke.config.ts --grep F32b`.
The seed's winner (Seed User 05, a KYC name) signs in by phone. Then:
- a sent name is 422 NAME_LOCKED;
- in the app: H4 shows the read-only name and the own number, Confirm gives 200, and the app's key replays with the
  number alone (so its body had no name);
- H5 shows the number in full, H6 the mask, and photo consent shows "Coming soon" (B23c).

The first run hit Playwright's unreadable request body after the claim's 200; it now proves the body by the key's replay.

## Deviations from the design
- **H6's done steps** use `green-text` (#11793F) with a white tick. The board's #1FB66B is V1's phase-1 colour, which a V2
  file may not use (tokens.test).
- **H5's info line:** "We'll never ask for your telebirr PIN." goes on its own line under "Calls come from {number}". V1's
  approved `from` line has no full stop, and the board joins the two with one.
- **H4's phone field** shows the digits as typed ("912345142"): the kit's PhoneField formats nothing. The board shows
  "912 345 142".
- **The number on H6 and G7** is `contactPhone` masked in the app, not `Me.phoneMaskedOwn` (the owner, 28 Nov 2026).
- **G7** is V1's `States` "unreachable": top-aligned, a 64 px icon circle, its "Change phone number" link in link
  colour. The board centres it, with an 88 px circle and a text-colour link.
- **H4's fields** are the kit's: the name field 56 px, the phone field 60 px with a clear ×, and no pencil (the board:
  54 px with pencils). The read-only KYC name looks like the editable field; its help line says it can't change.
- **The switch's off track** is the kit's `muted` (as Me's switches), darker than the board's #B8B9CC.
- **Step 1's date** is the shared date line ("Yesterday, 8:15 PM"), not the board's "Today · 8:15 PM".
- **Back from H4 and H6** goes to My drops' finished tab (a fixed path), not to the drop's result: a back link is never
  built from data (BackBar).

## Gaps
- **A phone account's claim on drop-backend** isn't in the smoke: the seed's only award goes to a KYC account.
  NAME_REQUIRED and a typed name are proven on the mock only.
- **Photo consent live** waits for B23c: the switch shows "Coming soon" there.
- **The seeded award was claimed by the smoke** (DETAILS_CONFIRMED on drop-backend). A rerun takes H4's
  "change details" path, which the smoke also passes.

## What changed
- **`/claim`, `/claim/called`, `/claim/status` on the kit:** H4 with the typed or KYC name and the own number; H5; H6's
  timeline and photo switch; G7 and forfeited. Each claim opens on its own page (an UNCLAIMED claim past its deadline
  on H6).
- **The claim's writes:** one key per tap, reused after no answer for the same details and status; never navigating
  for a page the user left. The callback and the photo switch say when they don't land.
- **The mock's claim:** it takes the typed name in the contract's order; photo consent checks its body.
- **The claim on drop-backend in the smoke:** the seed's winner claims, with the key's replay and NAME_LOCKED.
- **V1's claim screen deleted;** `claim-view.ts` and `use-claim-writes.ts` kept and adapted.

## Contract requests
None.

## Follow-ups
- **A phone account's claim on drop-backend** in the smoke, once a seed gives a phone account an award (drop-backend).
- **The kit:**
  - a read-only look for TextField;
  - a V2 G7 (centred, an 88 px circle, a text-colour link);
  - the fields' heights against E1 (54 px).
- **If wanted:** H6's step dates as "Today · 8:15 PM" (the shared date line writes "Today, 8:15 PM").
- **The contracts sync to 0.13.18** (F31a's).
