// Where the browser mock's live tickets point (F05b): the local fake live server, e2e/fake-live-server.ts. Its own
// module so the server (plain Node, no MSW) and Playwright can import it without loading the mocks.

/** The local fake live server's port (`e2e/fake-live-server.ts`, F05b): `pnpm dev` and Playwright start it. */
export const LOCAL_LIVE_PORT = 4175;
/**
 * Where the browser mock's tickets point (F05b): the local fake live server. Plain `ws:` on loopback, which the live
 * client opens only in development and mock builds (`allowLoopbackWs`); a live build never contains it.
 */
export const LOCAL_LIVE_URL = "ws://127.0.0.1:4175/v1/live"; // one literal: the live build check looks for it
