// Where the browser mock's live tickets point (F05b): the local fake live server, e2e/fake-live-server.ts. Its own
// module so the server (plain Node, no MSW) and Playwright can import it without loading the mocks.
//
// The port is this checkout's (F20a, scripts/ports.mjs): apps/miniapp/next.config.ts inlines it as
// NEXT_PUBLIC_FAKE_LIVE_PORT, and `api-mode.mjs build` sets it too, so it is part of the build's cache key (turbo shares
// its cache between worktrees). Unset (Vitest, plain Node) it is the main checkout's 4175. Node code that needs the
// running server's port (Playwright, the fake server) reads scripts/ports.mjs instead.
//
// Each export reads the variable itself, with no shared constant: the minifier then folds the URL into one literal
// (`"ws://127.0.0.1:" + "4175" + "/v1/live"`). Through a shared `const` it kept the pieces apart, and the live build's
// check, which looks for `127.0.0.1:<port>`, would miss it (the mock build's check fails without the literal).

/** The local fake live server's port (`e2e/fake-live-server.ts`, F05b) in this build: `pnpm dev` and Playwright start it. */
export const LOCAL_LIVE_PORT = Number(process.env.NEXT_PUBLIC_FAKE_LIVE_PORT || "4175");
/**
 * Where the browser mock's tickets point (F05b): the local fake live server. Plain `ws:` on loopback, which the live
 * client opens only in development and mock builds (`allowLoopbackWs`); a live build never contains it.
 */
export const LOCAL_LIVE_URL =
  "ws://127.0.0.1:" + (process.env.NEXT_PUBLIC_FAKE_LIVE_PORT || "4175") + "/v1/live";
