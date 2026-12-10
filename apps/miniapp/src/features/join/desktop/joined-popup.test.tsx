// F107b: from 1024 px a pay join's "You're in!" is the join pop-up's last step over the drop page (`?sheet=joined`),
// never the phone page. On the real drop page (Detail) at desktop width, the mock API and the fake socket, with the
// page's search params following the window's URL (Next 16 keeps `useSearchParams` in step with the history API), so the
// sheet's switch, ✕ and Back are the app's own. Every number on the chip is the server's: the 201's, a wallet read after
// a possibly replayed answer, or after a reload `GET /drops/{id}/me` and `GET /wallet` answered here.
import { createMockApi, FIXTURE_IDS, dropCode } from "@drop/api/mocks";
import type { QueryClient } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { onSheetEntry } from "../../../lib/back";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { useToasts } from "../../../state/toasts";
import { renderLiveRoom, serve } from "../../../test/live-room";
import { DropDetailRoute } from "../../drop/drop-detail";
import { forgetPayTap } from "../pay-tap";
import { joinMutationKey, type JoinAnswer } from "../use-join";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
/** The event the patched history methods fire, as Next's patch tells its router (below). */
const URL_CHANGED = "f107b-url-changed";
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
    // A link that replaces the page says so, for the tests (F58).
    if (attributes.replace === true) attributes["data-replace"] = "";
    delete attributes.replace;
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

// The page's lazy chunks (the desktop body, the lower blocks, the sheets, this pop-up), loaded up front: their first
// import is real time, which the fake clock can't wait for.
beforeAll(async () => {
  await Promise.all([
    import("../../drop/desktop/desktop-detail"),
    import("../../drop/detail-more"),
    import("../../drop/detail-sheets"),
    import("./joined-popup"),
  ]);
});

type Mock = ReturnType<typeof createMockApi>;
const { lgTv } = FIXTURE_IDS;
let fake: FakeLive;
let wide = true;
const native = window.matchMedia;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const nbsp = (value: string | null | undefined) => value?.replace(/ /g, " ") ?? "";

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0)); // Fri 27 Nov, 12:00 in Addis: the TV starts at 17:14
  forgetPayTap();
  wide = true;
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  fake = createFakeLive();
  serve(fake, lgTv, []);
  router.push.mockReset();
  router.replace.mockReset();
  useToasts.setState(useToasts.getInitialState(), true);
});
afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = native;
  resetDesktopFailure();
});

/** What the cache held when the page opened (a join this page load made, Detail's earlier reads). */
function Seeded({ seed, children }: { seed: (client: QueryClient) => void; children: ReactNode }) {
  const client = useQueryClient();
  useState(() => seed(client));
  return children;
}

/** This page load's join of `id`, as the mutation cache holds a 201 (joined-screen.test's). */
const joinedHere = (client: QueryClient, id: string, answer: Partial<JoinAnswer>) =>
  client.getMutationCache().build(
    client,
    { mutationKey: joinMutationKey(id) },
    {
      context: undefined,
      data: {
        dropId: id,
        entryFeeSantim: 1000,
        balanceAfterSantim: 7500,
        registeredAt: new Date().toISOString(),
        answeredAt: Date.now(),
        mayBeReplay: false,
        ...answer,
      },
      error: null,
      failureCount: 0,
      failureReason: null,
      isPaused: false,
      status: "success",
      variables: { as: { current: () => true, middleware: [] } },
      submittedAt: Date.now(),
    },
  );

const joinedIn = (mock: Mock, id: string, entryPaidSantim = 1000) => {
  mock.db.myDrops[id] = {
    registeredAt: new Date().toISOString(),
    entryPaidSantim,
    bidsUsed: 0,
    spentSantim: entryPaidSantim,
  };
};

/** The drop page opened at `/drop/?<query>` at desktop width. */
async function open(
  query: string,
  {
    prepare = () => {},
    seed = () => {},
    hold = [],
  }: {
    prepare?: (mock: Mock) => void;
    seed?: (client: QueryClient) => void;
    hold?: string[];
  } = {},
) {
  nativeReplace.call(window.history, null, "", `/drop/?${query}`);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  mock.db.wallet.balanceSantim = 8500;
  prepare(mock);
  const held = new Map<string, () => void>();
  const gates = new Map(
    hold.map((path) => [path, new Promise<void>((resolve) => held.set(path, resolve))]),
  );
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    copy: PAGE_MESSAGES.drop,
    delay: (path) => gates.get(path),
    route: (deps) => (
      <Seeded seed={seed}>
        <DropDetailRoute api={deps.api} session={deps.session} />
      </Seeded>
    ),
  });
  await run(300);
  await run(300);
  return { ...room, mock, release: (path: string) => held.get(path)!() };
}

const code = dropCode(lgTv);
const dialog = () => screen.queryByRole("dialog");
const done = () => screen.queryByRole("heading", { level: 2, name: "You're in!" });
const chip = () => nbsp(screen.queryByTestId("joined-chip")?.textContent);
const sheetOf = () => new URLSearchParams(window.location.search).get("sheet");
const reads = (mock: Mock) =>
  mock.log
    .filter((entry) => entry.op === "GET /drops/{dropId}/me" || entry.op === "GET /wallet")
    .map((entry) => entry.op);
const joins = (mock: Mock) =>
  mock.log.filter((entry) => entry.op === "POST /drops/{dropId}/registrations");

async function pay() {
  fireEvent.click(within(dialog()!).getByRole("button", { name: "Pay ETB 10 & join" }));
  await run(500);
}

describe("F107b — You're in on desktop: the pop-up's last step over the drop page", () => {
  it("Pay → the join sheet's entry becomes ?sheet=joined: You're in!, the 201's numbers, no read; the drop page joined behind it", async () => {
    const page = await open(`code=${code}&sheet=join`);
    expect(onSheetEntry()).toBe(true);
    const before = window.history.length;
    const readsBefore = reads(page.mock).length;
    await pay();
    expect(sheetOf()).toBe("joined");
    expect(window.history.length).toBe(before); // switched in place, never a second entry
    expect(router.replace).not.toHaveBeenCalled(); // never the phone page
    expect(router.push).not.toHaveBeenCalled();
    expect(done()).toBeInTheDocument();
    expect(chip()).toBe("Paid ETB 10·balance ETB 75");
    expect(reads(page.mock)).toHaveLength(readsBefore); // the answer stands in (F57c D1)
    expect(joins(page.mock)).toHaveLength(1);
    expect(screen.getByText(/^LG 55" TV · /)).toBeInTheDocument();
    // The ways on: the waiting room in the pop-up's place, and the drops list.
    const toWait = within(dialog()!).getByRole("link", { name: "Go to the waiting room" });
    expect(toWait).toHaveAttribute("href", `/drop/wait/?code=${code}`);
    expect(toWait).toHaveAttribute("data-replace", "");
    const back = within(dialog()!).getByRole("link", { name: "Back to drops" });
    expect(back).toHaveAttribute("href", "/drops/");
    expect(back).toHaveAttribute("data-replace", ""); // Back from the drops: the drop page, no pop-up (review Q3)
  });

  it("✕ closes onto the drop page, which shows the joined state (its waiting room link, no Join)", async () => {
    await open(`code=${code}&sheet=join`);
    await pay();
    expect(done()).toBeInTheDocument();
    fireEvent.click(within(dialog()!).getByRole("button", { name: "Close" }));
    await run(50);
    expect(dialog()).toBeNull();
    expect(sheetOf()).toBeNull();
    const panel = within(screen.getByTestId("panel"));
    expect(panel.queryByRole("button", { name: /^Join · ETB 10/ })).toBeNull();
    expect(
      panel
        .getAllByRole("link")
        .some((link) => link.getAttribute("href") === `/drop/wait/?code=${code}`),
    ).toBe(true);
  });

  it("Escape closes it the same way", async () => {
    await open(`code=${code}&sheet=join`);
    await pay();
    fireEvent.keyDown(dialog()!, { key: "Escape" });
    await run(50);
    expect(dialog()).toBeNull();
    expect(sheetOf()).toBeNull();
  });

  it("an answer that may be the server's stored one (review M1): in, with its entry, and the balance read here", async () => {
    const page = await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.wallet.balanceSantim = 5000; // the server's balance now
      },
      // Answered after the page's own wallet read lands (its balance is older): only the replay rule reads it again.
      seed: (client) =>
        joinedHere(client, lgTv, {
          balanceAfterSantim: 7500,
          mayBeReplay: true,
          answeredAt: Date.now() + 60_000,
        }),
    });
    expect(done()).toBeInTheDocument();
    expect(chip()).toBe("Paid ETB 10·balance ETB 50");
    expect(chip()).not.toContain("ETB 75");
    expect(reads(page.mock)).toContain("GET /wallet");
    expect(reads(page.mock)).not.toContain("GET /drops/{dropId}/me"); // the answer says in
  });

  it("a reload (no answer): nothing before GET /drops/{id}/me; the balance waits for its own read", async () => {
    const page = await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv, 1200);
        mock.db.wallet.balanceSantim = 7300;
      },
      hold: [`/drops/${lgTv}/me`, "/wallet"],
    });
    expect(dialog()).toBeInTheDocument();
    expect(done()).toBeNull(); // never "You're in!" before the server
    expect(screen.getByTestId("joined-loading")).toBeInTheDocument();
    page.release(`/drops/${lgTv}/me`);
    await run(300);
    expect(done()).toBeInTheDocument();
    expect(chip()).toMatch(/^Paid ETB 12·/); // the registration's own entry
    expect(screen.getByTestId("balance-pending")).toBeInTheDocument();
    expect(chip()).not.toContain("ETB 85"); // never the cached balance
    page.release("/wallet");
    await run(300);
    expect(chip()).toBe("Paid ETB 12·balance ETB 73");
  });

  it("a balance read that fails offers Try again, never a guessed number", async () => {
    let restore = () => {};
    await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.wallet.balanceSantim = 7500;
        const handler = mock.scenario("wallet:NETWORK");
        mock.handlers.unshift(handler);
        restore = () => mock.handlers.splice(mock.handlers.indexOf(handler), 1);
      },
    });
    await run(8000);
    expect(done()).toBeInTheDocument();
    expect(screen.queryByTestId("balance-pending")).toBeNull();
    expect(chip()).not.toMatch(/balance ETB/); // no cached or guessed balance next to Try again (review Q7, N1)
    restore();
    fireEvent.click(within(dialog()!).getByRole("button", { name: "Try again" }));
    await run(300);
    expect(chip()).toBe("Paid ETB 10·balance ETB 75");
  });

  it("a reload offline (GET /drops/{id}/me can't be reached): the phone page's offline state with Try again, never You're in!", async () => {
    await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.handlers.unshift(mock.scenario("myDrop:NETWORK"));
      },
    });
    await run(8000);
    expect(done()).toBeNull();
    expect(within(dialog()!).getByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(within(dialog()!).getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("a free entry reads Entry · Free", async () => {
    await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => joinedIn(mock, lgTv, 0),
    });
    expect(done()).toBeInTheDocument();
    expect(chip()).toMatch(/^Entry · Free·balance ETB 85$/);
  });

  it("the server doesn't list the user: it closes onto the drop page, never saying You're in!", async () => {
    await open(`code=${code}&sheet=joined`);
    expect(done()).toBeNull();
    expect(dialog()).toBeNull();
    expect(sheetOf()).toBeNull();
  });

  it("the SMS line only with drop alerts on and more than 15 minutes to the start (Answered 2)", async () => {
    await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = true;
      },
    });
    expect(
      within(dialog()!).getByText("We'll text you 15 minutes before it starts."),
    ).toBeInTheDocument();
  });

  it("with drop alerts off: no reminder line (the start is on the line above)", async () => {
    await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = false;
      },
    });
    expect(done()).toBeInTheDocument();
    expect(within(dialog()!).queryByText(/We'll text you/)).toBeNull();
    expect(within(dialog()!).queryByText(/The drop starts/)).toBeNull();
  });

  it("alerts on but 15 minutes or less to the start: no SMS line (no SMS for a join after T−15)", async () => {
    await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = true;
        mock.db.drops[lgTv]!.startAt = new Date(Date.now() + 10 * 60_000).toISOString();
      },
    });
    expect(done()).toBeInTheDocument();
    expect(within(dialog()!).queryByText(/We'll text you/)).toBeNull();
  });

  it("before the first pong no SMS line (never on this computer's clock), then the line once the server's clock is known", async () => {
    fake.refuse(60_000);
    await open(`code=${code}&sheet=joined`, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = true;
      },
    });
    expect(done()).toBeInTheDocument();
    expect(within(dialog()!).queryByText(/We'll text you/)).toBeNull();
    await run(70_000);
    expect(
      within(dialog()!).getByText("We'll text you 15 minutes before it starts."),
    ).toBeInTheDocument();
  });

  it("the drop starts while it is open: the socket's start replaces it with the room, once (the phone page's rule)", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    await open(`code=${code}&sheet=joined`, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(done()).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
    fake.push(story.started()); // the drop's read still says SCHEDULED
    await run(1000);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith(`/drop/live/?code=${code}`);
  });

  it("the drop is cancelled while it is open: it closes onto the drop page, which has the end", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    await open(`code=${code}&sheet=joined`, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(done()).toBeInTheDocument();
    fake.push(story.cancelled(0, -599));
    await run(1000);
    expect(done()).toBeNull();
    expect(dialog()).toBeNull();
    expect(sheetOf()).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("narrowed below 1024 px after the 201: the page stays joined, never Join again (the server said in)", async () => {
    const page = await open(`code=${code}&sheet=join`);
    await pay();
    expect(done()).toBeInTheDocument();
    // The phone layout's re-reads of the stale drop fail (a weak link): the page must not fall back to the old read.
    for (const name of [
      "dropByCode:NETWORK",
      "drop:NETWORK",
      "myDrop:NETWORK",
      "myDrops:NETWORK",
    ] as const)
      page.mock.handlers.unshift(page.mock.scenario(name));
    fireEvent.click(within(dialog()!).getByRole("button", { name: "Close" }));
    await run(300);
    wide = false; // this file's matchMedia stub has no change events: Detail's next tick reads the new width
    await run(1500);
    expect(screen.queryByTestId("panel")).toBeNull(); // the phone layout
    expect(screen.queryByRole("button", { name: /^Join/ })).toBeNull();
    expect(joins(page.mock)).toHaveLength(1);
  });

  it("a live drop's join is unchanged (Answered 3): the room with the 201's amount in the toast, never ?sheet=joined", async () => {
    const { galaxy } = FIXTURE_IDS;
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
    serve(fake, galaxy, [story.lobby(100, 2200)]);
    const page = await open(`code=${dropCode(galaxy)}&sheet=join`, {
      prepare: (mock) => {
        delete mock.db.myDrops[galaxy];
      },
    });
    fireEvent.click(within(dialog()!).getByRole("button", { name: /^Pay ETB \d+ & enter$/ }));
    await run(500);
    expect(joins(page.mock)).toHaveLength(1);
    // The join sheet's own entry is replaced (F58), as at phone width.
    expect(router.replace).toHaveBeenCalledWith(`/drop/live/?code=${dropCode(galaxy)}`);
    expect(useToasts.getState().toasts).toEqual([
      expect.objectContaining({
        title: "You're in.",
        body: expect.stringMatching(/^Entry ETB \d+ paid\./),
      }),
    ]);
    expect(sheetOf()).not.toBe("joined");
    expect(done()).toBeNull();
  });

  it("below 1024 px ?sheet=joined draws nothing (the phone's You're in is its own page)", async () => {
    wide = false;
    await open(`code=${code}&sheet=joined`, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument(); // the phone's drop page is drawn (review Q8)
    expect(dialog()).toBeNull();
    expect(done()).toBeNull();
  });

  it("below 1024 px Pay still lands on /drop/joined (AC4)", async () => {
    wide = false;
    await open(`code=${code}&sheet=join`);
    await pay();
    expect(router.replace).toHaveBeenCalledWith(`/drop/joined/?code=${code}`);
    expect(sheetOf()).toBe("join");
  });
});
