// F57 AC 2: a read goes to the server only when its answer may have changed. A return to the app within a read's
// lifetime reads nothing; past it, only the reads whose lifetime has run out (docs/tasks/F57/plan.md, the refresh
// policy): `/wallet` and the bell's `/me` after 10 s, the drop lists after 30 s, `/config` and `/winners` after 60 s.
// A screen mounted again within the lifetime (the tab bar) reads nothing either. On the app's own wiring: its
// QueryClient (the shared defaults), the shell's bell, the live store, the shared mock API under fake timers.
import {
  configQuery,
  dropsQuery,
  meQuery,
  walletQuery,
  winnersQuery,
  type ApiClient,
} from "@drop/api";
import { createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { focusManager, useQuery } from "@tanstack/react-query";
import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "./session";
import { PAGE_MESSAGES } from "./page-messages";
import { useShellAccount } from "../shell/use-shell-data";
import { renderLiveRoom } from "../test/live-room";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

let fake: FakeLive;
let mock: ReturnType<typeof createMockApi>;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** The GETs since `from`, by operation. */
const readsSince = (from: number) =>
  mock.log
    .slice(from)
    .map((entry) => entry.op)
    .filter((op) => op.startsWith("GET "))
    .sort();

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 11, 3, 9, 0, 0));
  fake = createFakeLive();
  mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
});
afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

/** Home's reads as a screen mounts them, under the shell's (the balance chip and the bell). */
function HomeLike({ api, session }: { api: ApiClient; session: Session }) {
  useShellAccount({ api, session });
  useQuery(configQuery(api));
  useQuery(walletQuery(api));
  useQuery(meQuery(api));
  useQuery(dropsQuery(api, "live", true));
  useQuery(dropsQuery(api, "upcoming", true));
  useQuery(winnersQuery(api));
  return <p>home</p>;
}

async function open() {
  const app = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.home,
    route: (deps) => <HomeLike api={deps.api} session={deps.session} />,
  });
  await run(300);
  return app;
}

/** Away from the app for `ms`, then back (the page hidden, then visible). */
async function awayFor(ms: number) {
  act(() => focusManager.setFocused(false));
  await run(ms);
  act(() => focusManager.setFocused(true));
  await run(300);
}

describe("each read's lifetime (F57 AC 2)", () => {
  it("a return within the lifetime reads nothing", async () => {
    await open();
    const from = mock.log.length;
    await awayFor(5_000);
    expect(readsSince(from)).toEqual([]);
  });

  it("past it, only the stale reads: after 20 s the wallet and the bell's /me, not the lists, /winners or /config", async () => {
    await open();
    const from = mock.log.length;
    await awayFor(20_000);
    expect(readsSince(from)).toEqual(["GET /me", "GET /wallet"]);
  });

  it("past 30 s the drop lists too; past 60 s /config and /winners as well", async () => {
    await open();
    let from = mock.log.length;
    await awayFor(31_000);
    expect(readsSince(from)).toEqual(["GET /drops", "GET /drops", "GET /me", "GET /wallet"]);
    from = mock.log.length;
    await awayFor(61_000);
    expect(readsSince(from)).toEqual([
      "GET /config",
      "GET /drops",
      "GET /drops",
      "GET /me",
      "GET /wallet",
      "GET /winners",
    ]);
  });

  it("a screen mounted again within the lifetime (the tab bar) reads nothing", async () => {
    const app = await open();
    const from = mock.log.length;
    await run(5_000);
    app.remount();
    await run(300);
    expect(readsSince(from)).toEqual([]);
  });
});
