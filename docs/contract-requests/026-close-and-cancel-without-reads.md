---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F75
contract_version: 0.13.38
---

# The close and the cancel without a REST read, at 10,000 players

## Why the frontend needs it
At the end of a drop, every player in it learns the end in the same second, from the socket (`closed` or
`cancelled`). What they see next still needs a REST read per player:
- **The close.** The result screen (G4) shows:
  - the winner's card: the handle, their phone mask if they opted in, their bids and spend;
  - "How it was won": the winning bid and its time;
  - the bidder count;
  - the player's own part ("Your result": their bids and spend, `mine`).
  `closed` carries only `winnerHandle`, `totalBids`, `closedAt` and `finalHash`, so each player reads
  `GET /drops/{dropId}/result` with their token. That is 10,000 private reads at the close. The lost view also reads
  `GET /drops/{dropId}/bids?order=desc&limit=3` for "How it was won": the bid before the winning one, with its
  `bidNumber`. The socket's bid rows don't carry a bid number. The table below lists every result field the page
  shows and where each would come from.
- **The cancel.** The refund screen shows what came back (`refundedSantim`) and the balance now. `cancelled` says
  "Refetch GET /drops/{id}/me and the wallet", so each player reads both. That is 20,000 reads within seconds.

F75 (the architecture review for 10,000 players, `docs/tasks/F75/architecture-review.md` §4.3) wants both ends to
need no read: the public part of the result on the event itself, and the player's own part in a final private `you`.

## Proposed change
Additive only: new optional fields on `closed`, two new optional fields on `you`, a new moment when a `you` is sent,
and the wording of `cancelled`'s refetch line. Nothing existing changes shape.

`ws-events.schema.json`, `$defs.closed.properties` (all optional, the same values `GET /drops/{dropId}/result` gives for
the drop at that moment):

```json
"winningBid": {
  "type": ["object", "null"],
  "description": "The drop's last bid, as DropResult.winningBid; null without a winner",
  "required": ["seq", "handle", "acceptedAt"],
  "additionalProperties": false,
  "properties": {
    "seq": { "type": "integer", "minimum": 1 },
    "handle": { "type": "string" },
    "acceptedAt": { "$ref": "#/$defs/isoTime" }
  }
},
"bidderCount": { "type": "integer", "minimum": 0, "description": "As DropResult.bidderCount" },
"winnerBidsUsed": { "type": ["integer", "null"], "minimum": 1, "maximum": 10, "description": "As DropResult.winnerBidsUsed" },
"winnerSpentSantim": { "type": ["integer", "null"], "minimum": 0, "description": "As DropResult.winnerSpentSantim" },
"lastBids": {
  "type": "array",
  "maxItems": 3,
  "description": "The drop's last accepted bids, newest first, as GET /drops/{dropId}/bids?order=desc&limit=3 answers (PublicBid)",
  "items": {
    "type": "object",
    "required": ["seq", "handle", "bidNumber", "acceptedAt"],
    "properties": {
      "seq": { "type": "integer", "minimum": 1 },
      "handle": { "type": "string" },
      "bidNumber": { "type": "integer", "minimum": 1, "maximum": 10 },
      "acceptedAt": { "$ref": "#/$defs/isoTime" }
    }
  }
}
```

(`closedAt` already gives the result's `endedAt` for a close, so no new field is needed for it.)

**No phone mask on `closed`** (drop-backend's privacy point, 5 Dec): `closed` is one public broadcast to every socket,
room and lobby alike, and it can't be taken back. A mask shows only while its owner opts in, and B31 made every answer
carrying one `no-store`, so an opt-out hides it at once. The winner's mask stays on `GET /drops/{dropId}/result`, and
`lastBids` rows carry none.

`ws-events.schema.json`, `$defs.you.properties` (optional; only on the final `you`):

```json
"mine": {
  "type": ["object", "null"],
  "description": "Only on the final you after closed or cancelled: the caller's part, as DropResult.mine",
  "required": ["won", "bidsUsed", "spentSantim"],
  "additionalProperties": false,
  "properties": {
    "won": { "type": "boolean" },
    "bidsUsed": { "type": "integer", "minimum": 0, "maximum": 10 },
    "spentSantim": { "type": "integer", "minimum": 0 }
  }
},
"refundedSantim": {
  "type": ["integer", "null"],
  "minimum": 0,
  "description": "Only on the final you after cancelled: what came back to the caller's balance, as DropResult.refundedSantim"
}
```

The `you` description gains two sentences. Its "for a drop they are registered in" becomes "for a drop they are (or,
for the final you, were) registered in":

> A final you follows `closed` and `cancelled` for every player registered in the drop when it ended who is still
> subscribed, with the drop's last seq, carrying `mine` (and after a cancel `refundedSantim`) and `balanceSantim` after
> any refund. After `cancelled`, its state fields equal GET /drops/{id}/me after the refund (not registered, zero
> counts), while `mine` stays gross and `refundedSantim` says what came back.

`$defs.cancelled.description`: "Refetch GET /drops/{id}/me and the wallet." becomes:

> A final you follows with the caller's refund (`refundedSantim`) and balance. Refetch GET /drops/{id}/me and the wallet
> only if it doesn't come.

Example, the Galaxy A17 closing with Selam_42 winning:
- `closed`: `{ "type": "closed", "dropId": "…", "seq": 3412, "closedAt": "2026-12-04T20:18:29.835Z",
  "winnerHandle": "Selam_42", "totalBids": 3412, "finalHash": "…", "winningBid": { "seq": 3412, "handle": "Selam_42",
  "acceptedAt": "2026-12-04T20:13:29.835Z" }, "bidderCount": 640, "winnerBidsUsed": 9, "winnerSpentSantim": 12800,
  "lastBids": [{ "seq": 3412, "handle": "Selam_42", "bidNumber": 9, "acceptedAt": "2026-12-04T20:13:29.835Z" },
  { "seq": 3411, "handle": "Meron_19", "bidNumber": 4, "acceptedAt": "2026-12-04T20:13:21.102Z" }] }` (9 bids on the default ladder: ETB 10 entry + ETB 118 in fees =
  ETB 128);
- the final `you` for Meron_19: `{ "type": "you", …, "seq": 3412, "balanceSantim": 8500, "mine": { "won": false,
  "bidsUsed": 4, "spentSantim": 2800 } }`.

## What the result page needs, field by field
Every field of `GET /drops/{dropId}/result` (DropResult) the result screen (G4) and its parts read, and where it would
come from once this lands:

| DropResult field | what shows it | from |
|---|---|---|
| `status` | which view (won, lost, no winner, cancelled) | `closed` (`winnerHandle` null → NO_WINNER, else AWARDED); `cancelled` |
| `winnerHandle` | the lost view's "won" line, the share card | `closed.winnerHandle` (already there) |
| `totalBids` | the share card, "Your result" | `closed.totalBids` (already there) |
| `closedAt`, `endedAt` | the hero's "ended" line, How it was won's quiet seconds | `closed.closedAt` (already there) |
| `winningBid` (`seq`, `handle`, `acceptedAt`) | How it was won | `closed.winningBid` (new) |
| `winnerBidsUsed` | How it was won, the share card | `closed.winnerBidsUsed` (new) |
| `winnerSpentSantim` | the share card | `closed.winnerSpentSantim` (new) |
| `bidderCount` | the share card | `closed.bidderCount` (new) |
| the latest bids' runner-up (`bidNumber`, `handle`, `acceptedAt`) | How it was won's "bid N" row | `closed.lastBids` (new; today a second, token-less read) |
| `winnerPhoneMask` | the share card, only if the winner opted in | stays on `GET /drops/{dropId}/result` (no mask on a broadcast): the page's one public read |
| `mine.won` | won vs lost | the final `you`'s `mine` (new) |
| `mine.bidsUsed`, `mine.spentSantim` | "Your result" (bids, spent) | the final `you`'s `mine` (new) |
| `refundedSantim` | the cancel's "ETB … is back in your balance" | the final `you`'s `refundedSantim` after `cancelled` (new) |
| `cancelReason` | the cancel's reason line | `cancelled.reason` (already there) |
| `dropId`, `code` | links | the page's own |

So once this lands, a loser's close needs no private read: everything but the winner's opt-in mask comes on the
socket, and that mask comes from the one token-less (B31-shared) read. A winner's claim screens read as before.

## Golden cases
None: no clock, fee or limit maths changes.

## Clients affected
The mini-app: the live room, the result, the refund. Not the admin console.

## Until it lands
Mini-app F75 (D1, D2, R3):
- **The close:** the room shows its own end ("Drop ended", 0:00) for a random 0–10 s per player. Then the result
  screen makes its one `GET /drops/{dropId}/result`. The lost view also reads "How it was won"'s latest bids: public,
  token-less, so B31 shares the answer. `lastBids` removes that read.
- **The cancel:** drop/me and the wallet are read after a random 0–10 s per player.

Once the fields are synced:
- the result renders from `closed` and the final `you`, with no read;
- the refund shows `refundedSantim` and the final `you`'s balance, with no read.
