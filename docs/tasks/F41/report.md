# F41 — report (links by code only, and one busy-retry helper)

## Review brief
- **One resend rule** (`packages/api/src/retry.ts`): `resendKeyedWrite` (once, the same key, after no answer, a short
  429 or the busy 503 `INTERNAL` + `Retry-After`) and `resendAfterWait` (the 429 and busy 503 part only, for writes whose
  lost answer is the user's to resend), with `keyedWriteResendDelayMs`. Callers: the join and support cases
  (`resendKeyedWrite`), limits and breaks (`resendAfterWait`), the claim and Call me again (`resendKeyedWrite`: new, they
  didn't resend a busy answer), and — after F30e — preferences (`resendAfterWait`, new) and the rename
  (`resendKeyedWrite`). Their local copies go. Verify, sign-up, the bid and the consent keep their own rules.
- **Links by code only** (`apps/miniapp/src/lib/links.ts`): `dropHref` builds `?code=` only (`null` without one); the
  id-only callers pass the drop's code. `lib/use-drop-id.ts`: an old shared `?id=` link reads the drop and replaces the URL
  with the same page by its `?code=` (other params kept); no such drop is not found; offline is the lookup error.
- **e2e:** every URL by `?code=` (`e2e/codes.ts` reads the mock's own codes); a grep test; an old-link e2e.
- **Risk:** money (the claim's and the join's resends: one, the same key); security (the old-link redirect's URL is the
  path and the API's code only); lane B's `features/me` (three call sites, after F30e).

## Tests proven
| test | what was broken |
|---|---|
| `retry.test.ts` "resendKeyedWrite / keyedWriteResendDelayMs (F41)" | red before (not a function); red with the one-resend bound removed |
| `use-join.test.tsx` "a busy 503 is sent again once…", `limits.test.tsx` "PUT /me/limits / POST /me/break answered 503…", `help.test.tsx` "503 INTERNAL + Retry-After (the busy key, 0.13.22)…" | each red with the helper's busy check removed (they guard the shared rule) |
| `claim.test.tsx` "a busy 503 goes again once after its Retry-After, with the same key, and lands (F41)" | red before (one request) |
| `links.test.ts` "makes no link without a code, never one by id" | red before (an id link) |
| `use-drop-id.test.ts` "an old ?id= link: …the same page by its ?code=", "…to no drop: not found", "…while offline: the lookup's offline error" | red before (the id kind, no replace) |
| `links.test.ts` "no in-app link or e2e URL builds ?id=" | red with one e2e `?id=` URL put back |
