// F57 AC 2 and F57b AC 2: a read goes to the server only when its answer may have changed. A return to the app after
// less than 30 s away reads nothing (F57b's return rule); after that, only the reads whose lifetime has run out
// (docs/tasks/F57b/plan.md): the bell's `/me` past 10 s, the drop lists past 60 s, `/me` and `/wallet` past 5 min,
// `/winners` past 10 min, and `/config` never on a return by itself. A screen mounted again within the lifetime (the
// tab bar) reads nothing either. On the app's own wiring: its QueryClient (the shared defaults and the return rule's
// focus listener), the shell's bell, the live store, the shared mock API under fake timers; the page hidden and shown
// as the browser does (`document.visibilityState` and its event).
import {
  BELL_RETURN_SPREAD_MS,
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
  setVisibility("visible");
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

/** Home's reads as a screen mounts them, under the shell's (the balance chip and the bell). */
function HomeLike({ api, session }: { api: ApiClient; session: Session }) {
  useShellAccount({ api, session });
  useQuery(configQuery(api));
  useQuery(walletQuery(api));
  useQuery(meQuery(api));
  useQuery(dropsQuery(api, "live"));
  useQuery(dropsQuery(api, "upcoming"));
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

/** The page hidden or shown, as the browser says it (TanStack and the return rule listen on `window`). */
function setVisibility(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  act(() => {
    window.dispatchEvent(new Event("visibilitychange"));
  });
}

/** Away from the app for `ms`, then back (the page hidden, then visible), and the bell's random wait out (F75b). */
async function awayFor(ms: number) {
  setVisibility("hidden");
  await run(ms);
  setVisibility("visible");
  await run(BELL_RETURN_SPREAD_MS);
}

describe("each read's lifetime and the return rule (F57 AC 2, F57b AC 2)", () => {
  it("a return after less than 30 s away reads nothing, whatever is past its lifetime (the bell's 10 s)", async () => {
    await open();
    const from = mock.log.length;
    await awayFor(20_000);
    expect(readsSince(from)).toEqual([]);
  });

  it("a return after 40 s reads only what is past its lifetime: the bell's /me, not the wallet, the lists, /winners or /config", async () => {
    await open();
    const from = mock.log.length;
    await awayFor(40_000);
    expect(readsSince(from)).toEqual(["GET /me"]);
  });

  it("past 60 s the drop lists too; past 5 min the wallet's; /me only the bell's; /config never on a return (once per app open, F75b), /winners at 10 min", async () => {
    await open();
    let from = mock.log.length;
    await awayFor(61_000);
    expect(readsSince(from)).toEqual(["GET /drops", "GET /drops", "GET /me"]);
    from = mock.log.length;
    await awayFor(301_000);
    expect(readsSince(from)).toEqual(["GET /drops", "GET /drops", "GET /me", "GET /wallet"]);
    from = mock.log.length;
    await awayFor(301_000); // over 10 min since /winners and /config were read
    expect(readsSince(from)).toEqual([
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
