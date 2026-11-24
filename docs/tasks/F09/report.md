# F09 — report: the claim flow (E1–E3, G7)

Branch `task/F09-claim`.

## Tests proven

Each new test was seen failing against the behaviour it guards (broken once, then restored from a copy).

| Test | Broken to see it fail |
| --- | --- |
| `phone.test.ts` › normalizeMsisdn refuses "0812345678", "0112345678", "091234567" | `[79]` widened to `[0-9]` (3 fail) |
| `States.test.tsx` › G7 "no number (null…)" / "an empty string" reads the copy that names no number | written before the change: both failed on the old `looksMasked` |
| `claim-view.test.ts` › maps every claim status to its screen and step: CALLBACK_REQUESTED | CALLBACK_REQUESTED mapped to E3 |
| `claim.test.tsx` › E1 shows the KYC name as text, never a field, and sends only the contact phone | the name rendered as an `<input>`; separately, `recipientName` added to the body |
| `claim.test.tsx` › asks again every 30 s while on the page and follows the new status | `refetchInterval: false` |
| `claim.test.tsx` › stops asking once DELIVERED | DELIVERED left out of the final statuses |
| `claim.test.tsx` › after no answer, the next tap of the same number sends the same key; another number a new one | a new key on every tap; separately, the open key reused for another number; separately, the key cleared on an unknown outcome |
| `claim.test.tsx` › a lost answer is resent with the same key; a new number gets a new key | `retry: false` |
| `claim.test.tsx` › shows the called number masked, not the telebirr one | G7 bound to the telebirr mask (`•42`) |
| `claim.test.tsx` › stays busy until the re-read lands | `onSuccess` fires the re-read without returning it |
| `claim.test.tsx` › 409 re-reads the claim and shows where it stands | no re-read on INVALID_STATE |
| `claim.test.tsx` › 403 reads as not the winner, never as not found | the FORBIDDEN check removed (generic error) |
| `claim.test.tsx` › Call me again sends one callback and shows E2 (focus on the new title) | the title's focus removed |
| `claim.test.tsx` › a 422 from the server shows the same field error | the server's VALIDATION not shown on the field |
| `claim.test.tsx` › E3 for CALLING / DELIVERY_AGREED / OUT_FOR_DELIVERY (no number on E3) | the contact phone printed on E3 (3 fail) |
