// F58 (the owner, 3 Dec 2026: "Yes, close the sheet"): phone Back closes Detail's sheets. Here the page's search params
// follow the window's URL, as Next 16 keeps `useSearchParams` in step with the history API, so a real
// `history.back()` closes the sheet; the join in flight must not notice (rule 5, review Q6). The real browser's half
// is `e2e/back.spec.ts`.
import { createMockApi, FIXTURE_IDS, dropCode } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { onSheetEntry } from "../../lib/back";
import { dropHref } from "../../lib/links";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useToasts } from "../../state/toasts";
import { renderLiveRoom, serve } from "../../test/live-room";
import { DropDetailRoute } from "./drop-detail";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
/** The event the patched history methods fire, as Next's patch tells its router (below). */
const URL_CHANGED = "f58-url-changed";
vi.mock("next/navigation", async () => {
  const { useMemo, useSyncExternalStore } = await import("react");
  const subscribe = (notify: () => void) => {
    window.addEventListener("popstate", notify);
    window.addEventListener(URL_CHANGED, notify);
    return () => {
      window.removeEventListener("popstate", notify);
      window.removeEventListener(URL_CHANGED, notify);
    };
  };
  return {
    usePathname: () => "/drop/",
    useRouter: () => router,
    useSearchParams: () => {
      const query = useSyncExternalStore(
        subscribe,
        () => window.location.search,
        () => "",
      );
      return useMemo(() => new URLSearchParams(query), [query]);
    },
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

// The history API tells the page's search params, as Next 16's patch does.
const nativePush = window.history.pushState;
const nativeReplace = window.history.replaceState;
beforeAll(() => {
  window.history.pushState = function pushState(...args) {
    nativePush.apply(window.history, args);
    window.dispatchEvent(new Event(URL_CHANGED));
  };
  window.history.replaceState = function replaceState(...args) {
    nativeReplace.apply(window.history, args);
    window.dispatchEvent(new Event(URL_CHANGED));
  };
});
afterAll(() => {
  window.history.pushState = nativePush;
  window.history.replaceState = nativeReplace;
});

// Detail's lazy chunks (F90: the lower blocks and the sheets) are loaded once here: their first import is real time, which
// a test's fake clock can't wait for, so a loaded machine would race it. In the app they load as the page renders.
beforeAll(async () => {
  await Promise.all([import("./detail-more"), import("./detail-sheets")]);
});
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const { galaxy, lgTv } = FIXTURE_IDS;

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, galaxy, [story.lobby(100, 2200)]);
  router.push.mockReset();
  router.replace.mockReset();
  useToasts.setState(useToasts.getInitialState(), true);
});
afterEach(() => vi.useRealTimers());

/** Detail opened at `/drop/?<query>` (a card's Join link: the sheet in the URL, on an entry nothing is stacked under). */
async function open(
  query: string,
  prepare: (mock: ReturnType<typeof createMockApi>) => void = () => {},
  delay?: (path: string) => Promise<void> | undefined,
) {
  nativeReplace.call(window.history, null, "", `/drop/?${query}`);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.drop,
    route: (deps) => <DropDetailRoute api={deps.api} session={deps.session} />,
    ...(delay ? { delay } : {}),
  });
  await run(300);
  return { ...room, mock };
}
const sheet = () => screen.getByRole("dialog");
const joins = (mock: ReturnType<typeof createMockApi>) =>
  mock.log.filter((entry) => entry.op === "POST /drops/{dropId}/registrations");
/** Phone Back: the browser's own traversal. */
async function phoneBack() {
  act(() => window.history.back());
  await run(50);
}

describe("phone Back with the join sheet open (F58)", () => {
  it("an arriving sheet is stacked over Detail: Back closes it and stays on Detail", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`);
    expect(onSheetEntry()).toBe(true);
    expect(sheet()).toBeInTheDocument();
    await phoneBack();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(new URLSearchParams(window.location.search).get("sheet")).toBeNull();
    expect(window.location.search).toBe(`?code=${dropCode(lgTv)}`);
  });

  it("a double tap on ✕ goes back once: the sheet closes at once, Detail stays (design review D1)", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=prices`);
    expect(onSheetEntry()).toBe(true);
    const back = vi.spyOn(window.history, "back");
    const close = within(sheet()).getByRole("button", { name: "Close" });
    fireEvent.click(close);
    // Closed before the Back lands: a second tap finds nothing to close.
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(close);
    await run(50);
    expect(back).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe(`?code=${dropCode(lgTv)}`);
    back.mockRestore();
  });

  // F72 (F12h review Q2): the second close can come from the join's own answer. A JOIN_CLOSED landing after ✕, while
  // that close's Back is still on its way, asks to close again: it goes nowhere (never two Backs).
  it("a JOIN_CLOSED landing after ✕, its Back still on its way, sends no second Back (F12h review Q2)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`, undefined, (path) =>
      path.endsWith("/registrations") ? held : undefined,
    );
    room.use("join:JOIN_CLOSED", { once: true });
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {}); // its Back never lands
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(50);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Close" }));
    expect(back).toHaveBeenCalledTimes(1);
    release();
    await run(500);
    expect(back).toHaveBeenCalledTimes(1);
    expect(joins(room.mock)).toHaveLength(1);
    // The answer was applied all the same: Detail's bar says joining has closed (F74, F12i review N4/Q2).
    expect(screen.getByText("Joining has closed")).toBeInTheDocument();
    back.mockRestore();
  });

  it("a close whose Back never lands doesn't lock the page: Join opens its sheet again (quality review Q1)", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=prices`);
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    fireEvent.click(within(sheet()).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Join · ETB 10/ }));
    await run(50);
    expect(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" })).toBeInTheDocument();
    back.mockRestore();
  });

  it("a live join on the sheet's own entry: the room replaces it, with the join toast (review Q3)", async () => {
    const room = await open(`code=${dropCode(galaxy)}&sheet=join`, (mock) => {
      delete mock.db.myDrops[galaxy];
    });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & enter" }));
    await run(500);
    expect(router.replace).toHaveBeenCalledWith(`/drop/live/?code=${dropCode(galaxy)}`);
    expect(router.push).not.toHaveBeenCalled();
    expect(useToasts.getState().toasts).toEqual([expect.objectContaining({ title: "You're in." })]);
    expect(joins(room.mock)).toHaveLength(1);
  });

  it("a double-tapped Pay on a live drop: one join, one toast, one hand-over to the room, never Enter live drop meanwhile (review L3)", async () => {
    const room = await open(`code=${dropCode(galaxy)}&sheet=join`, (mock) => {
      delete mock.db.myDrops[galaxy];
    });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & enter" }));
    await run(500); // the 201, then the re-read: the drop reads as registered
    fireEvent.click(within(sheet()).getByRole("button", { name: /Pay ETB 10 & enter/ }));
    await run(500);
    expect(joins(room.mock)).toHaveLength(1);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith(`/drop/live/?code=${dropCode(galaxy)}`);
    expect(useToasts.getState().toasts).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Enter live drop" })).toBeNull();
  });

  it("Back while the re-read is out: an unconfirmed join no longer goes on by itself (review Q6)", async () => {
    let holding = false;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const room = await open(
      `code=${dropCode(galaxy)}&sheet=join`,
      (mock) => {
        delete mock.db.myDrops[galaxy];
      },
      // The re-read that says whether the user is in: My drops (the drop's read is shared, F64).
      (path) => (holding && path === "/me/drops" ? held : undefined),
    );
    room.use("join:LOST", { once: true });
    room.use("join:NETWORK", { once: true });
    holding = true;
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & enter" }));
    await run(3000);
    await phoneBack();
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => release()); // the re-read lands after: registered
    await run(1000);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it("Back takes the refusal with the sheet: reopened, the sheet starts clean", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.use("join:INSUFFICIENT_FUNDS", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500);
    expect(within(sheet()).getByRole("alert")).toBeInTheDocument();
    await phoneBack();
    fireEvent.click(screen.getByRole("button", { name: /^Join · ETB 10/ }));
    await run(100);
    expect(within(sheet()).queryByRole("alert")).toBeNull();
    expect(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" })).toBeInTheDocument();
  });

  it("a join in flight keeps its key across a Back and a reopen (rule 5)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    // No answer, twice (the send and its one resend): the outcome is unknown, so the key is kept for the next tap.
    room.use("join:NETWORK", { once: true });
    room.use("join:NETWORK", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(3000);
    expect(joins(room.mock)).toHaveLength(2);
    await phoneBack();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Join · ETB 10/ }));
    await run(100);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(1000);
    const keys = joins(room.mock).map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
  });

  it("a may-have-charged answer that lands after Back, then a registered re-read: no move without a tap (scope 5; review M1)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let holding = false;
    const room = await open(
      `code=${dropCode(lgTv)}&sheet=join`,
      () => {},
      (path) => (holding && path === `/drops/${lgTv}/registrations` ? held : undefined),
    );
    // The send is carried out and its answer lost; the resend gets no answer: the outcome is unknown.
    room.use("join:LOST", { once: true });
    room.use("join:NETWORK", { once: true });
    holding = true;
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(100);
    await phoneBack();
    holding = false;
    act(() => release());
    await run(3000);
    expect(room.mock.db.myDrops[lgTv]).toBeDefined(); // the server has the join
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("JOIN_CLOSED on the sheet's own entry closes it by one Back: Detail without the sheet, nothing more (review M2)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    expect(onSheetEntry()).toBe(true);
    const back = vi.spyOn(window.history, "back");
    room.use("join:JOIN_CLOSED", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(back).toHaveBeenCalledTimes(1);
    expect(onSheetEntry()).toBe(false);
    expect(window.location.search).toBe(`?code=${dropCode(lgTv)}`);
    expect(joins(room.mock)).toHaveLength(1);
    back.mockRestore();
  });

  it("on the sheet's own entry, You're in replaces it: Back from there is Detail without the sheet (F40, F58)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500);
    expect(router.replace).toHaveBeenCalledWith(
      dropHref("/drop/joined", room.mock.db.drops[lgTv]!),
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it("a double-tapped Pay behaves as one tap: one registration, You're in, nothing else under the finger meanwhile (F66a, QA2)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    expect(room.mock.db.wallet.balanceSantim).toBe(8500); // the server's balance before the join
    expect(sheet()).toHaveTextContent(/ETB\s85 → ETB\s75/);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500); // the 201, then the re-read: the drop reads as registered
    // The server's balance is now 75 (F74, F12i review N2): a sheet showing 75 → 65 would take the fee off twice.
    expect(room.mock.db.wallet.balanceSantim).toBe(7500);
    // The double tap's second touch lands on what's under the finger now: the sheet, still drawn and busy.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    // Still the balance it was paid from, not the wallet's re-read taking the fee off twice (review M1).
    expect(sheet()).toHaveTextContent(/ETB\s85 → ETB\s75/);
    expect(sheet()).not.toHaveTextContent(/ETB\s65/);
    fireEvent.click(within(sheet()).getByRole("button", { name: /Pay ETB 10 & join/ }));
    await run(500);
    expect(joins(room.mock)).toHaveLength(1);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith(
      dropHref("/drop/joined", room.mock.db.drops[lgTv]!),
    );
    expect(router.push).not.toHaveBeenCalled();
    // And never a way to the waiting room in its place while You're in is on its way.
    expect(screen.queryByRole("link", { name: "Open waiting room" })).toBeNull();
  });

  it("the held sheet of a join that left the wallet low still shows the busy Pay, never 'used up' (review M1)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => {
      mock.db.wallet.balanceSantim = 1_500;
    });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500); // the 201 and the wallet's re-read (ETB 5): the sheet is held until the route changes
    expect(joins(room.mock)).toHaveLength(1);
    expect(within(sheet()).getByRole("button", { name: /Pay ETB 10 & join/ })).toBeInTheDocument();
    expect(sheet()).not.toHaveTextContent("Your demo balance is used up");
  });

  it("a 201 that lands after Back closed the sheet still goes on to You're in, from Detail", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let holding = false;
    const room = await open(
      `code=${dropCode(lgTv)}&sheet=join`,
      () => {},
      (path) => (holding && path === `/drops/${lgTv}/registrations` ? held : undefined),
    );
    holding = true;
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(100);
    await phoneBack();
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => release());
    await run(500);
    expect(joins(room.mock)).toHaveLength(1);
    expect(router.push).toHaveBeenCalledWith(dropHref("/drop/joined", room.mock.db.drops[lgTv]!));
  });
});
