// F32a AC 3: the bell follows the server without a socket. The shell's `/me` reader (`useShellAccount`, the one that
// shows `unreadNotifications`; `meBellRefetch`) reads it again on a return to the app once its copy is 10 s old (F57)
// and every 60 s while signed in, and never while signed out. Only that reader polls: TanStack runs an interval per observer (review Q1). A read call
// invalidates `/me` too: notifications.test.tsx proves it for a row's tap and for Mark all read.
import { ME_FOCUS_STALE_MS, ME_REFETCH_MS, meQuery, queryKeys, type ApiClient } from "@drop/api";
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
  it("reads /me again every 60 s while signed in, and shows the server's count", async () => {
    await open();
    expect(screen.getByText("bell 2")).toBeInTheDocument();
    const before = meReads();
    mock.db.notifications.find((notice) => notice.readAt === null)!.readAt =
      new Date().toISOString();
    await run(ME_REFETCH_MS);
    expect(meReads()).toBe(before + 1);
    expect(screen.getByText("bell 1")).toBeInTheDocument();
    await run(ME_REFETCH_MS);
    expect(meReads()).toBe(before + 2);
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
    await run(ME_REFETCH_MS); // the bell's poll reads the new count
    expect(screen.getByText("bell 1")).toBeInTheDocument();
    expect(app.client.getQueryState(queryKeys.notifications("all"))?.isInvalidated).toBe(true);
    expect(walletReads()).toBe(before + 1); // the header's balance, read again (its 5 min aside)
  });

  it("the header mounting again (back on a tab from a page without it) reads nothing within /me's lifetime (F57 review Q1)", async () => {
    const app = await open();
    const before = meReads();
    await run(15_000); // past the bell's 10 s, inside a screen's 60 s
    app.remount();
    await run(300);
    expect(meReads()).toBe(before);
  });

  it("only the bell polls: a page without it (the live room, LocaleSync) reads /me once, never every minute (review Q1; a focus still reads a stale query, as every query does)", async () => {
    await open({ bell: false });
    expect(screen.getByText("reader 2")).toBeInTheDocument();
    const before = meReads();
    await run(2 * ME_REFETCH_MS);
    expect(meReads()).toBe(before);
  });

  it("never while signed out: no read at mount, on focus or after two minutes", async () => {
    await open({ signedIn: false });
    expect(screen.getByText("bell undefined")).toBeInTheDocument();
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await run(2 * ME_REFETCH_MS);
    expect(meReads()).toBe(0);
  });
});
