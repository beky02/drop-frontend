---
status: accepted # proposed → accepted → in-contract → synced · shape agreed (DropResult.mine.realityCheck) but parked with safer play (O20, P5)
requested_by: F06i # was F06c; F7 moved to F06i at its plan gate, 25 Nov 2026
contract_version: 0.10.0
---

# Say when to show the reality check, and how much was spent

## Why the frontend needs it
F7, the reality-check sheet, shows in the live room and on results (design-spec §4: "You've spent ETB 130 over the
last 3 drops without a win. Take a break?"). PRD §7 sets the rule: after every 3 drops lost in a row where the user
spent more than ETB 100.

Contract 0.10.0 has nothing for it (still true of 0.12.1 here and 0.12.2 in drop-backend, 25 Nov 2026). `DropResult.mine` has one drop's `won` and `spentSantim`, and `Me` has none.
The client could count lost drops from its own history, but that would be the client applying a responsible-play
rule: it can't see drops played on another phone, after a reload or before the app was installed. "Every 3 drops"
also needs a memory of which streaks were already shown. The server owns this rule, as it owns limits and breaks.

Without it, F7 is never shown.

## Proposed change
Additive: one optional, nullable object, on the two places F7 shows.

```yaml
components:
  schemas:
    RealityCheck:
      type: object
      description: >-
        Present while the reality check is due for the caller (PRD §7: 3 drops lost in a row with more than
        ETB 100 spent across them). The server decides when it is due and when it stops being due.
      required: [lostDrops, spentSantim]
      properties:
        lostDrops: { type: integer, minimum: 1, example: 3, description: The streak of lost drops it covers }
        spentSantim: { type: integer, example: 13000, description: "Spent across those drops, entry fees included" }

    DropResult:
      properties:
        mine:
          properties:
            realityCheck:
              oneOf: [{ $ref: "#/components/schemas/RealityCheck" }, { type: "null" }]

    Me:
      properties:
        realityCheck:
          oneOf: [{ $ref: "#/components/schemas/RealityCheck" }, { type: "null" }]
```

Example, `GET /drops/{dropId}/result` for Selam_42 after a third lost drop:

```json
{ "mine": { "won": false, "bidsUsed": 6, "spentSantim": 4800,
            "realityCheck": { "lostDrops": 3, "spentSantim": 13000 } } }
```

Questions for drop-backend:
1. **When does it stop being due?** Either a new endpoint the client calls when the user answers the sheet
   (`POST /me/reality-check`, 204, idempotent), or the server clears it on its own (at the next join, or after it was
   sent once). The client needs one documented rule; it must not decide this itself.
2. **The live room:** should the WS `you` payload carry the same object, so F7 can show between drops without a
   `GET /me`? Or is F7 in the live room only shown once the room ends? Design-spec says "sheet in live/result".
3. Should "entry fees included" hold for `spentSantim`? PRD §7 says "spent", which the frontend reads as everything
   the user paid in those drops.

## Golden cases
None. The rule is the server's, and the client only shows what it's given.

## Clients affected
Mini-app (F06i, split from F06c on 25 Nov 2026: F7 in the live room and on results; F08's D2 result). Admin: none.

## Until it lands
F7 isn't shown. No MSW handler or fixture returns `realityCheck` until the contract defines it.
