---
status: synced # proposed → accepted → in-contract → synced · 0.13.0: https share page (B23); 0.13.14: the share page /d/{code} (B23e, drop-backend 2a0e1bf), F31 syncs it; synced with 0.13.14 by F37 (aa17b22)
requested_by: F04b
contract_version: 0.4.0
---

# `GET /drops/{dropId}/share`: say which schemes `url` may use

## Why the frontend needs it
A3's Share hands the answer's `url` to the Web Share API or copies it to the clipboard as "the drop's link". The
contract says only `url: { type: string, format: uri }` and that "the deep link format is configurable until telebirr
confirms it", so a misconfigured setting could make the app pass on a `javascript:` or `data:` URL as if it were a link
(F04b security review SEC1). The mini-app now shares only `https:` links and shows "We couldn't share this drop"
otherwise. If drop-backend configures a telebirr-scheme deep link instead, every Share would fail.

## Proposed change
Additive, a description (and a pattern if you like) on the 200 body:

```yaml
                  url:
                    type: string
                    format: uri
                    pattern: "^https://"
                    description: >-
                      https only: an https page that opens the drop in the mini-app (it may hand over to telebirr's deep
                      link itself). If telebirr's own scheme is ever needed here, name it in this description first.
```

Or, if a telebirr scheme is planned, name it (e.g. `telebirr://…`) so the client can allow exactly that one.

## Golden cases
None.

## Clients affected
Mini-app: A3 Share (F04b, `apps/miniapp/src/features/drop/use-share.ts`).

## Until it lands
Only `https:` is shared or copied; anything else shows the share-failed toast.
