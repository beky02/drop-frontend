---
status: synced # proposed → accepted → in-contract → synced; 0.13.38 (drop-backend B31a, merged 5810133, 4 Dec 2026); synced by F71 (an event's own fields win over a re-read in the drop's cache)
requested_by: F64
contract_version: 0.13.35
---

# A drop's shared copy is dropped the moment an admin changes it

0.13.35 (B31, our request 024) shares the anonymous answers of the drop reads for up to N seconds (5 for the lists, a
drop and by-code). The PM chose to keep that window (3 Dec 2026, option (a)) and to ask for one guarantee: an admin's
change to a drop is never hidden behind a shared copy made before it.

## Why the frontend needs it

**Detail (A3, V2Detail) opened just after a move.** F64 sends `GET /drops/by-code/{code}` and `GET /drops/{dropId}`
without the token, so drop-backend can share them. The real-backend smoke (3 Dec 2026, F54's step) caught this:
- the waiting room had read the drop by its code before two admins postponed it;
- Detail, opened a few seconds after the move, got that shared copy: the old start, no `postponedFromStartAt`, so no
  "Moved to … your entry carries over" note.

The app keeps a drop's answer for 10 minutes (it changes through the socket on the drop's own screens). Detail follows
a scheduled drop lifecycle-only, and its socket sends no event for a move made before it subscribed. So **a Detail
opened within those 5 s keeps the old start for up to 10 minutes**: a player may plan around a start that has moved.
The waiting room is right, because it follows the drop's socket.

The same holds for the other admin changes the shared answers carry:
- a cancel (status CANCELLED, joining closed);
- a publish (the drop appearing in a list);
- a pause or resume (`status`, `joinOpen`);
- a start or close (status, `deadlineAt`).

The lists can show a card with the old start, or still offer a Join (the server refuses it, nothing is charged).

## Proposed change

`openapi.yaml`, the `Cache-Control` rule's shared-reads paragraph (info.description), one sentence after "the server
keeps it for N seconds itself, and a shared cache may too.":

```yaml
        An admin's change to a drop (publish, postpone, cancel, pause, resume, start, close) drops the server's own
        shared copies that hold it (`GET /drops/{dropId}`, its `GET /drops/by-code/{code}` and every `GET /drops`
        page) at once, so no read after the change is answered from a copy made before it. A cache outside the server
        (a CDN) may still serve one for up to N seconds.
```

No schema, path or status change: the same answers, just never older than the last admin change on the server's own
copies. If a CDN is added later, a purge on the same changes would keep the guarantee; that is the owner's and
drop-backend's call.

## Golden cases

None.

## Clients affected

Mini-app (Detail, Home, Drops, You're in, the waiting room's first read). The admin app reads with its admin token
(never shared).

## Until it lands

- The app shows what the server answers. A Detail opened within 5 s of an admin change may keep the old values for
  its 10-minute lifetime, unless the drop's socket says otherwise (a later event, the waiting room, the room).
- The real-backend smoke reads the screens past the shared age (6 s after the move, F64), with a comment pointing
  here.
- No client workaround that re-reads every Detail would cost the call budget the owner asked for.
