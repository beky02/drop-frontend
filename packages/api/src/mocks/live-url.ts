// Where the browser mock's live tickets point (F05b): the local fake live server, e2e/fake-live-server.ts. Its own
// module so the server (plain Node, no MSW) and Playwright can import it without loading the mocks.
//
// The port is this checkout's (F20a, scripts/ports.mjs): apps/miniapp/next.config.ts inlines it as
// NEXT_PUBLIC_FAKE_LIVE_PORT, and `api-mode.mjs build` sets it too, so it is part of the build's cache key (turbo shares
// its cache between worktrees). Unset (Vitest, plain Node) it is the main checkout's 4175. Node code that needs the
// running server's port (Playwright, the fake server) reads scripts/ports.mjs instead.
const PORT = process.env.NEXT_PUBLIC_FAKE_LIVE_PORT || "4175";

/** The local fake live server's port (`e2e/fake-live-server.ts`, F05b) in this build: `pnpm dev` and Playwright start it. */
export const LOCAL_LIVE_PORT = Number(PORT);
/**
 * Where the browser mock's tickets point (F05b): the local fake live server. Plain `ws:` on loopback, which the live
 * client opens only in development and mock builds (`allowLoopbackWs`); a live build never contains it.
 */
// One string once the port is inlined: the live build check looks for it, and the mock build check needs it.
export const LOCAL_LIVE_URL = "ws://127.0.0.1:" + PORT + "/v1/live";
