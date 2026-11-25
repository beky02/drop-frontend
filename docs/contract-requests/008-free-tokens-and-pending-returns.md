---
status: withdrawn # proposed → accepted → in-contract → synced · moot: returns removed in 0.8.0, free tokens in 018 (audit 25 Nov 2026)
requested_by: F01c
contract_version: 0.1.0
---

# Free-token bids with no token left, and the wallet while a return is pending

> **Obsolete (24 Nov 2026):** the free-token half is moot (paid bids only, ADR-F09, request 018) and contract 0.8.0
> removed returns. Kept as history.

## Why the frontend needs it
Two money answers the contract leaves open, which F01c's mocks had to pick a reading for (CLAUDE.md: don't
invent money rules):

1. **A bid with `useFreeToken: true` when no token is left.** `BidRequest.useFreeToken` has no description, and
   the PRD only says a token "replaces the fee" (§4.2) and asks "Use free bids first?" (§6). Is the bid refused
   (which code?) or paid from the balance? On an accepted token bid, is `BidAccepted.feeSantim` the ladder fee
   or 0, and does `MyDropState.spentSantim` ("entry + bids") include it? Screens: C1 first-bid sheet, the bid
   button (F06), the spend bar ("Spent ETB x / 168"). A button labelled "Free" from a cached token count could
   otherwise charge ETB 10.
2. **What a pending return does to the wallet.** `POST /wallet/returns` answers `202 PENDING`, "processed within
   24 h". Is the balance debited at acceptance (a `RETURN_TO_TELEBIRR_DEBIT` row, with `RETURN_REVERSAL` if it
   fails) or when it is processed? What do `balanceSantim` and `refundableSantim` show meanwhile? Without it, a
   second return of the same money can't be told apart from a valid one. Screens: F1 wallet and the return confirm
   sheet (F10). The design copy also has no ledger label for a return or a refund (design gap, not a contract
   question).

## Proposed change
`openapi.yaml`, in the contract's style (please correct to what the backend does):

```yaml
    BidRequest:
      properties:
        useFreeToken:
          type: boolean
          description: Pay this bid with a free token. With none left the bid is refused with 409 NO_FREE_TOKEN
            (or: paid from the balance). The fee shown is the ladder fee either way.
    BidAccepted:
      properties:
        feeSantim: { type: integer, description: The ladder fee of this bid number; 0 is charged when paidWith = FREE_TOKEN }
    MyDropState:
      properties:
        spentSantim: { type: integer, description: Money paid — entry + bids paid from the balance (free-token bids excluded) }
  /wallet/returns:
    post:
      responses:
        "202":
          description: Accepted. The amount is debited now (RETURN_TO_TELEBIRR_DEBIT) and reversed (RETURN_REVERSAL)
            if telebirr refuses it; refundableSantim drops at once.
```

plus `NO_FREE_TOKEN` in `ErrorCode` if a refusal is the answer.

## Golden cases
None (unless the refund allocation changes with pending returns: `refund_alloc_cases.csv`).

## Clients affected
Mini-app (F06 bid, F10 wallet and return).

## Until it lands
F01c's mocks: a token bid with no token left is paid from the balance (`paidWith: BALANCE`); an accepted token bid
reports the ladder fee in `feeSantim` with `paidWith: FREE_TOKEN` and doesn't add to `spentSantim`; a pending
return leaves the balance as it is but holds its amount out of `refundableSantim`, so returning the same money
twice is refused (`INSUFFICIENT_REFUNDABLE`). Screens read what was charged from `paidWith` and
`balanceAfterSantim` (never from `feeSantim`), and refetch the wallet after a return instead of computing it.
