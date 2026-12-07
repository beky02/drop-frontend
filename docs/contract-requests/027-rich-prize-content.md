---
status: synced # proposed → accepted → in-contract → synced; agreed 7 Dec 2026, in drop-backend's local main as 0.13.45 (B36, 90177a2, not pushed); synced by F90b 7 Dec 2026 (105b9815)
requested_by: F90b
contract_version: 0.13.44
---

# Rich prize content for the drop page and the business-kit page (B36)

## Why the frontend needs it
On 7 Dec 2026 the owner brought a new design for the drop page and the business-kit page. It is the "Mix" boards in
section 7 of their claude.ai design, copied to `docs/tasks/F90/design/V3DropDetailMix.dc.html`. The owner said "this
2, discuss with the backend PM".

F90 builds both pages on 0.13.44's data. These blocks have no data in 0.13.44, so F90 hides them:

| Block | Page | What it shows | Board lines |
|---|---|---|---|
| "About the prize" paragraph | both | the description | 113–114 |
| "Key facts" | both | 4 big tiles, a value and a label, e.g. "55"" / Screen, "8" / items in one prize | 115–118 |
| "Highlights" | product | up to 4 lines, a bold title and a line | 119–124 |
| "In the kit" rows | kit | each row's note ("Disc edition, 1 TB") and value ("ETB 136,000"); the rows add up to "Total value" | 95–102 |
| "Start your business" | kit | up to 3 ideas | 104–109 |
| "318 joined in the last hour" | both | in the "when" card | 67–69 |

Without them, a prize is just a name, photos, specs and three short facts. A business kit can't say what each item is
worth, or what business it starts.

## Proposed change
The shapes below were agreed with drop-backend's PM on 7 Dec 2026, for B36 and contract 0.13.45. All of it is
additive and optional: null, or `[]`, when absent. Every text field follows `name`'s text rules: no phone numbers, long
digit runs, emails, links, contact handles or control characters. The fields come in on `POST /admin/products` only
(products are add-only).

```yaml
Product:
  properties:
    description:
      type: [string, "null"]
      maxLength: 600
      description: >-
        "About the prize", both kinds. Plain text, one language like `name`. Line breaks are allowed (`\n` only,
        at most 3), the only exception to the one-line rule. Show as text, never as HTML or Markdown.
    keyFacts:
      type: array
      maxItems: 4
      items:
        type: object
        required: [value, label]
        additionalProperties: false
        properties:
          value: { type: string, minLength: 1, maxLength: 12, example: "55\"" }
          label: { type: string, minLength: 1, maxLength: 28, example: Screen }
      description: The drop page's key-fact tiles, both kinds, in the admin's order
    highlights:
      type: array
      maxItems: 4
      items:
        type: object
        required: [title, line]
        additionalProperties: false
        properties:
          title: { type: string, minLength: 1, maxLength: 40, example: 4K picture }
          line: { type: string, minLength: 1, maxLength: 120, example: "four times the detail of Full HD, with HDR for brighter colours." }
      description: PRODUCT only (a KIT with highlights is a 422 at admin create)
    businessIdeas:
      type: array
      maxItems: 3
      items: { type: string, minLength: 1, maxLength: 100, example: Charge per hour or per match. }
      description: KIT only, "Start your business" (a PRODUCT with them is a 422 at admin create)

    imagesSmall:
      type: array
      items: { type: string, format: uri, pattern: "^https://" }
      description: >-
        Every photo 160 px wide (WebP), for the drop page's thumbnails (B36 scope 11). Empty, or exactly as long as
        `images` (else a 422 at admin create), under the image rules and PRODUCT_IMAGE_HOSTS; its first entry equals
        `imageSmall`. Empty → the thumbnails use `images`.

KitItem:
  properties:
    note: { type: [string, "null"], maxLength: 80, example: "Disc edition, 1 TB" }
    valueSantim:
      type: [integer, "null"]
      example: 13600000
      description: >-
        The row's total (2 × PS5 = ETB 136,000), not a unit price. Either every item has one or none does. When all
        do, their sum equals the product's referencePriceSantim (else a 422 at admin create).
    imageSmall:
      type: [string, "null"]
      format: uri
      pattern: "^https://"
      description: The row's picture, under PRODUCT_IMAGE_HOSTS like every product image. Absent → the kit's category picture

DropDetail:
  properties:
    joinedLastHour:
      type: integer
      minimum: 0
      example: 318
      description: >-
        Registrations whose join time falls in the last 60 minutes, on the shared B31-cached answer (a few seconds
        stale). While `display.launchMode` is on, hide it below `minPlayersToShow`, like `registeredCount`.
```

**Two more agreed points (drop-backend's PM, B36 spec, 7 Dec):**
- **Spec order.** `specs` stays a key→value object, but the server keeps the admin's order and sends the keys in it. The
  contract gains one sentence saying so. Today Postgres jsonb reorders the keys. The app renders `specs` in the order it
  receives.
- **No item icon enum.** A kit row's picture is the item's `imageSmall` photo, else the kit's category picture.
- **Condition stays the enum.** The app's existing label is shown ("New"). The board's "sealed box" is sample prize
  text, and belongs in the description if the admin wants to say it.

There are no recent joiners' initials. They would come from other players' handles on a shared cached answer, and no
opt-in covers them (B31's reasoning for the phone mask). The board's avatars are dropped.

**Examples** (the owner's board samples):
- the LG 55" TV:
  - keyFacts `[{"55\"","Screen"},{"4K","HDR picture"},{"Smart","webOS · Wi-Fi"},{"3 HDMI","+ 2 USB"}]`;
  - four highlights;
- the Game zone kit:
  - items 2 × 43" Smart TV (ETB 76,000), 2 × PlayStation 5 (ETB 136,000) and 4 × DualSense controller
    (ETB 18,000), adding up to ETB 230,000;
  - businessIdeas "Open a game zone with 2 playing stations.", "Charge per hour or per match." and "Everything
    arrives together, in one delivery.";
- joinedLastHour 318.

## Golden cases
None. No clock, fee or limit maths changes.

## Clients affected
- Mini-app: the drop page (F90b).
- Admin: product create, when admin work resumes (paused until the owner's design).

## Until it lands
F90 hides each block above. Never a placeholder or a made-up value. After 0.13.45 is in drop-backend's main, F90b
syncs it (`pnpm contract:sync`, with the owner's OK) and fills the blocks in.

## The owner's answers (7 Dec 2026)
- **Language: "One language".** The admin writes each field once, like `name` and `items`. An additive `am` object
  can come later.
- **B36's place: "B36 prize content first",** before Telegram sign-in (B35).
- **The help card, later the same day:** "use dummy support telegram link for now". The placeholder is
  `https://t.me/drop_support_placeholder`, in our mock `/config` (F90) and in drop-backend's `SUPPORT_CHAT_URL` (local
  and staging). **Swap it for DROP's real support link before real users.**
- **The help card, first answer:** the owner will give the support Telegram link, which goes in drop-backend's `SUPPORT_CHAT_URL`
  (a Render setting). The card stays hidden while `config.support.chatUrl` is null.
