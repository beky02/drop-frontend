# F30e report: Me on the real backend (sync contract 0.13.26)

## Review brief
- **Sync:** `contracts/` 0.13.25 → 0.13.26 (f66f06e): Me's four fields required, the preferences 403 its own.
- **Mock (`packages/api/src/mocks/areas/me`):** `GET /me` derives `pendingClaim` from the claims (waiting on the winner
  first, then the oldest won) and serves `handleChangeableAt` never in the past; `PATCH /me/preferences` checks the
  body (422) before the consent, and an opt-out only passes without it (plan D3, D4).
- **App:** the own mask only (`phoneMaskedOwn`: Me's card, the wallet; rule 9); the smart button by the claim's status
  and Me's badge only while it waits on the winner (D1, the PM's copy call pending); the rename sheet's 10-minute
  allowance for a phone clock behind the server's (D2); the tolerance of a Me without the four fields retired.
- **Risk:** rule 9 (the own mask), the claim's ranking, the rename sheet's clock; the locale tests now give the server
  its consent.
- **Not done:** B22e/B22f's fields.

## Tests proven
| test | what was broken |
|---|---|
| mock "Me on 0.13.26" (6) | the consent check dropped; the consent checked before the body; no waiting-on-winner first; the static `pendingClaim` (2 red) |
| me.test "a claim waiting on DROP reads as H6's step …" | the status lines dropped; the badge for every status |
| me.test "never the 2-digit mask …" (and the card) | the public mask on the card (2 red) |
| wallet.test "the own number's mask, never the 2-digit one" | the public mask in the wallet (3 red) |
| handle-sheet.test "allowed now is the time of the answer …" | no allowance for a phone clock behind (3 red) |
