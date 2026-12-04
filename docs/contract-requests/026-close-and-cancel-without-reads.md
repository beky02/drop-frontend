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
  `GET /drops/{dropId}/result` with their token. That is 10,000 private reads at the close.
- **The cancel.** The refund screen shows what came back (`refundedSantim`) and the balance now. `cancelled` says
  "Refetch GET /drops/{id}/me and the wallet", so each player reads both. That is 20,000 reads within seconds.

F75 (the architecture review for 10,000 players, `docs/tasks/F75/architecture-review.md` §4.3) wants both ends to
need no read: the public part of the result on the event itself, and the player's own part in a final private `you`.

## Proposed change
Additive only: new optional fields on `closed`, two new optional fields on `you`, and a new moment when a `you` is
sent. Nothing existing changes.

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
"winnerPhoneMask": {
  "type": ["string", "null"],
  "pattern": "^\\+251 [0-9]•• ••• •[0-9]{2}$",
  "description": "As DropResult.winnerPhoneMask: only if the winner opted in at the close"
},
"endedAt": { "$ref": "#/$defs/isoTime", "description": "As DropResult.endedAt (= closedAt for a close)" }
```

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

The `you` description gains one sentence:

> A final you follows `closed` and `cancelled` for each registered player still subscribed, with the drop's last seq,
> carrying `mine` (and after a cancel `refundedSantim`), with `balanceSantim` after any refund.

Example, the Galaxy A17 closing with Selam_42 winning:
- `closed`: `{ "type": "closed", "dropId": "…", "seq": 3412, "closedAt": "2026-12-04T20:18:29.835Z",
  "winnerHandle": "Selam_42", "totalBids": 3412, "finalHash": "…", "winningBid": { "seq": 3412, "handle": "Selam_42",
  "acceptedAt": "2026-12-04T20:13:29.835Z" }, "bidderCount": 640, "winnerBidsUsed": 9, "winnerSpentSantim": 16800,
  "winnerPhoneMask": null, "endedAt": "2026-12-04T20:18:29.835Z" }`;
- the final `you` for Meron_19: `{ "type": "you", …, "seq": 3412, "balanceSantim": 8500, "mine": { "won": false,
  "bidsUsed": 4, "spentSantim": 2800 } }`.

## Golden cases
None: no clock, fee or limit maths changes.

## Clients affected
The mini-app: the live room, the result, the refund. Not the admin console.

## Until it lands
Mini-app F75 (D1, R3):
- **The close:** the room shows its own end ("Drop ended", 0:00) for a random 0–10 s per player. Then the result
  screen makes its one `GET /drops/{dropId}/result`. The lost view also reads "How it was won"'s latest bids: public,
  token-less, so B31 shares the answer.
- **The cancel:** drop/me and the wallet are read after a random 0–10 s per player.

Once the fields are synced:
- the result renders from `closed` and the final `you`, with no read;
- the refund shows `refundedSantim` and the final `you`'s balance, with no read.
