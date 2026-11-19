# @drop/telebirr

Wrapper around the telebirr mini-app JS bridge — `getAuthCode()`, `pay(payload)`, `close()`, `isInTelebirr()` — plus a browser mock for development and tests.

**Built in:** F02.

**Rules:** The `pay()` payload always comes from the server's top-up order; the client never builds it.
