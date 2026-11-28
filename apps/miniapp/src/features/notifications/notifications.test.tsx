// F32a AC 2: H3 on the app's wiring and the mock. Mark all read sends `{all: true, upTo}` with the newest row loaded and
// a new key per tap (a resend keeps it); the list, its counts and the bell come from the server after the 204, never
// patched (rule 2). A row's tap sends its own read mark and the link goes on without waiting. Every state: Unread,
// Show more, empty, Unread empty, error, offline, and Coming soon in live mode before B22.
import { ApiError, queryKeys, type ApiClient, type Schemas } from "@drop/api";
import { createMockApi, otherTypeNotices } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, type FakeLive } from "@drop/live/testing";
import type { QueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom } from "../../test/live-room";
import { NotificationsRoute } from "./notifications-screen";

let search = new URLSearchParams();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/notifications/",
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
  useSearchParams: () => search,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

type Mock = ReturnType<typeof createMockApi>;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  replace.mockReset();
});
afterEach(() => vi.useRealTimers());

async function open(
  query: string,
  prepare: (mock: Mock) => void = () => {},
  {
    api,
    delay,
  }: {
    api?: (real: ApiClient) => ApiClient;
    delay?: (path: string) => Promise<void> | undefined;
  } = {},
) {
  search = new URLSearchParams(query);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.notifications,
    ...(delay ? { delay } : {}),
    route: (deps) => (
      <NotificationsRoute api={api ? api(deps.api) : deps.api} session={deps.session} />
    ),
  });
  await run(300);
  return { ...room, mock };
}

const reads = (mock: Mock) =>
  mock.log.filter((entry) => entry.op === "POST /me/notifications/read");
// The kit Button adds its busy label to its name while loading.
const markAll = () => screen.getByRole("button", { name: /^Mark all read/ });
const rows = () => within(screen.getByRole("list")).getAllByRole("listitem");
/** The bell's count as the app holds it: the cached `/me` the shell's bell reads (review Q5). */
const bell = (client: QueryClient) =>
  client.getQueryData<Schemas["Me"]>(queryKeys.me)?.unreadNotifications;
const meReads = (mock: Mock) => mock.log.filter((entry) => entry.op === "GET /me").length;

describe("H3 Mark all read (F32a AC 2)", () => {
  it("sends all up to the newest row loaded with a new key; then the list, its counts and the bell read 0", async () => {
    const page = await open("");
    expect(screen.getByRole("tab", { name: "Unread · 2" })).toBeInTheDocument();
    const newest = page.mock.db.notifications.find((notice) => notice.type === "OUTBID")!;
    expect(bell(page.client)).toBe(2);
    const meReadsBefore = meReads(page.mock);
    fireEvent.click(markAll());
    await run(300);
    const [sent] = reads(page.mock);
    expect(sent!.body).toEqual({ all: true, upTo: newest.id });
    expect(sent!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByRole("tab", { name: "Unread · 0" })).toBeInTheDocument();
    expect(screen.queryByText("Unread")).toBeNull(); // no row says unread any more
    expect(meReads(page.mock)).toBeGreaterThan(meReadsBefore);
    expect(bell(page.client)).toBe(0);
    expect(markAll()).toHaveAttribute("aria-disabled", "true");
  });

  it("stays busy until the inbox's re-read lands: the dots never go before the server says so (review Q6)", async () => {
    let hold = false;
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await open("", () => {}, {
      delay: (path) => (hold && path === "/me/notifications" ? held : undefined),
    });
    hold = true;
    fireEvent.click(markAll());
    await run(300);
    // The 204 is in; the list's re-read isn't.
    expect(markAll()).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("tab", { name: "Unread · 2" })).toBeInTheDocument();
    expect(screen.getAllByText("Unread")).toHaveLength(2);
    release();
    await run(300);
    expect(markAll()).not.toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("tab", { name: "Unread · 0" })).toBeInTheDocument();
  });

  it("a lost answer still reads the inbox and /me again: the server may have marked them (review Q2)", async () => {
    const page = await open("", (mock) => {
      mock.handlers.unshift(mock.scenario("notificationsRead:LOST"));
    });
    const before = meReads(page.mock);
    fireEvent.click(markAll());
    await run(3000);
    expect(reads(page.mock).every((entry) => entry.scenario === "notificationsRead:LOST")).toBe(
      true,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(meReads(page.mock)).toBeGreaterThan(before);
    expect(screen.getByRole("tab", { name: "Unread · 0" })).toBeInTheDocument();
  });

  it("no answer: TanStack's resend keeps the key", async () => {
    const page = await open("", (mock) => {
      mock.handlers.unshift(mock.scenario("notificationsRead:NETWORK", { once: true }));
    });
    fireEvent.click(markAll());
    await run(1500);
    const [lost, resent] = reads(page.mock);
    expect(lost!.status).toBe("NETWORK");
    expect(resent!.status).toBe(204);
    expect(resent!.idempotencyKey).toBe(lost!.idempotencyKey);
  });

  it("a failed tap and the next one are two actions with two keys, the same body", async () => {
    const again = await open("", (mock) => {
      mock.handlers.unshift(
        mock.scenario("notificationsRead:RATE_LIMITED", { once: true, retryAfterS: 60 }),
      );
    });
    fireEvent.click(markAll());
    await run(300);
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("tab", { name: "Unread · 2" })).toBeInTheDocument();
    await run(600); // the tap latch
    fireEvent.click(markAll());
    await run(300);
    const [first, second] = reads(again.mock);
    expect(first!.status).toBe(429);
    expect(second!.status).toBe(204);
    expect(second!.idempotencyKey).not.toBe(first!.idempotencyKey);
    expect(second!.body).toEqual(first!.body);
  });
});

describe("H3 a row's tap (F32a AC 2)", () => {
  it("sends its own read mark with its own key and the link goes on without waiting; the list follows the 204", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const page = await open("", () => {}, {
      delay: (path) => (path === "/me/notifications/read" ? held : undefined),
    });
    const outbid = page.mock.db.notifications.find((notice) => notice.type === "OUTBID")!;
    const meReadsHeld = meReads(page.mock);
    const link = screen.getByRole("link", { name: /Meron_19 outbid you/ });
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    fireEvent(link, click);
    expect(click.defaultPrevented).toBe(false);
    await run(50);
    // Sent, not answered: nothing on screen changed.
    const sent = page.sent.filter((request) => request.path === "/me/notifications/read");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByRole("tab", { name: "Unread · 2" })).toBeInTheDocument();
    release();
    await run(300);
    expect(reads(page.mock)[0]!.body).toEqual({ ids: [outbid.id] });
    expect(screen.getByRole("tab", { name: "Unread · 1" })).toBeInTheDocument();
    // The bell follows: `/me` is read again after the row's 204 (spec review S3).
    expect(meReads(page.mock)).toBeGreaterThan(meReadsHeld);
    expect(bell(page.client)).toBe(1);

    fireEvent.click(screen.getByRole("link", { name: /waiting for you/ }));
    await run(300);
    const keys = reads(page.mock).map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
  });
});

describe("H3 a read row (review Q3)", () => {
  it("a tap on a row already read opens it and sends nothing", async () => {
    const page = await open("");
    fireEvent.click(screen.getByRole("link", { name: /Galaxy A17 starts at/ }));
    await run(300);
    expect(reads(page.mock)).toHaveLength(0);
  });
});

describe("H3 states (F32a AC 2, 4)", () => {
  it("All: every type, newest first; the alerts line from newDropAlerts, Manage on Me", async () => {
    await open("", (mock) => {
      mock.db.me.preferences.newDropAlerts = true;
      mock.db.notifications.push(
        ...otherTypeNotices((ms) => new Date(Date.now() + ms).toISOString()),
      );
    });
    expect(rows()).toHaveLength(8);
    expect(rows()[0]).toHaveTextContent("Meron_19 outbid you on Galaxy A17");
    expect(screen.getByRole("tab", { name: "All", selected: true })).toBeInTheDocument();
    const alerts = screen.getByRole("link", { name: /Alerts on this phone/ });
    expect(alerts).toHaveTextContent("Alerts on this phone: On");
    expect(alerts).toHaveAttribute("href", "/me/");
  });

  it("the alerts line says Off when they're off; the tabs move to ?unread=true", async () => {
    await open("");
    expect(screen.getByRole("link", { name: /Alerts on this phone/ })).toHaveTextContent("Off");
    fireEvent.click(screen.getByRole("tab", { name: "Unread · 2" }));
    expect(replace).toHaveBeenCalledWith("/me/notifications/?unread=true", { scroll: false });
  });

  it("Unread: the unread rows only, read with unread=true", async () => {
    const page = await open("unread=true");
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole("tab", { name: "Unread · 2", selected: true })).toBeInTheDocument();
    expect(page.mock.log.find((entry) => entry.op === "GET /me/notifications")!.query).toEqual({
      unread: "true",
    });
  });

  it("Show more reads the next page from nextCursor, and every row once", async () => {
    const page = await open("", (mock) => {
      const base = mock.db.notifications.find((notice) => notice.type === "WINNER_ANNOUNCED")!;
      for (let i = 0; i < 50; i++) {
        mock.db.notifications.push({
          ...structuredClone(base),
          id: `f0000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
          createdAt: new Date(Date.UTC(2026, 9, 1) - i * 60_000).toISOString(),
          productName: `Old drop ${i}`,
        });
      }
    });
    expect(rows()).toHaveLength(50);
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await run(300);
    expect(rows()).toHaveLength(54); // the sample's 4 and the 50 added
    expect(screen.getByText(/Old drop 49/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    const query = page.mock.log.filter((entry) => entry.op === "GET /me/notifications")[1]!.query;
    expect(query).toEqual({ cursor: "o50" });
  });

  it("empty: No notifications yet, and Find a drop opens Drops; Mark all read is off", async () => {
    await open("", (mock) => {
      mock.db.notifications.length = 0;
    });
    expect(screen.getByRole("heading", { name: "No notifications yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find a drop" })).toHaveAttribute("href", "/drops/");
    expect(markAll()).toHaveAttribute("aria-disabled", "true");
  });

  it("Unread empty: its own line, never the first-time empty state", async () => {
    await open("unread=true", (mock) => {
      for (const notice of mock.db.notifications) notice.readAt ??= new Date().toISOString();
    });
    expect(screen.getByRole("heading", { name: "No unread notifications" })).toBeInTheDocument();
    expect(screen.queryByText("No notifications yet")).toBeNull();
  });

  it("an error: its state with Try again, which reads the list again", async () => {
    const page = await open("", (mock) => {
      mock.handlers.unshift(mock.scenario("notifications:FORBIDDEN", { once: true }));
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(300);
    expect(rows()).toHaveLength(4);
    expect(page.mock.log.filter((entry) => entry.op === "GET /me/notifications")).toHaveLength(2);
  });

  it("offline: its own state", async () => {
    await open("", (mock) => {
      mock.handlers.unshift(mock.scenario("notifications:NETWORK"));
    });
    await run(3000);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
  });

  it("live mode before B22 (the gate's NOT_AVAILABLE_YET): Coming soon, never the empty state", async () => {
    await open("", () => {}, {
      api: (real) => ({
        ...real,
        GET: ((path: string, init: unknown) =>
          path === "/me/notifications"
            ? Promise.reject(
                new ApiError({
                  code: "NOT_AVAILABLE_YET",
                  key: "GET /me/notifications",
                  task: "B22",
                }),
              )
            : (real.GET as (p: string, i: unknown) => unknown)(path, init)) as ApiClient["GET"],
      }),
    });
    expect(screen.getByText("Coming soon")).toBeInTheDocument();
    expect(screen.queryByText("No notifications yet")).toBeNull();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });

  it("Coming soon in Amharic too (a mock build can't reach it for the screen check: spec review S1)", async () => {
    search = new URLSearchParams("");
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    await renderLiveRoom(fake, {
      mock,
      mocked: true,
      locale: "am",
      copy: PAGE_MESSAGES.notifications,
      route: (deps) => (
        <NotificationsRoute
          api={{
            ...deps.api,
            GET: ((path: string, init: unknown) =>
              path === "/me/notifications"
                ? Promise.reject(
                    new ApiError({
                      code: "NOT_AVAILABLE_YET",
                      key: "GET /me/notifications",
                      task: "B22",
                    }),
                  )
                : (deps.api.GET as (p: string, i: unknown) => unknown)(
                    path,
                    init,
                  )) as ApiClient["GET"],
          }}
          session={deps.session}
        />
      ),
    });
    await run(300);
    expect(screen.getByRole("heading", { name: "ማሳወቂያዎች", level: 2 })).toBeInTheDocument();
    expect(screen.getByText("በቅርቡ")).toBeInTheDocument();
    expect(screen.queryByText("እስካሁን ማሳወቂያ የለም")).toBeNull();
  });
});
