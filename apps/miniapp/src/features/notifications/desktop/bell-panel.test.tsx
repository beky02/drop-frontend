// F108: the desktop bell's notifications panel, through the top bar on the app's wiring and the shared mock. The bell
// stays a link to the page; a plain click opens the panel (a non-modal dialog that takes focus), Escape closes it with
// focus back on the bell, a press outside or a followed link closes it. The inbox is read when the panel opens, not
// before, and not again within its 2 min (AC3). Mark all as read is the page's call; the dots and the bell's count come
// from the server's answer (rule 2). The page's empty, loading, error and offline states, in the panel.
import { setupMockServer } from "@drop/api/mocks/node";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DesktopTopBar } from "../../../shell/desktop/top-bar";
import { holdRequests, openScreen } from "../../../test/screen";

// The page's path as a little store: `where.go(path)` re-renders what reads it, as a navigation does.
const where = vi.hoisted(() => {
  let path = "/drops/";
  const listeners = new Set<() => void>();
  return {
    path: () => path,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    go(next: string) {
      path = next;
      for (const listener of listeners) listener();
    },
    reset: () => void (path = "/drops/"),
  };
});
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  return {
    usePathname: () => useSyncExternalStore(where.subscribe, where.path),
    useRouter: () => ({ push, replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
  };
});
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

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  where.reset();
  push.mockReset();
});
afterAll(() => mock.close());

const INBOX = "/me/notifications";
const bell = () => screen.getByRole("link", { name: /^Notifications/ });
const dialog = () => screen.findByRole("dialog", { name: "Notifications" });

/** The signed-in top bar on Drops, settled (the account's reads in). */
async function openBar(options: Parameters<typeof openScreen>[1] = {}) {
  const page = await openScreen((deps) => <DesktopTopBar deps={deps} lined />, options);
  await screen.findByRole("link", { name: /^Your account, / });
  return page;
}

const inboxReads = (page: Awaited<ReturnType<typeof openBar>>) =>
  page.sent.filter((request) => request.path === INBOX).length;

describe("the desktop bell's notifications panel (F108)", () => {
  it("AC3: no inbox read until the bell opens the panel; one on opening; none on opening again within its 2 min", async () => {
    const page = await openBar();
    expect(inboxReads(page)).toBe(0);
    fireEvent.click(bell());
    const panel = await dialog();
    await within(panel).findAllByRole("listitem");
    expect(inboxReads(page)).toBe(1);
    fireEvent.click(bell());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(bell());
    await within(await dialog()).findAllByRole("listitem");
    expect(inboxReads(page)).toBe(1);
    // Opening reads the inbox only: the count stays the bar's `/me`.
    expect(page.sent.filter((request) => request.path === "/me")).toHaveLength(1);
  });

  it("opens on the bell: expanded, the dialog takes focus, the inbox's rows with their age and Unread; settings to Me", async () => {
    await openBar();
    expect(bell()).toHaveAttribute("aria-expanded", "false");
    expect(bell()).toHaveAttribute("href", "/me/notifications/");
    fireEvent.click(bell());
    const panel = await dialog();
    expect(bell()).toHaveAttribute("aria-expanded", "true");
    expect(bell()).toHaveAttribute("aria-controls", panel.id);
    await waitFor(() => expect(panel).toHaveFocus());
    const rows = await within(panel).findAllByRole("listitem");
    // The sample's four notices, newest first: the outbid (unread) leads, to the live room.
    expect(rows).toHaveLength(4);
    const outbid = within(rows[0]!).getByRole("link");
    expect(outbid).toHaveAccessibleName(
      /^Meron_19 outbid you on .+ Bid back · ETB 10 1 min Unread$/,
    );
    expect(outbid.getAttribute("href")).toMatch(/^\/drop\/live\//);
    expect(outbid.querySelector("[data-tone=red]")).not.toBeNull();
    expect(within(panel).getAllByText("Unread")).toHaveLength(2);
    expect(within(panel).getByRole("link", { name: "Notification settings" })).toHaveAttribute(
      "href",
      "/me/",
    );
    expect(within(panel).getByRole("button", { name: "Mark all as read" })).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  it("AC2: Escape closes it and gives focus back to the bell", async () => {
    await openBar();
    fireEvent.click(bell());
    const panel = await dialog();
    await waitFor(() => expect(panel).toHaveFocus());
    fireEvent.keyDown(panel, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(bell()).toHaveFocus();
    expect(bell()).toHaveAttribute("aria-expanded", "false");
  });

  it("a press outside closes it, focus left where it went; Tab out of it closes it", async () => {
    await openBar();
    fireEvent.click(bell());
    await dialog();
    const wallet = screen.getByRole("link", { name: /^Wallet/ });
    fireEvent.pointerDown(wallet);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // Not pulled back to the bell (that is Escape's): the press's own target takes it.
    expect(bell()).not.toHaveFocus();
    fireEvent.click(bell());
    const panel = await dialog();
    const settings = within(panel).getByRole("link", { name: "Notification settings" });
    act(() => settings.focus());
    act(() => wallet.focus());
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("an unread row's link sends its one read mark and closes the panel", async () => {
    const page = await openBar();
    fireEvent.click(bell());
    const panel = await dialog();
    const [first] = await within(panel).findAllByRole("listitem");
    fireEvent.click(within(first!).getByRole("link"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(page.sent.filter((request) => request.path === `${INBOX}/read`)).toHaveLength(1),
    );
    const [mark] = page.sent.filter((request) => request.path === `${INBOX}/read`);
    expect(JSON.parse(mark!.body)).toEqual({ ids: [expect.any(String)] });
    expect(mark!.headers).toMatch(/idempotency-key: [0-9a-f-]{36}/i);
  });

  it("Mark all as read: `{all, upTo}` with a key, then the dots and the bell's count from the server", async () => {
    const page = await openBar();
    fireEvent.click(bell());
    const panel = await dialog();
    await within(panel).findAllByRole("listitem");
    // The newest notice loaded (the list's first row): the inbox's newest by `createdAt`.
    const newest = [...mock.db.notifications].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    )[0]!;
    fireEvent.click(within(panel).getByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(within(panel).queryAllByText("Unread")).toHaveLength(0));
    const marks = page.sent.filter((request) => request.path === `${INBOX}/read`);
    expect(marks).toHaveLength(1);
    expect(JSON.parse(marks[0]!.body)).toEqual({ all: true, upTo: newest.id });
    expect(marks[0]!.headers).toMatch(/idempotency-key: [0-9a-f-]{36}/i);
    // The inbox and `/me` read again after the write; the bell's name and dot follow `/me`'s answer.
    await waitFor(() => expect(bell()).toHaveAccessibleName("Notifications"));
    expect(bell().querySelector("[data-unread]")).toBeNull();
    // The kit's button: `aria-disabled` (it keeps focus), with nothing left unread.
    await waitFor(() =>
      expect(within(panel).getByRole("button", { name: "Mark all as read" })).toHaveAttribute(
        "aria-disabled",
        "true",
      ),
    );
    // Still open.
    expect(screen.getByRole("dialog")).toBe(panel);
  });

  it("Mark all as read refused: the page's line in an alert, the dots left as the server has them, still open", async () => {
    mock.use("notificationsRead:FORBIDDEN");
    await openBar();
    fireEvent.click(bell());
    const panel = await dialog();
    await within(panel).findAllByRole("listitem");
    fireEvent.click(within(panel).getByRole("button", { name: "Mark all as read" }));
    expect(await within(panel).findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(within(panel).getAllByText("Unread")).toHaveLength(2);
    expect(screen.getByRole("dialog")).toBe(panel);
  });

  it("a click with a modifier key or the middle button follows the link to the page: no panel", async () => {
    await openBar();
    // Each one on its own: the link's default not prevented (`fireEvent` answers false when it is), still closed.
    for (const click of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { button: 1 }]) {
      expect(fireEvent.click(bell(), click)).toBe(true);
      expect(bell()).toHaveAttribute("aria-expanded", "false");
    }
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a row opened in a new tab (a modifier key) leaves the panel open", async () => {
    await openBar();
    fireEvent.click(bell());
    const panel = await dialog();
    const rows = await within(panel).findAllByRole("listitem");
    fireEvent.click(within(rows[0]!).getByRole("link"), { metaKey: true });
    fireEvent.click(within(rows[1]!).getByRole("link"), { ctrlKey: true });
    expect(screen.getByRole("dialog")).toBe(panel);
    expect(bell()).toHaveAttribute("aria-expanded", "true");
  });

  it("a new page closes it, and coming back (Back, Forward) doesn't open it again", async () => {
    await openBar();
    fireEvent.click(bell());
    await dialog();
    act(() => where.go("/winners/"));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => where.go("/drops/"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(bell()).toHaveAttribute("aria-expanded", "false");
  });

  it("no notices: the page's empty state and Find a drop", async () => {
    mock.db.notifications.length = 0;
    await openBar();
    fireEvent.click(bell());
    const empty = await dialog();
    await within(empty).findByText("No notifications yet");
    expect(within(empty).getByRole("link", { name: "Find a drop" })).toHaveAttribute(
      "href",
      "/drops/",
    );
  });

  it.each([
    ["notifications:FORBIDDEN", /something went wrong/i],
    ["notifications:NETWORK", /offline/i],
  ] as const)("the read failing (%s): the page's state and its retry", async (scenario, title) => {
    mock.use(scenario);
    // No resend for the test (the app's back-off would hold the state for seconds).
    await openBar({ prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }) });
    fireEvent.click(bell());
    const panel = await dialog();
    await within(panel).findByText(title);
    expect(within(panel).getByRole("button", { name: /try again/i })).toBeVisible();
    // Nothing to mark while nothing loaded.
    expect(within(panel).queryByRole("button", { name: "Mark all as read" })).toBeNull();
  });

  it("loading: the page's skeleton rows while the inbox is read", async () => {
    const gate = holdRequests(INBOX);
    await openBar({ delay: gate.delay });
    fireEvent.click(bell());
    const panel = await dialog();
    expect(panel.querySelector("[aria-busy=true]")).not.toBeNull();
    gate.release();
    await within(panel).findAllByRole("listitem");
  });
});
