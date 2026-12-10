// F27c AC 2: C4 You're in says only what the server said after it opened. The cache holds what Detail read before the
// join (the join's refetches go out fire and forget), so the balance is the wallet read made here, the entry paid is
// `GET /drops/{id}/me`'s, the SMS line shows only with drop alerts on, and a player the server doesn't list as joined
// goes back to Detail — never on the cache's word.
import { createMockApi, FIXTURE_IDS, dropCode } from "@drop/api/mocks";
import { queryKeys, type Schemas } from "@drop/api";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { messages as joinCopy } from "@drop/i18n/messages/join";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { act, fireEvent, screen } from "@testing-library/react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DOUBLE_TAP_MS, forgetPayTap, markPayTap } from "./pay-tap";
import { dropHref } from "../../lib/links";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom, serve } from "../../test/live-room";
import { DESKTOP_QUERY } from "../../shell/use-desktop";
import { JoinedRoute } from "./joined-screen";
import { joinMutationKey, type JoinAnswer } from "./use-join";

let search = new URLSearchParams();
const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/joined/",
  useRouter: () => ({ push, replace, back: vi.fn() }),
  useSearchParams: () => search,
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    // A link that replaces the page (`replace`) says so, for the tests (F58).
    if (attributes.replace === true) attributes["data-replace"] = "";
    delete attributes.replace;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

type Mock = ReturnType<typeof createMockApi>;
const { lgTv, galaxy, won } = FIXTURE_IDS;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  push.mockReset();
  replace.mockReset();
});
afterEach(() => vi.useRealTimers());

/** What Detail's cache held before the join: what C4 finds when it mounts. */
function Seeded({ seed, children }: { seed: (client: QueryClient) => void; children: ReactNode }) {
  const client = useQueryClient();
  useState(() => seed(client));
  return children;
}

const joinedIn = (mock: Mock, id: string, entryPaidSantim = mock.db.drops[id]!.entryFeeSantim) => {
  mock.db.myDrops[id] = {
    registeredAt: new Date().toISOString(),
    entryPaidSantim,
    bidsUsed: 0,
    spentSantim: entryPaidSantim,
  };
};

const notJoined: Schemas["MyDropState"] = {
  isRegistered: false,
  entryPaidSantim: 0,
  bidsUsed: 0,
  bids: [], // 0.13.31: none when not registered
  maxBids: 10,
  spentSantim: 0,
  nextBidNumber: 1,
  nextFeeSantim: 200,
  isLeader: false,
};

/** One page load of `/drop/joined?id=`, the mock set up first; `hold` keeps a path's answer back until released. */
async function open(
  id: string,
  {
    prepare = () => {},
    seed = () => {},
    hold = [],
    locale = "en",
    signedOut = false,
  }: {
    prepare?: (mock: Mock) => void;
    seed?: (client: QueryClient, mock: Mock) => void;
    hold?: string[];
    locale?: "en" | "am";
    /** Outside telebirr: no session (F23a). */
    signedOut?: boolean;
  } = {},
) {
  search = new URLSearchParams({ code: dropCode(id) });
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const held = new Map<string, () => void>();
  const gates = new Map(
    hold.map((path) => [path, new Promise<void>((resolve) => held.set(path, resolve))]),
  );
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    locale,
    copy: PAGE_MESSAGES.joined,
    delay: (path) => gates.get(path),
    ...(signedOut
      ? { bridge: () => Object.assign(createMockTelebirr(), { isInTelebirr: () => false }) }
      : {}),
    route: (deps) => (
      <Seeded seed={(client) => seed(client, mock)}>
        <JoinedRoute api={deps.api} session={deps.session} />
      </Seeded>
    ),
  });
  await run(300);
  return { ...room, mock, release: (path: string) => held.get(path)!() };
}

const title = () => screen.queryByRole("heading", { level: 1, name: "You're in!" });
/** The mock answers `name` (`wallet:NETWORK`…) until `restore()`: in front of its own handlers. */
const failing = (mock: Mock, name: Parameters<Mock["scenario"]>[0]) => {
  const handler = mock.scenario(name);
  mock.handlers.unshift(handler);
  return () => mock.handlers.splice(mock.handlers.indexOf(handler), 1);
};
/** Long enough for a query's two retries (1 s, then 2 s) to fail too. */
const RETRIES_MS = 8000;

/** This page load's join of `id` (Detail's 201), as the mutation cache holds it; `current`: the tapper still on screen. */
const joinedHere = (client: QueryClient, id: string, answer: Partial<JoinAnswer>, current = true) =>
  client.getMutationCache().build(
    client,
    { mutationKey: joinMutationKey(id) },
    {
      context: undefined,
      data: {
        dropId: id,
        entryFeeSantim: 1000,
        balanceAfterSantim: 6100,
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
      variables: { as: { current: () => current, middleware: [] } },
      submittedAt: Date.now(),
    },
  );

describe("From 1024 px: the drop page's pop-up in this page's place (F107b, Answered 4)", () => {
  const native = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = ((media: string) => ({
      matches: media === DESKTOP_QUERY,
      media,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    window.matchMedia = native;
  });

  it("replaces itself with /drop?code=…&sheet=joined: no phone page, no reads of its own (the drop page reads)", async () => {
    const page = await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(`/drop/?code=${dropCode(lgTv)}&sheet=joined`);
    expect(title()).toBeNull();
    expect(screen.queryByRole("link", { name: "Go to waiting room" })).toBeNull();
    expect(
      page.mock.log.filter(
        (entry) => entry.op === "GET /drops/{dropId}/me" || entry.op === "GET /wallet",
      ),
    ).toEqual([]);
  });
});

describe("You're in after this page load's join (F57c D2)", () => {
  const reads = (mock: Mock) =>
    mock.log
      .filter((entry) => entry.op === "GET /drops/{dropId}/me" || entry.op === "GET /wallet")
      .map((entry) => entry.op);

  it("reads nothing: You're in, the entry and the balance after it, from the join's answer (not Detail's cached wallet)", async () => {
    const page = await open(lgTv, {
      prepare: (mock) => joinedIn(mock, lgTv, 1500), // the server's own read would say ETB 15
      seed: (client, mock) => {
        // Detail's wallet from before the join (review S1): older than the answer, never shown.
        client.setQueryData(
          queryKeys.wallet,
          { ...mock.db.wallet, balanceSantim: 8500 },
          { updatedAt: Date.now() - 5000 },
        );
        joinedHere(client, lgTv, { entryFeeSantim: 1200, balanceAfterSantim: 6100 });
      },
    });
    expect(title()).toBeInTheDocument();
    expect(screen.getByText("Entry paid").parentElement).toHaveTextContent(/^Entry paidETB 12$/);
    expect(screen.getByText("ETB 61")).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
    expect(reads(page.mock)).toEqual([]);
  });

  it.each([
    ["higher", 17_500, "ETB 175"],
    ["lower", 5_000, "ETB 50"],
  ])(
    "an answer that may be the server's stored one (review M1): in, with its entry, and the balance read here (%s than its)",
    async (_, now, shown) => {
      const page = await open(lgTv, {
        prepare: (mock) => {
          joinedIn(mock, lgTv);
          mock.db.wallet.balanceSantim = now; // the server's balance now
        },
        seed: (client) =>
          joinedHere(client, lgTv, {
            entryFeeSantim: 1000,
            balanceAfterSantim: 7500,
            mayBeReplay: true,
          }),
      });
      await run(300);
      expect(title()).toBeInTheDocument();
      expect(screen.getByText("Entry paid").parentElement).toHaveTextContent(/^Entry paidETB 10$/);
      expect(screen.getByText(shown)).toBeInTheDocument();
      expect(screen.queryByText("ETB 75")).toBeNull(); // the stored answer's balance, from then
      expect(reads(page.mock)).toEqual(["GET /wallet"]); // not the drop's /me: the answer says in
    },
  );

  it("a wallet read or write newer than the join's answer wins for the balance", async () => {
    await open(lgTv, {
      seed: (client, mock) => {
        joinedHere(client, lgTv, { balanceAfterSantim: 6100, answeredAt: Date.now() - 1000 });
        client.setQueryData(queryKeys.wallet, { ...mock.db.wallet, balanceSantim: 5900 });
      },
    });
    expect(title()).toBeInTheDocument();
    expect(screen.getByText("ETB 59")).toBeInTheDocument();
    expect(screen.queryByText("ETB 61")).toBeNull();
  });

  it("opened without it (a reload, a link): reads /drops/{id}/me and /wallet as before", async () => {
    const page = await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(title()).toBeInTheDocument();
    expect(reads(page.mock).sort()).toEqual(["GET /drops/{dropId}/me", "GET /wallet"]);
  });

  it("a join another identity tapped (a hand-over since) doesn't count: the page reads", async () => {
    const page = await open(lgTv, {
      prepare: (mock) => joinedIn(mock, lgTv),
      seed: (client) => joinedHere(client, lgTv, {}, false),
    });
    expect(title()).toBeInTheDocument();
    expect(reads(page.mock).sort()).toEqual(["GET /drops/{dropId}/me", "GET /wallet"]);
  });
});

describe("You're in (C4, F27c AC 2)", () => {
  it("the balance is a wallet read made after You're in opened, never the cached one", async () => {
    const page = await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.wallet.balanceSantim = 7500; // the server's, after the entry
      },
      // Detail read ETB 85 before the join; the join's refetch hasn't landed.
      seed: (client, mock) =>
        client.setQueryData(queryKeys.wallet, { ...mock.db.wallet, balanceSantim: 8500 }),
      hold: ["/wallet"],
    });
    expect(title()).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
    expect(screen.queryByText("ETB 75")).toBeNull();
    expect(screen.getByTestId("balance-pending")).toBeInTheDocument();
    page.release("/wallet");
    await run(300);
    expect(screen.getByText("ETB 75")).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
  });

  it("Go to waiting room hands over in place: You're in leaves history, so Back from the waiting room is Detail (F58 scope 6)", async () => {
    await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(title()).toBeInTheDocument();
    const toWaiting = screen.getByRole("link", { name: "Go to waiting room" });
    expect(toWaiting).toHaveAttribute("href", `/drop/wait/?code=${dropCode(lgTv)}`);
    expect(toWaiting).toHaveAttribute("data-replace");
    // The other way on stays a push (not in the owner's ask).
    expect(screen.getByRole("link", { name: /other drops/i })).not.toHaveAttribute("data-replace");
  });

  it("opened within a double tap's window of the Pay tap: Go to waiting room is disabled, then the link once the window has passed (F66a, QA2; the PM: ≤ 400 ms)", async () => {
    markPayTap(); // Detail's Pay, at the tap
    try {
      await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) }); // You're in, 300 ms after the tap
      expect(screen.queryByRole("link", { name: "Go to waiting room" })).toBeNull();
      expect(screen.getByRole("button", { name: "Go to waiting room" })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
      await run(DOUBLE_TAP_MS - 300);
      expect(screen.getByRole("link", { name: "Go to waiting room" })).toBeInTheDocument();
    } finally {
      forgetPayTap();
    }
  });

  it("opened with no Pay tap just before (a reload, a link): Go to waiting room is the link at once", async () => {
    await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(screen.getByRole("link", { name: "Go to waiting room" })).toBeInTheDocument();
  });

  it("entry paid is the server's (`entryPaidSantim`), not the drop's fee", async () => {
    await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv, 1500) });
    expect(title()).toBeInTheDocument();
    expect(screen.getByText("Entry paid").parentElement).toHaveTextContent(/^Entry paidETB 15$/);
    expect(screen.queryByText("ETB 10")).toBeNull(); // the drop's own fee
  });

  // The owner (29 Nov 2026; F12c AC 3): a free entry says Free, never "ETB 0" (the lines read from the messages).
  it.each(["en", "am"] as const)(
    "a free entry (%s): the row is Entry · Free, never ETB 0",
    async (locale) => {
      const j = joinCopy[locale];
      await open(lgTv, {
        locale,
        prepare: (mock) => {
          mock.db.drops[lgTv]!.entryFeeSantim = 0;
          joinedIn(mock, lgTv, 0);
        },
      });
      expect(screen.getByText(j.joined.entryFreeL).parentElement).toHaveTextContent(
        new RegExp(`^${j.joined.entryFreeL}${j.sheet.free}$`),
      );
      expect(screen.queryByText(j.joined.paidL)).toBeNull();
      expect(document.body.textContent).not.toMatch(/ETB[\s\u00a0]0(?![\d.,])/);
    },
  );

  it("the SMS line only with drop alerts on; otherwise when it starts", async () => {
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = true;
      },
    });
    expect(screen.getByText("We'll text you 15 minutes before it starts.")).toBeInTheDocument();
    expect(screen.queryByText(/^The drop starts/)).toBeNull();
  });

  it("alerts on but 15 minutes or less to the start (0.13.21: no SMS for a join after T−15): the start, no promise", async () => {
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = true;
        mock.db.drops[lgTv]!.startAt = new Date(Date.now() + 10 * 60_000).toISOString();
      },
    });
    expect(screen.getByText(/^The drop starts .+\.$/)).toBeInTheDocument();
    expect(screen.queryByText("We'll text you 15 minutes before it starts.")).toBeNull();
  });

  it("with drop alerts off: no SMS promise, the start instead", async () => {
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.me.preferences.smsReminders = false;
      },
    });
    expect(screen.getByText(/^The drop starts .+\.$/)).toBeInTheDocument();
    expect(screen.queryByText("We'll text you 15 minutes before it starts.")).toBeNull();
  });

  it("Invite a friend opens G6 at ?sheet=share (F31b), the sheet with the drop's link", async () => {
    const first = await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) });
    fireEvent.click(screen.getByRole("button", { name: "Invite a friend" }));
    expect(replace).toHaveBeenLastCalledWith(
      expect.stringMatching(/^\/drop\/joined\/\?code=[^&]+&sheet=share$/),
      { scroll: false },
    );
    // The URL now says so: the sheet opens over You're in.
    search = new URLSearchParams({ code: dropCode(lgTv), sheet: "share" });
    first.remount();
    await run(300);
    const { mock } = first;
    const sheet = screen.getByRole("dialog", { name: "Share this drop" });
    const telegram = sheet.querySelector('[data-target="telegram"]')!.getAttribute("href")!;
    expect(decodeURIComponent(telegram)).toContain(
      `https://drop.test/d/${mock.db.drops[lgTv]!.code}`,
    );
  });

  it("not joined → back to Detail, and You're in never shows", async () => {
    const { mock } = await open(lgTv, { prepare: (mock) => delete mock.db.myDrops[lgTv] });
    expect(replace).toHaveBeenCalledWith(dropHref("/drop", mock.db.drops[lgTv]!));
    expect(title()).toBeNull();
  });

  it("a cached `isRegistered: false` from before the join doesn't bounce a joiner: only the read made here decides", async () => {
    const page = await open(lgTv, {
      prepare: (mock) => joinedIn(mock, lgTv),
      seed: (client) => client.setQueryData(queryKeys.dropMe(lgTv), notJoined),
      hold: [`/drops/${lgTv}/me`],
    });
    expect(replace).not.toHaveBeenCalled();
    expect(title()).toBeNull(); // nothing says joined before the server does (rule 2)
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Drop details");
    page.release(`/drops/${lgTv}/me`);
    await run(300);
    expect(title()).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("a drop that is already running goes to the room", async () => {
    await open(galaxy, { prepare: (mock) => joinedIn(mock, galaxy) });
    expect(replace).toHaveBeenCalledWith(`/drop/live/?code=${dropCode(galaxy)}`);
    expect(title()).toBeNull();
  });

  it("a refetch that fails after You're in showed keeps it on screen, the balance too (review Q1, L3)", async () => {
    const page = await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.wallet.balanceSantim = 7500;
      },
    });
    expect(title()).toBeInTheDocument();
    expect(screen.getByText("ETB 75")).toBeInTheDocument();
    // Back from another app on a weak link: the focus refetch (or the socket's re-read) fails every time.
    for (const name of ["myDrop:NETWORK", "wallet:NETWORK", "drop:NETWORK"] as const) {
      failing(page.mock, name);
    }
    void page.client.invalidateQueries({ queryKey: queryKeys.dropAll(lgTv) });
    void page.client.invalidateQueries({ queryKey: queryKeys.wallet });
    await run(RETRIES_MS);
    expect(title()).toBeInTheDocument();
    expect(screen.getByText("ETB 75")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "You're offline" })).toBeNull();
  });

  it("a wallet read that fails offers Try again, never the cached balance (review M1, Q2)", async () => {
    let restore = () => {};
    const page = await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.wallet.balanceSantim = 7500;
        restore = failing(mock, "wallet:NETWORK");
      },
      seed: (client, mock) =>
        client.setQueryData(queryKeys.wallet, { ...mock.db.wallet, balanceSantim: 8500 }),
    });
    await run(RETRIES_MS);
    expect(title()).toBeInTheDocument();
    expect(screen.queryByText("ETB 85")).toBeNull();
    expect(screen.queryByTestId("balance-pending")).toBeNull();
    restore();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await run(300);
    expect(screen.getByText("ETB 75")).toBeInTheDocument();
    expect(page.mock.log.filter((entry) => entry.op === "GET /wallet").length).toBeGreaterThan(1);
  });

  it("signed out → the sign-in sheet with the way back, once: You're in is a protected route (review Q3, Q4; F33a)", async () => {
    await open(lgTv, { signedOut: true });
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenLastCalledWith(
      expect.stringMatching(/^\/\?sheet=signin&step=start&reason=general&next=%2Fdrop%2Fjoined%2F/),
    );
    expect(title()).toBeNull();
  });

  it("the drop's read fails and the server doesn't list the user: Detail by the page's code, never Home (F41 Q1)", async () => {
    await open(lgTv, { prepare: (mock) => void failing(mock, "drop:FORBIDDEN") });
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenLastCalledWith(`/drop/?code=${dropCode(lgTv)}`);
  });

  it("a drop that has ended → Detail, whose bar has the result (review Q3)", async () => {
    const { mock } = await open(won, { prepare: (mock) => joinedIn(mock, won) });
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenLastCalledWith(dropHref("/drop", mock.db.drops[won]!));
    expect(title()).toBeNull();
  });

  it("no drop to show: offline with Try again, or the generic error (review Q3)", async () => {
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        // F57b: a page opened by its code reads the drop once, by the code (its answer seeds the drop's read).
        failing(mock, "dropByCode:NETWORK");
        failing(mock, "drop:NETWORK");
      },
    });
    await run(RETRIES_MS);
    expect(screen.getByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(title()).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it("a refused drop read shows the generic error with Try again (review Q3)", async () => {
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        failing(mock, "dropByCode:FORBIDDEN"); // F57b: the drop's one read, by its code
        failing(mock, "drop:FORBIDDEN");
      },
    });
    await run(RETRIES_MS);
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(title()).toBeNull();
  });

  it("Starts-in is on the server's clock: the pong's offset, not the phone's (review L1)", async () => {
    fake = createFakeLive({ serverOffsetMs: 90_000 }); // the server is 90 s ahead of the phone
    const startMs = Date.now() + 7_530_000; // 2 h 5 min 30 s on the phone's clock: 2 h 4 min 0 s on the server's
    await open(lgTv, {
      prepare: (mock) => {
        joinedIn(mock, lgTv);
        mock.db.drops[lgTv]!.startAt = new Date(startMs).toISOString();
      },
    });
    // 2.5 s in all since the page opened: mid-second, so the shown second doesn't depend on the ticker's phase (the page
    // mounts after its ?code= lookup, F41).
    await run(2200);
    expect(Date.now() - (startMs - 7_530_000)).toBe(2500);
    expect(screen.getByRole("timer")).toHaveAttribute("aria-label", "2 hrs 3 min 58 sec"); // the phone's: 2 hrs 5 min 28 sec
  });

  it("the drop starts while You're in is open: the socket's start goes to the room, even before the drop's re-read agrees (review L1, L2)", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const page = await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(title()).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    fake.push(story.started()); // REST still says SCHEDULED (a lagging read)
    await run(1000);
    // The drop's own read takes the event's status (F71): nothing needs reading again for it.
    expect(page.client.getQueryData<{ status: string }>(queryKeys.drop(lgTv))?.status).toBe("LIVE");
    expect(replace).toHaveBeenCalledWith(`/drop/live/?code=${dropCode(lgTv)}`);
  });

  it("the drop ends while You're in is open: neither the drop nor drop/me is read again (F75b, the review's R5)", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const page = await open(lgTv, { prepare: (mock) => joinedIn(mock, lgTv) });
    expect(title()).toBeInTheDocument();
    const reads = (op: string) => page.mock.log.filter((entry) => entry.op === op).length;
    const drop = reads("GET /drops/{dropId}");
    const mine = reads("GET /drops/{dropId}/me");
    fake.push(story.cancelled(0, -599));
    await run(5_000);
    expect(reads("GET /drops/{dropId}")).toBe(drop);
    // The cancel's money (the refund) is the live store's one spread read of drop/me (lib/live.tsx, F75's until request
    // 026's final `you`): not You're in's.
    expect(reads("GET /drops/{dropId}/me")).toBe(mine + 1);
  });
});
