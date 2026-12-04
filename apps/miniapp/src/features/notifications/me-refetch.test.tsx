// F32a AC 3, F64: the bell follows the server without a socket. The shell's `/me` reader (`useShellAccount`, the one
// that shows `unreadNotifications`; `meBellRefetch`) reads it again on a return to the app once its copy is 10 s old
// (F57) and after the user's own actions, never on an interval (0.13.35, B31), and never while signed out. A read call
// invalidates `/me` too: notifications.test.tsx proves it for a row's tap and for Mark all read.
import { ME_FOCUS_STALE_MS, meQuery, queryKeys, type ApiClient } from "@drop/api";
import { createMockApi } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { focusManager, useQuery } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "../../lib/session";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useShellAccount } from "../../shell/use-shell-data";
import { renderLiveRoom } from "../../test/live-room";

/** A minute: the bell's old poll (before 0.13.35's B31), as a span of time the tests wait through. */
const MINUTE = 60_000;

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

let fake: FakeLive;
let mock: ReturnType<typeof createMockApi>;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const meReads = () => mock.log.filter((entry) => entry.op === "GET /me").length;

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
});
afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

/** The shell's account line, as the AppHeader reads it; or, on a page without the bell, a page's own `/me` reader. */
function Probe({ api, session, bell }: { api: ApiClient; session: Session; bell: boolean }) {
  return bell ? <Bell api={api} session={session} /> : <PlainReader api={api} />;
}
function Bell({ api, session }: { api: ApiClient; session: Session }) {
  const { unread } = useShellAccount({ api, session });
  return <p>bell {String(unread)}</p>;
}
/** A page's own `/me` reader (the live room's, Home's, LocaleSync's): `meQuery` as it is. */
function PlainReader({ api }: { api: ApiClient }) {
  const { data } = useQuery({ ...meQuery(api) });
  return <p>reader {String(data?.unreadNotifications)}</p>;
}

async function open({ signedIn = true, bell = true } = {}) {
  const app = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.notifications,
    ...(signedIn
      ? {}
      : { bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }) }),
    route: (deps) => <Probe api={deps.api} session={deps.session} bell={bell} />,
  });
  await run(300);
  return app;
}

describe("the bell's refetch (F32a AC 3)", () => {
  it("never reads /me on an interval (0.13.35, B31: on return and after the user's own actions); a read call reads it, and the count is the server's (F64)", async () => {
    const app = await open();
    expect(screen.getByText("bell 2")).toBeInTheDocument();
    const before = meReads();
    mock.db.notifications.find((notice) => notice.readAt === null)!.readAt =
      new Date().toISOString();
    await run(3 * MINUTE); // visible, the tab open: nothing polls
    expect(meReads()).toBe(before);
    expect(screen.getByText("bell 2")).toBeInTheDocument();
    // The user's own action (a read call invalidates /me, as use-mark-read does): read now, the server's count.
    await act(() => app.client.invalidateQueries({ queryKey: queryKeys.me }));
    await run(300);
    expect(meReads()).toBe(before + 1);
    expect(screen.getByText("bell 1")).toBeInTheDocument();
  });

  it("reads it again on a return to the app once its copy is 10 s old; a return within that reads nothing (F57)", async () => {
    await open();
    const before = meReads();
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await run(300);
    expect(meReads()).toBe(before); // a copy under 10 s old is the answer a focus read would bring
    act(() => focusManager.setFocused(false));
    await run(ME_FOCUS_STALE_MS);
    act(() => focusManager.setFocused(true));
    await run(300);
    expect(meReads()).toBe(before + 1);
  });

  it("the bell's count changing marks the inbox stale and reads the wallet again: a refund or a demo credit comes with a notice (F57b, review M1)", async () => {
    const app = await open();
    app.client.setQueryData(queryKeys.notifications("all"), { cached: true });
    const walletReads = () => mock.log.filter((entry) => entry.op === "GET /wallet").length;
    const before = walletReads();
    mock.db.notifications.find((notice) => notice.readAt === null)!.readAt =
      new Date().toISOString();
    act(() => focusManager.setFocused(false));
    await run(ME_FOCUS_STALE_MS);
    act(() => focusManager.setFocused(true)); // a return reads the new count
    await run(300);
    expect(screen.getByText("bell 1")).toBeInTheDocument();
    expect(app.client.getQueryState(queryKeys.notifications("all"))?.isInvalidated).toBe(true);
    expect(walletReads()).toBe(before + 1); // the header's balance, read again (its 5 min aside)
  });

  it("back on a tab after bids, the wallet is read once, not again when the same /me's count moves (F75b: staging's pair 0.3 s apart)", async () => {
    const app = await open();
    const walletReads = () => mock.log.filter((entry) => entry.op === "GET /wallet").length;
    const before = walletReads();
    // The room's bids marked both; a notice came meanwhile. The header mounts again (back from the room): both are read.
    mock.db.notifications.find((notice) => notice.readAt === null)!.readAt =
      new Date().toISOString();
    await act(async () => {
      await app.client.invalidateQueries({ queryKey: queryKeys.wallet, refetchType: "none" });
      await app.client.invalidateQueries({ queryKey: queryKeys.me, refetchType: "none" });
    });
    app.remount();
    await run(300);
    expect(screen.getByText("bell 1")).toBeInTheDocument();
    // The wallet's own read is this moment's answer: the moved count doesn't read it again.
    expect(walletReads()).toBe(before + 1);
    // Later, the count moving with no wallet read near it reads the wallet (a credit comes with a notice, review M1).
    await run(5_000);
    mock.db.notifications.find((notice) => notice.readAt === null)!.readAt =
      new Date().toISOString();
    await act(() => app.client.invalidateQueries({ queryKey: queryKeys.me }));
    await run(300);
    expect(screen.getByText("bell 0")).toBeInTheDocument();
    expect(walletReads()).toBe(before + 2);
  });

  it("the header mounting again (back on a tab from a page without it) reads nothing within /me's lifetime (F57 review Q1)", async () => {
    const app = await open();
    const before = meReads();
    await run(15_000); // past the bell's 10 s, inside a screen's 60 s
    app.remount();
    await run(300);
    expect(meReads()).toBe(before);
  });

  it("a page without the bell (the live room, LocaleSync) reads /me once, never every minute (review Q1; a focus still reads a stale query, as every query does)", async () => {
    await open({ bell: false });
    expect(screen.getByText("reader 2")).toBeInTheDocument();
    const before = meReads();
    await run(2 * MINUTE);
    expect(meReads()).toBe(before);
  });

  it("never while signed out: no read at mount, on focus or after two minutes", async () => {
    await open({ signedIn: false });
    expect(screen.getByText("bell undefined")).toBeInTheDocument();
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await run(2 * MINUTE);
    expect(meReads()).toBe(0);
  });
});
