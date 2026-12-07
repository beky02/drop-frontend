// F27b (F27 AC 4's screen half, 5's views, 7, 8): V2 Detail and its join sheet on the app's wiring and the fake live
// server — the tick gates Pay and its body reaches the server, a live join lands in the room with the 201's amount in
// the toast and no sheet, the limit meter only with safer play on, each refusal's view with no "not charged" line, and
// the links by `?code=`.
import { dropsQuery, queryKeys, type Schemas } from "@drop/api";
import { createMockApi, FIXTURE_IDS, dropCode } from "@drop/api/mocks";
import { messages as dropDetailCopy } from "@drop/i18n/messages/dropDetail";
import { messages as dropMoreCopy } from "@drop/i18n/messages/dropMore";
import { messages as joinCopy } from "@drop/i18n/messages/join";
import { createTelebirrBridge } from "@drop/telebirr";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { dropHref } from "../../lib/links";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useToasts } from "../../state/toasts";
import { renderLiveRoom, serve } from "../../test/live-room";
import { DropDetailRoute, SHARED_DROP_AGE_MS } from "./drop-detail";

let search = new URLSearchParams();
const push = vi.fn();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
  useRouter: () => ({ push, replace, back: vi.fn() }),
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

// Detail's lazy chunks (F90: the lower blocks and the sheets) are loaded once here: their first import is real time, which
// a test's fake clock can't wait for, so a loaded machine would race it. In the app they load as the page renders.
beforeAll(async () => {
  await Promise.all([import("./detail-more"), import("./detail-sheets")]);
});
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const { galaxy, lgTv } = FIXTURE_IDS;

beforeEach(() => {
  // The join keys and their open sends live in sessionStorage (they outlive a reload): one test's must not reach the next.
  window.sessionStorage.clear();
  // Nor a sheet's own history entry (F58): each test starts on an entry the app didn't stack.
  window.history.replaceState(null, "", "/");
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, galaxy, [story.lobby(100, 2200)]);
  push.mockReset();
  replace.mockReset();
  useToasts.setState(useToasts.getInitialState(), true);
});
afterEach(() => vi.useRealTimers());

async function open(
  query: string,
  prepare: (mock: ReturnType<typeof createMockApi>) => void = () => {},
  locale: "en" | "am" = "en",
  delay?: (path: string) => Promise<void> | undefined,
) {
  search = new URLSearchParams(query);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    locale,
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

describe("a signed-out visitor (the owner, 29 Nov 2026; F36)", () => {
  it("the bar's one button is Log in or sign up: the sign-in sheet over this drop, on to its join sheet (F79)", async () => {
    search = new URLSearchParams(`code=${dropCode(lgTv)}`);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    await renderLiveRoom(fake, {
      mock,
      mocked: true,
      copy: PAGE_MESSAGES.drop,
      bridge: () => createTelebirrBridge(undefined) as never, // outside telebirr: no session
      route: (deps) => <DropDetailRoute api={deps.api} session={deps.session} />,
    });
    await run(300);
    await run(300);
    const code = mock.db.drops[lgTv]!.code!;
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    window.history.replaceState(null, "", `/drop/?code=${code}`);
    const before = window.history.length;
    fireEvent.click(screen.getByRole("button", { name: "Log in or sign up" }));
    // Its own entry over the drop (Back closes it), saying why, and the join sheet once signed in.
    expect(window.history.length).toBe(before + 1);
    const opened = new URLSearchParams(window.location.search);
    expect(window.location.pathname).toBe("/drop/");
    expect(opened.get("sheet")).toBe("signin");
    expect(opened.get("reason")).toBe("join");
    expect(opened.get("next")).toBe(`/drop/?code=${code}&sheet=join`);
  });
});

describe("joined from the user's own reads (B31; F64 AC 2)", () => {
  it("the bar says Open waiting room from the user's /me/drops; the drop's read went without the token", async () => {
    const { mock } = await open(`code=${dropCode(lgTv)}`, (mock) => {
      mock.db.myDrops[lgTv] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 1000,
        bidsUsed: 0,
        spentSantim: 1000,
      };
    });
    await run(500);
    expect(screen.getByRole("link", { name: "Open waiting room" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    const reads = mock.log.filter((entry) => entry.op === "GET /drops/by-code/{code}");
    expect(reads).toHaveLength(1);
    expect(reads[0]!.authenticated).toBe(false);
    expect(mock.log.some((entry) => entry.op === "GET /me/drops")).toBe(true);
  });

  it("while the user's own read is out, no Join: the page waits for it (never a Join on a drop they are in)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const { mock } = await open(
      `code=${dropCode(lgTv)}`,
      (mock) => {
        mock.db.myDrops[lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: 1000,
          bidsUsed: 0,
          spentSantim: 1000,
        };
      },
      "en",
      (path) => (path === "/me/drops" ? held : undefined),
    );
    await run(1000);
    // The drop is in (its one read, by code): the page waits on My drops alone, as Detail's loading (review Q2).
    expect(mock.log.some((entry) => entry.op === "GET /drops/by-code/{code}")).toBe(true);
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Open waiting room" })).toBeNull();
    act(() => release());
    await run(500);
    expect(screen.getByRole("link", { name: "Open waiting room" })).toBeInTheDocument();
  });

  it("the user's own read refused: the bar shows without 'joined' (the Join stays the server's word), never a held page (review Q3)", async () => {
    await open(`code=${dropCode(lgTv)}`, (mock) => {
      mock.handlers.unshift(mock.scenario("myDrops:FORBIDDEN"));
    });
    await run(500);
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
    expect(screen.getByRole("button", { name: /Join/ })).toBeInTheDocument();
  });
});

describe("Detail's join sheet (F27b)", () => {
  it("the tick gates Pay; ticked, the body reaches the server and a pay join lands on You're in (C4, F27c)", async () => {
    const { mock } = await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => {
      mock.db.me.entryFeeAcknowledged = false;
    });
    const pay = within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" });
    expect(pay).toHaveAttribute("aria-disabled", "true");
    // The server records the tick (0.13.18): asked only on the first join, said always (the gate went, review C6).
    expect(within(sheet()).getByText("(Asked only on your first join.)")).toBeInTheDocument();
    fireEvent.click(within(sheet()).getByRole("checkbox", { name: /Entry fees aren't refunded/ }));
    expect(pay).not.toHaveAttribute("aria-disabled", "true");
    fireEvent.click(pay);
    await run(300);
    expect(joins(mock)).toHaveLength(1);
    expect(mock.db.me.entryFeeAcknowledged).toBe(true); // the server recorded the tick: the body reached it
    expect(push).toHaveBeenCalledWith(dropHref("/drop/joined", mock.db.drops[lgTv]!));
  });

  it("acknowledged once: no tick, Pay at once", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`);
    expect(within(sheet()).queryByRole("checkbox")).toBeNull();
    expect(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  /** Detail's lobby (not joined) with the server's phase as given. */
  const lobbyWith = async (phase: { index: number; kind: "LAST" | null; resetS: number }) => {
    fake = createFakeLive();
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
    serve(fake, galaxy, [story.lobby(100, 2200, { phase })]);
    return open(`code=${dropCode(galaxy)}`, (mock) => {
      delete mock.db.myDrops[galaxy];
    });
  };

  it("the lobby's phase word is its kind's, never the index's: phase 1 named LAST is Last call, in red (F46 AC 2)", async () => {
    await lobbyWith({ index: 1, kind: "LAST", resetS: 10 });
    expect(document.querySelector("[data-panel]")).toHaveAttribute("data-panel", "final");
    expect(screen.getByRole("main").textContent).toMatch(/Last call/);
  });

  it("a null kind in the lobby (a 6–8-phase drop, 0.13.28): no word, no red, the clock still there (F46 AC 2)", async () => {
    await lobbyWith({ index: 2, kind: null, resetS: 60 });
    expect(document.querySelector("[data-panel]")).toHaveAttribute("data-panel", "normal");
    expect(screen.getByRole("main").textContent).not.toMatch(/Warm-up|Heating|Hot|Final|Last call/);
    expect(document.querySelector("[data-digits]")).not.toBeNull();
  });

  it("a live join lands in the room with the 201's amount in the toast, and no sheet (F27 AC 7)", async () => {
    const { mock } = await open(`code=${dropCode(galaxy)}&sheet=join`, (mock) => {
      delete mock.db.myDrops[galaxy];
      mock.db.drops[galaxy]!.entryFeeSantim = 2000;
      mock.db.drops[galaxy]!.maxSpendSantim += 1000;
    });
    expect(within(sheet()).getByText("Join the live drop")).toBeInTheDocument();
    expect(within(sheet()).getByText(/already running/)).toBeInTheDocument(); // the live warning
    expect(within(sheet()).getByText("Most this drop can cost")).toBeInTheDocument();
    expect(within(sheet()).getByText("ETB 178")).toBeInTheDocument(); // maxSpendSantim, the drop's
    // The fee moved on the server after the page read it: the toast says what the 201 charged, not the page.
    mock.db.drops[galaxy]!.entryFeeSantim = 2500;
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 20 & enter" }));
    await run(300);
    expect(joins(mock)).toHaveLength(1);
    expect(push).toHaveBeenCalledWith(`/drop/live/?code=${dropCode(galaxy)}`);
    expect(useToasts.getState().toasts).toEqual([
      expect.objectContaining({
        title: "You're in.",
        body: "Entry ETB 25 paid. Tap Bid when you are ready.",
      }),
    ]);
  });

  it("a live join confirmed only by the re-read (both answers lost): the room once, the server's entry in the toast (F28b AC5)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const room = await open(
      `code=${dropCode(galaxy)}&sheet=join`,
      (mock) => {
        delete mock.db.myDrops[galaxy];
      },
      "en",
      (path) => (path === `/drops/${galaxy}/me` ? held : undefined),
    );
    // The first send is carried out and its answer lost; the one resend (the same key) gets no answer either.
    room.use("join:LOST", { once: true });
    room.use("join:NETWORK", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & enter" }));
    await run(3000);
    expect(joins(room.mock)).toHaveLength(2);
    const [first, resend] = joins(room.mock);
    expect(resend!.idempotencyKey).toBe(first!.idempotencyKey); // one key for the tap (rule 5)
    expect(room.mock.db.myDrops[galaxy]).toBeDefined(); // the server has the join
    expect(push).not.toHaveBeenCalled(); // it waits for the server's own record of the entry
    // What the server recorded, here not the page's ETB 10: the toast says what was paid.
    room.mock.db.myDrops[galaxy]!.entryPaidSantim = 1500;
    act(() => release());
    await run(300);
    expect(push.mock.calls).toEqual([[`/drop/live/?code=${dropCode(galaxy)}`]]);
    expect(useToasts.getState().toasts).toEqual([
      expect.objectContaining({
        title: "You're in.",
        body: "Entry ETB 15 paid. Tap Bid when you are ready.",
      }),
    ]);
    // A later read with a new answer doesn't go on again: once per Pay.
    room.mock.db.myDrops[galaxy]!.bidsUsed = 1;
    await act(() => room.client.invalidateQueries());
    await run(300);
    expect(push).toHaveBeenCalledTimes(1);
    expect(useToasts.getState().toasts).toHaveLength(1);
  });

  it("Pay again while the re-read is on its way: one 'paid' toast, the room once (review M1)", async () => {
    // From the first tap on, the re-read that says whether the user is in (My drops since the drop's read is shared,
    // F64) is held (the sheet still shows Pay: its Try again, the same key); the second tap's send is held too, so the
    // re-read lands first and the replayed 201 after it.
    let tap = 0;
    let releaseRead!: () => void;
    const read = new Promise<void>((resolve) => (releaseRead = resolve));
    let releaseSend!: () => void;
    const send = new Promise<void>((resolve) => (releaseSend = resolve));
    const room = await open(
      `code=${dropCode(galaxy)}&sheet=join`,
      (mock) => {
        delete mock.db.myDrops[galaxy];
      },
      "en",
      (path) =>
        tap > 0 && path === "/me/drops"
          ? read
          : tap > 1 && path === `/drops/${galaxy}/registrations`
            ? send
            : undefined,
    );
    room.use("join:LOST", { once: true });
    room.use("join:NETWORK", { once: true });
    const pay = () => {
      tap += 1;
      fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & enter" }));
    };
    pay();
    await run(3000);
    expect(push).not.toHaveBeenCalled(); // no answer, and the re-read is on its way
    pay(); // again: its stored 201 replayed, held
    await run(500);
    act(() => releaseRead()); // the first tap's re-read lands: registered
    await run(1000);
    act(() => releaseSend()); // then the second tap's 201
    await run(1000);
    expect(push.mock.calls).toEqual([[`/drop/live/?code=${dropCode(galaxy)}`]]);
    expect(useToasts.getState().toasts).toHaveLength(1);
    const keys = joins(room.mock).map((entry) => entry.idempotencyKey);
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1); // every send of this join, one key
  });

  it("the sheet closed while the re-read is out: no move later without a tap (review Q6)", async () => {
    let holding = false;
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const room = await open(
      `code=${dropCode(galaxy)}&sheet=join`,
      (mock) => {
        delete mock.db.myDrops[galaxy];
      },
      "en",
      // The re-read that says whether the user is in: My drops (the drop's read is shared, F64).
      (path) => (holding && path === "/me/drops" ? held : undefined),
    );
    room.use("join:LOST", { once: true });
    room.use("join:NETWORK", { once: true });
    holding = true;
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & enter" }));
    await run(3000);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Close" }));
    act(() => release()); // the re-read lands after: registered
    await run(1000);
    expect(push).not.toHaveBeenCalled();
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it("a refusal that charged nothing never goes on, even when the drop reads registered (joined elsewhere; M3)", async () => {
    const room = await open(`code=${dropCode(galaxy)}&sheet=join`, (mock) => {
      delete mock.db.myDrops[galaxy];
    });
    room.use("join:INSUFFICIENT_FUNDS", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & enter" }));
    // Joined on another device meanwhile: the join's re-read says registered.
    room.mock.db.myDrops[galaxy] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
    await run(3000);
    expect(push).not.toHaveBeenCalled();
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it("a scheduled join confirmed only by the re-read: You're in (C4), as a 201 (F28b AC5)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.use("join:LOST", { once: true });
    room.use("join:NETWORK", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(3000);
    expect(room.mock.db.myDrops[lgTv]).toBeDefined();
    expect(push.mock.calls).toEqual([[dropHref("/drop/joined", room.mock.db.drops[lgTv]!)]]);
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it("no answer and the re-read says not in: Detail stays, no toast, the offline line (F28b AC5)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.use("join:NETWORK", { once: true });
    room.use("join:NETWORK", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(3000);
    expect(room.mock.db.myDrops[lgTv]).toBeUndefined();
    expect(push).not.toHaveBeenCalled();
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it("no limit meter while safer play is off; the meter with it on (F27 AC 8)", async () => {
    const off = await open(`code=${dropCode(lgTv)}&sheet=join`);
    expect(screen.queryByTestId("limit-meter")).toBeNull();
    off.view.unmount();
    await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => {
      mock.db.config.flags.saferPlay = true;
    });
    expect(screen.getByTestId("limit-meter")).toHaveTextContent("Today's spending limit");
  });

  it.each([
    ["FLAG_OFF", "join:FLAG_OFF", "Bidding is switched off right now."],
    ["EXCLUDED", "join:EXCLUDED", "We couldn't add you to this drop. Please try again later."],
    ["no answer", "join:NETWORK", "You're offline"],
  ] as const)(
    "%s: its line, and no 'not charged' line (the owner, 27 Nov)",
    async (_, scenario, line) => {
      const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
      room.use(scenario);
      fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
      await run(2000);
      const alert = within(sheet()).getByRole("alert");
      expect(alert).toHaveTextContent(line);
      expect(sheet().textContent).not.toMatch(/charged/i);
    },
  );

  it("ENTRY_FEE_ACK_REQUIRED: the tick shows (the server decides, whatever /me said), Pay waits for it", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.use("join:ENTRY_FEE_ACK_REQUIRED", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500);
    expect(
      within(sheet()).getByRole("checkbox", { name: /Entry fees aren't refunded/ }),
    ).toBeInTheDocument();
    expect(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("INSUFFICIENT_FUNDS in phase 1: the demo line, no Pay", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.use("join:INSUFFICIENT_FUNDS");
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500);
    expect(within(sheet()).getByRole("alert")).toHaveTextContent(
      "Your demo balance is used up. Ask the DROP team for more.",
    );
    expect(within(sheet()).queryByRole("button", { name: /Pay/ })).toBeNull();
  });

  it("JOIN_CLOSED: the sheet closes (the page follows the drop read again)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    const closing = vi.spyOn(window.history, "replaceState");
    room.use("join:JOIN_CLOSED", { once: true });
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(500);
    // Closed as phone Back would (F58): here an entry nothing was stacked under, so the sheet leaves the URL in place.
    expect(closing).toHaveBeenLastCalledWith({}, "", expect.not.stringContaining("sheet="));
  });
});

describe("review fixes (F27b)", () => {
  it("a balance below the fee never shows a negative 'after' (review M1)", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => {
      mock.db.wallet.balanceSantim = 600;
    });
    expect(sheet().textContent).not.toMatch(/−|-ETB/);
    expect(within(sheet()).queryByText("From your balance")).toBeNull();
    expect(within(sheet()).getByText(/Your demo balance is used up/)).toBeInTheDocument();
  });

  it("the limit meter claims 'plenty left' only when the day's limit covers the max spend (review M2)", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => {
      mock.db.config.flags.saferPlay = true;
      mock.db.me.limits.dailyLimitSantim = 30_000;
      mock.db.me.limits.todaySpentSantim = 29_000; // ETB 10 left, the drop can cost ETB 168
    });
    const meter = screen.getByTestId("limit-meter");
    expect(meter).toHaveTextContent("Today's spending limit");
    expect(meter.textContent).not.toMatch(/Plenty left/);
  });

  it("the limit meter says 'plenty left', with the max spend, when the day's limit covers it (F12a M2)", async () => {
    const { mock } = await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => {
      mock.db.config.flags.saferPlay = true;
      mock.db.me.limits.dailyLimitSantim = 50_000;
      mock.db.me.limits.todaySpentSantim = 0; // ETB 500 left, the drop can cost ETB 168
    });
    expect(mock.db.drops[lgTv]!.maxSpendSantim).toBe(16_800);
    const meter = screen.getByTestId("limit-meter");
    // The join sheet's line word for word, read from the messages: the whole element, not a part of it.
    expect(
      within(meter).getByText(joinCopy.en.sheet.limitOk.replace("{maxSpend}", "ETB 168")),
    ).toBeInTheDocument();
  });

  it("JOIN_CLOSED and the drop read again as ended: the bar says nothing was charged (review S2/M3)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.mock.db.drops[lgTv]!.status = "AWARDED"; // it ended before the tap reached the server
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(1000);
    expect(
      screen.getByText("This drop ended before you joined, so nothing was charged."),
    ).toBeInTheDocument();
  });

  it("JOIN_CLOSED after a send that may have charged: no 'nothing was charged' (review S2/M3)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.use("join:NETWORK", { once: true }); // the first send got no answer, the resend is refused
    room.mock.db.drops[lgTv]!.status = "AWARDED";
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(3000);
    expect(screen.queryByText(/nothing was charged/)).toBeNull();
  });

  it("JOIN_CLOSED on a drop that stopped taking joins: the bar shows why, not Join again (review S1)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.mock.db.drops[lgTv]!.status = "PAUSED";
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(1000);
    expect(screen.queryByRole("button", { name: "Join · ETB 10" })).toBeNull();
    expect(screen.getByText("The drop is paused. The clock stands still.")).toBeInTheDocument();
  });
});

describe("Detail on the server's clock and the drop's socket (F27b review)", () => {
  it("JOIN_CLOSED while the drop still reads open: the bar says joining has closed, not Join again (review S1/D3)", async () => {
    const room = await open(`code=${dropCode(lgTv)}&sheet=join`);
    room.use("join:JOIN_CLOSED");
    fireEvent.click(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" }));
    await run(1000);
    expect(joins(room.mock)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Join · ETB 10" })).toBeNull();
    expect(screen.getByText("Joining has closed")).toBeInTheDocument();
    expect(screen.queryByText(/nothing was charged/)).toBeNull(); // not ended: no closedBody
  });

  it("the start countdown is on the server's clock: the pong's offset, not the phone's (review L4)", async () => {
    fake = createFakeLive({ serverOffsetMs: 90_000 }); // the server is 90 s ahead of the phone
    const startMs = Date.now() + 7_530_000; // 2 h 5 min 30 s on the phone's clock: 2 h 4 min 0 s on the server's
    await open(`code=${dropCode(lgTv)}`, (mock) => {
      mock.db.drops[lgTv]!.startAt = new Date(startMs).toISOString();
    });
    // 2.5 s in all since the page opened: mid-second, so the shown second doesn't depend on the ticker's phase (the page
    // mounts after its ?code= lookup, F41).
    await run(2200);
    expect(Date.now() - (startMs - 7_530_000)).toBe(2500);
    expect(screen.getByRole("timer")).toHaveAttribute("aria-label", "2 hrs 3 min 58 sec"); // the phone's: 2 hrs 5 min 28 sec
  });

  it("the start countdown turns on the 250 ms ticker, not a 1 s one, between whole seconds too (F12a L3)", async () => {
    // A start on a whole second turns the shown second (rounded up) on whole seconds, which a 1 s ticker also hits. Half
    // a second off, it turns at …500 ms: the 250 ms ticker shows it then, a 1 s one only at the next whole second.
    fake = createFakeLive({ serverOffsetMs: 90_000 });
    const startMs = Date.now() + 7_530_500;
    await open(`code=${dropCode(lgTv)}`, (mock) => {
      mock.db.drops[lgTv]!.startAt = new Date(startMs).toISOString();
    });
    await run(1700); // 2 s in all since the page opened: 7,438.5 s left on the server's clock
    expect(Date.now() - (startMs - 7_530_500)).toBe(2000);
    expect(screen.getByRole("timer")).toHaveAttribute("aria-label", "2 hrs 3 min 59 sec");
    await run(750); // 2.75 s: 7,437.75 s left; a 1 s ticker still holds 2 s's 7,438.5
    expect(screen.getByRole("timer")).toHaveAttribute("aria-label", "2 hrs 3 min 58 sec");
  });

  describe("cut off (F43b, TDD §9: never a live-looking clock)", () => {
    const notJoined = (mock: ReturnType<typeof createMockApi>) => {
      delete mock.db.myDrops[galaxy];
    };
    const timer = () => within(screen.getByTestId("when")).getByRole("timer"); // F90: the when card holds the lobby clock

    it("the lobby's clock freezes at its last value, dimmed, while the socket is silent; the server's fresh lobby ticks again", async () => {
      await open(`code=${dropCode(galaxy)}`, notJoined);
      expect(timer()).not.toHaveAttribute("data-stale");
      const before = timer().textContent;
      await run(2000);
      expect(timer().textContent).not.toBe(before); // ticking
      // Silent, and every new socket refused until the server's fresh answer is ready.
      fake.refuse(60_000);
      fake.silence();
      await run(4000); // past the 3 s silence rule
      expect(timer()).toHaveAttribute("data-stale", "true");
      const frozen = timer().textContent;
      expect(frozen).toMatch(/^0:\d\d$/); // the value it showed, not a blank
      await run(2000);
      expect(timer().textContent).toBe(frozen);
      // The next socket's `sub` gets a fresh lobby: the deadline moved on meanwhile (bids), never the held one.
      const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2210_000 });
      serve(fake, galaxy, [story.lobby(140, 2210, { deadlineAt: story.at(2210 + 300) })]);
      fake.refuse(0);
      await run(15_000);
      expect(timer()).not.toHaveAttribute("data-stale");
      expect(timer().textContent).toMatch(/^4:\d\d$/);
    });

    it("a paused drop keeps the pause's figure while cut off, dimmed", async () => {
      const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
      serve(fake, galaxy, [story.lobby(100, 2200, { status: "PAUSED", pausedAt: story.at(2200) })]);
      await open(`code=${dropCode(galaxy)}`, (mock) => {
        notJoined(mock);
        mock.db.drops[galaxy]!.status = "PAUSED";
      });
      expect(timer().textContent).toBe("0:52");
      fake.refuse(60_000);
      fake.silence();
      await run(8000);
      expect(timer()).toHaveAttribute("data-stale", "true");
      expect(timer().textContent).toBe("0:52");
    });

    it("opened while the socket can't connect: no clock (–:––) until the server's first answer", async () => {
      fake.refuse(60_000);
      await open(`code=${dropCode(galaxy)}`, notJoined);
      await run(3000);
      expect(within(timer()).queryByText(/^\d+:\d\d$/)).toBeNull();
      fake.refuse(0);
      await run(15_000);
      expect(timer().textContent).toMatch(/^0:\d\d$/);
      expect(timer()).not.toHaveAttribute("data-stale");
    });
  });

  it("the drop starts while the page is open: the stage shows it live (review L2)", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const room = await open(`code=${dropCode(lgTv)}`);
    expect(screen.getByTestId("chip")).toBeInTheDocument(); // F90: an upcoming drop wears the start chip
    room.mock.db.drops[lgTv]!.status = "LIVE";
    serve(fake, lgTv, [story.lobby(0, 1)]); // a sub from now on: the live drop's lobby, as drop-backend answers it
    fake.push(story.started());
    await run(1000);
    expect(screen.getByText("LIVE")).toBeInTheDocument();
  });

  it("the start's re-reads are the shared copy from before it (B31: up to 5 s old): the stage stays live, the event's status (F64 review L1; F71)", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const room = await open(`code=${dropCode(lgTv)}`);
    expect(screen.getByTestId("chip")).toBeInTheDocument(); // F90: an upcoming drop wears the start chip
    serve(fake, lgTv, [story.lobby(0, 1)]); // a sub from now on: the live drop's lobby
    fake.push(story.started()); // the server's shared copy still says SCHEDULED
    await run(1000);
    expect(screen.getByText("LIVE")).toBeInTheDocument();
    const reads = () => room.mock.log.filter((entry) => entry.op === "GET /drops/{dropId}").length;
    const before = reads();
    await act(() => room.client.refetchQueries({ queryKey: queryKeys.drop(lgTv) })); // a re-read of the old copy
    await run(500);
    expect(reads()).toBe(before + 1);
    expect(screen.getByText("LIVE")).toBeInTheDocument();
    expect(screen.queryByTestId("chip")).toBeNull();
  });

  it("joined with alerts on: 'we'll remind you' only while the start is more than 15 minutes away (0.13.21)", async () => {
    const joined = (minutes: number) => (mock: ReturnType<typeof createMockApi>) => {
      mock.db.myDrops[lgTv] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 1000,
        bidsUsed: 0,
        spentSantim: 1000,
      };
      mock.db.me.preferences.smsReminders = true;
      mock.db.drops[lgTv]!.startAt = new Date(Date.now() + minutes * 60_000).toISOString();
    };
    const first = await open(`code=${dropCode(lgTv)}`, joined(120));
    await run(300);
    expect(screen.getByText(/^Entry paid · starts .+ · we'll remind you$/)).toBeInTheDocument();
    first.view.unmount();
    await open(`code=${dropCode(lgTv)}`, joined(10));
    await run(300);
    expect(screen.getByText(/^Entry paid · starts /)).toBeInTheDocument();
    expect(screen.queryByText(/we'll remind you/)).toBeNull();
  });

  it("a paused drop shows no LIVE pill (review D2)", async () => {
    await open(`code=${dropCode(galaxy)}`, (mock) => {
      mock.db.drops[galaxy]!.status = "PAUSED";
    });
    expect(screen.getByText("The drop is paused. The clock stands still.")).toBeInTheDocument();
    expect(screen.queryByText("LIVE")).toBeNull();
  });

  it("a drop that isn't there has a way back (review D4)", async () => {
    await open("code=DR-ZZZZZ");
    await run(1000);
    expect(screen.getByRole("heading", { name: "This drop isn't available" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/");
    // To the drops list (F27b D4, F12a's weak guard): not only there, but where it goes.
    expect(screen.getByRole("link", { name: "See upcoming drops" })).toHaveAttribute(
      "href",
      "/drops/",
    );
  });
});

describe("dropHref by code (F27b)", () => {
  it("a drop links by its ?code= only (F41), none without one; the query can't add another", () => {
    expect(dropHref("/drop", { id: lgTv, code: "dr-0am00" }, { sheet: "join", code: "x" })).toBe(
      "/drop/?code=DR-0AM00&sheet=join",
    );
    expect(dropHref("/drop", { id: lgTv })).toBeNull();
    expect(dropHref("/drop", { id: lgTv, code: null })).toBeNull();
    expect(dropHref("/drop", { id: "nope", code: "nope" })).toBeNull();
  });
});

// The owner (29 Nov 2026, through the PM; F12c): a free entry says Free wherever its fee shows, never "ETB 0" — the
// lines drafted from approved strings (docs/tasks/F12c/free-entry-lines.md), read here from the messages, not retyped.
/** "ETB 0" in either language (formatEtb prints ETB in both), with a plain or no-break space. */
const ETB_ZERO = /ETB[\s\u00a0]0(?![\d.,])/;
/** The drop free to enter, as the server would send it: no entry, and the worst case without it. */
const freeOf = (mock: ReturnType<typeof createMockApi>, id: string) => {
  const drop = mock.db.drops[id]!;
  drop.maxSpendSantim -= drop.entryFeeSantim;
  drop.entryFeeSantim = 0;
};

describe("free entry: Free, never ETB 0 (the owner, 29 Nov 2026; F12c AC 3)", () => {
  it.each(["en", "am"] as const)(
    "Detail before the drop (%s): Join · Free, the cost card's entry tile Free (F90: the MIX cost card)",
    async (locale) => {
      const dd = dropDetailCopy[locale];
      await open(`code=${dropCode(lgTv)}`, (mock) => freeOf(mock, lgTv), locale);
      expect(
        screen.getByRole("button", { name: dd.join.replace("{entry}", dd.free) }),
      ).toBeInTheDocument();
      const label = dropMoreCopy[locale].entry;
      const entry = within(screen.getByTestId("cost")).getByText(label).parentElement!;
      expect(entry).toHaveTextContent(new RegExp(`^${label}${dd.free}$`));
      expect(document.body.textContent).toMatch(/ETB[\s\u00a0]158/); // the server's worst case, without an entry
      expect(document.body.textContent).not.toMatch(ETB_ZERO);
    },
  );

  it.each(["en", "am"] as const)("Detail, live (%s): Join live · Free", async (locale) => {
    const dd = dropDetailCopy[locale];
    await open(
      `code=${dropCode(galaxy)}`,
      (mock) => {
        delete mock.db.myDrops[galaxy];
        freeOf(mock, galaxy);
      },
      locale,
    );
    expect(
      screen.getByRole("button", { name: dd.joinLive.replace("{entry}", dd.free) }),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(ETB_ZERO);
  });

  it.each(["en", "am"] as const)(
    "the join sheet (%s): the entry row Free, Join drop · Free, no before → after row, no Paid-from foot",
    async (locale) => {
      const j = joinCopy[locale].sheet;
      await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => freeOf(mock, lgTv), locale);
      const dialog = sheet();
      expect(within(dialog).getByText(j.entry).parentElement).toHaveTextContent(
        new RegExp(`^${j.entry}${j.free}$`),
      );
      expect(within(dialog).getByRole("button", { name: j.payFree })).toBeInTheDocument();
      expect(within(dialog).queryByText(j.from)).toBeNull();
      expect(within(dialog).queryByText(j.footPay)).toBeNull();
      expect(dialog.textContent).not.toMatch(ETB_ZERO);
    },
  );

  it.each(["en", "am"] as const)(
    "a free live join (%s): Join live · Free, and the toast says joining is free",
    async (locale) => {
      const j = joinCopy[locale].sheet;
      const { mock } = await open(
        `code=${dropCode(galaxy)}&sheet=join`,
        (mock) => {
          delete mock.db.myDrops[galaxy];
          freeOf(mock, galaxy);
        },
        locale,
      );
      expect(sheet().textContent).not.toMatch(ETB_ZERO);
      fireEvent.click(within(sheet()).getByRole("button", { name: j.payLiveFree }));
      await run(300);
      expect(joins(mock)).toHaveLength(1);
      expect(joins(mock)[0]!.idempotencyKey).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(useToasts.getState().toasts).toEqual([expect.objectContaining({ body: j.toastFree })]);
    },
  );

  // F12c's design note: "max" / "ቢበዛ" ended a line apart from its amount; a no-break space keeps them together.
  it.each(["en", "am"] as const)(
    "the worst case never splits from its word (%s): the sheet's line; the cost card's tile never wraps (F90)",
    async (locale) => {
      const word = joinCopy[locale].sheet.duringValue
        .split(/[\s\u00a0]\{maxSpend\}/)[0]!
        .split(" ")
        .pop()!;
      await open(`code=${dropCode(lgTv)}&sheet=join`, () => {}, locale);
      const raw = document.body.textContent!;
      expect(raw.split(`${word}\u00a0ETB`).length - 1).toBe(1); // the sheet's row
      expect(raw).not.toContain(`${word} ETB`);
      const max = within(screen.getByTestId("cost")).getByText("ETB 168");
      expect(max).toHaveClass("whitespace-nowrap");
    },
  );

  // F12d's quality Q3: Detail is where shared `?code=` links land; a refused lookup isn't "offline".
  it("opened by a code the server refuses: the generic error with Try again, not G3 offline", async () => {
    const code = createMockApi({ liveUrl: FAKE_LIVE_URL }).db.drops[lgTv]!.code!;
    await open(`code=${code}`, (mock) => {
      mock.handlers.unshift(mock.scenario("dropByCode:FORBIDDEN"));
    });
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByText("You're offline")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("a paid entry keeps its lines (ETB 10 on Join, the sheet's Pay and its foot)", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`);
    expect(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" })).toBeInTheDocument();
    expect(within(sheet()).getByText(joinCopy.en.sheet.footPay)).toBeInTheDocument();
  });
});

// F54 (0.13.32, B25): a drop an admin moved, on V2's Detail — the stage says where it moved for someone not in it, a
// joiner reads it on the bar with the carry-over, and the join sheet says where it moved from (the approved §8 lines).
describe("a moved drop on Detail and its join sheet (0.13.32, B25; F54)", () => {
  const move = (mock: ReturnType<typeof createMockApi>) => {
    const tv = mock.db.drops[lgTv]!;
    tv.postponedFromStartAt = new Date(Date.parse(tv.startAt) - 86_400_000).toISOString();
  };

  const note = () => document.querySelector("[data-sticky-action-bar] [data-note]");
  const joinTv = (mock: ReturnType<typeof createMockApi>) => {
    mock.db.myDrops[lgTv] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
  };

  it("not joined: the stage's moved line (dropDetail.movedOpen)", async () => {
    await open(`code=${dropCode(lgTv)}`, (mock) => {
      move(mock);
      delete mock.db.myDrops[lgTv]; // not joined in the fixture either: said for the reader
    });
    expect(screen.getByTestId("moved")).toHaveTextContent(/^Moved to \S/);
  });

  it("joined: the bar's note says it moved and the entry carries over (dropDetail.noteMoved), no stage line", async () => {
    await open(`code=${dropCode(lgTv)}`, (mock) => {
      move(mock);
      joinTv(mock);
    });
    // On the pinned bar's own note (review Q4).
    expect(note()).toHaveTextContent(/^Moved to .+ · your entry carries over and isn't refunded$/);
    expect(screen.queryByTestId("moved")).toBeNull();
  });

  it("the join sheet: Moved from its first start, and the carry-over if it moves again (join.sheet.moved)", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`, move);
    expect(sheet()).toHaveTextContent(
      /Moved from .+\. If it moves again, your entry carries over and isn't refunded\./,
    );
    // Still at the server's entry (review M1).
    expect(within(sheet()).getByRole("button", { name: "Pay ETB 10 & join" })).toBeInTheDocument();
  });

  it("joined and not moved (null): the bar's usual note, never Moved (review Q3)", async () => {
    await open(`code=${dropCode(lgTv)}`, joinTv);
    expect(note()).not.toBeNull();
    expect(note()).not.toHaveTextContent(/Moved/);
  });

  it("an API before 0.13.32 (the field absent, not null): no moved line on the stage, the bar or the sheet (D3)", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`, (mock) => {
      delete (mock.db.drops[lgTv] as Partial<Schemas["DropDetail"]>).postponedFromStartAt;
    });
    expect(screen.queryByTestId("moved")).toBeNull();
    expect(document.body).not.toHaveTextContent(/Moved (to|from)/);
  });

  it("not moved (null): no moved line on the stage, the bar or the sheet", async () => {
    await open(`code=${dropCode(lgTv)}&sheet=join`);
    expect(screen.queryByTestId("moved")).toBeNull();
    expect(document.body).not.toHaveTextContent(/Moved (to|from)/);
  });
});

describe("the players line counts in words that fit the number (the staging walk-through, 3 Dec 2026)", () => {
  const playersOf = (count: number) => (mock: ReturnType<typeof createMockApi>) => {
    mock.db.drops[lgTv]!.registeredCount = count;
  };

  it("en: 1 player, never 1 players; 1,284 players", async () => {
    await open(`code=${dropCode(lgTv)}`, playersOf(1));
    expect(screen.getByText("1 player")).toBeInTheDocument();
    expect(screen.queryByText("1 players")).toBeNull();
  });

  it("en: a large count keeps its thousands separator", async () => {
    await open(`code=${dropCode(lgTv)}`, playersOf(1284));
    expect(screen.getByText("1,284 players")).toBeInTheDocument();
  });

  it("am: the count and the card's own word", async () => {
    await open(`code=${dropCode(lgTv)}`, playersOf(1), "am");
    const word = /other \{# ([^}]*)\}/.exec(dropDetailCopy.am.players)![1]!;
    expect(screen.getByText(`1 ${word}`)).toBeInTheDocument();
  });
});

// F66b item 9: a drop's start and status aren't static. Detail left and opened again in one cache (as the tab bar does):
// another read's newer start marks the drop's own read stale, and past 60 s it is read again by itself.
describe("a drop read before it moved (F66b item 9)", () => {
  let shown = true;
  const listeners = new Set<() => void>();
  function Shown({ children }: { children: ReactNode }) {
    const on = useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => shown,
      () => shown,
    );
    return on ? <>{children}</> : null;
  }
  const show = (on: boolean) =>
    act(() => {
      shown = on;
      listeners.forEach((listener) => listener());
    });
  afterEach(() => {
    shown = true;
  });

  async function openLeavable() {
    search = new URLSearchParams(`code=${dropCode(lgTv)}`);
    const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const room = await renderLiveRoom(fake, {
      mock,
      mocked: true,
      copy: PAGE_MESSAGES.drop,
      route: (deps) => (
        <Shown>
          <DropDetailRoute api={deps.api} session={deps.session} />
        </Shown>
      ),
    });
    await run(300);
    const reads = () => mock.log.filter((entry) => entry.op === "GET /drops/{dropId}").length;
    return { ...room, mock, reads };
  }
  /** An admin moves the drop's start by a day (B25): the server's copy says so from now. */
  const moveADay = (mock: ReturnType<typeof createMockApi>) => {
    const tv = mock.db.drops[lgTv]!;
    tv.postponedFromStartAt = tv.startAt;
    tv.startAt = new Date(Date.parse(tv.startAt) + 86_400_000).toISOString();
  };

  it("Home's list shows the new start while Detail is away: opened again, Detail reads it and says Moved", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const room = await openLeavable();
    expect(screen.queryByText(/^Moved to /)).toBeNull();
    await show(false);
    await run(2000); // its socket sub lingers, then goes
    moveADay(room.mock);
    // Home reads its list afresh (F90: Detail's Coming up next already holds a copy, so a plain fetchQuery would reuse it).
    await act(() => room.client.fetchQuery({ ...dropsQuery(room.api, "upcoming"), staleTime: 0 }));
    const before = room.reads();
    await show(true);
    await run(1000);
    expect(room.reads()).toBe(before + 1);
    expect(screen.getByText(/^Moved to /)).toBeInTheDocument();
  });

  it("a drop that isn't final is read again when Detail opens past 60 s; within them it isn't", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const room = await openLeavable();
    await show(false);
    await run(30_000);
    const before = room.reads();
    await show(true);
    await run(500);
    expect(room.reads()).toBe(before); // within its 60 s
    await show(false);
    await run(31_000);
    await show(true);
    await run(500);
    expect(room.reads()).toBe(before + 1);
  });
});

// F71 (0.13.38, B31a): a lifecycle event's own fields win over a re-read. The mock's copy isn't changed here: it stands
// for drop-backend's shared copy from before the change (the ≤ 5 s degraded case), so every re-read is the old one.
describe("an event's own fields win over a re-read (F71)", () => {
  it("a postpone moves Detail's start at once, and the re-reads that still have the old start don't move it back", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const room = await open(`code=${dropCode(lgTv)}`);
    const reads = () => room.mock.log.filter((entry) => entry.op === "GET /drops/{dropId}").length;
    expect(screen.queryByText(/^Moved to /)).toBeNull();
    const before = reads();
    fake.push(story.postponed(0, -599, 86_400)); // a day later
    await run(500);
    expect(screen.getByText(/^Moved to /)).toBeInTheDocument();
    await run(SHARED_DROP_AGE_MS * 3); // a re-read of the old copy, then past the window (no disagreement: no late look)
    expect(reads()).toBeGreaterThan(before);
    expect(screen.getByText(/^Moved to /)).toBeInTheDocument();
  });

  it("a cancel reads the drop no more (F75b, the review's R5: no REST read to confirm an end); its result link holds", async () => {
    const story = liveStory({ dropId: lgTv, startedAtMs: Date.now() + 600_000 });
    serve(fake, lgTv, [story.scheduled(-600)]);
    const room = await open(`code=${dropCode(lgTv)}`);
    const reads = () => room.mock.log.filter((entry) => entry.op === "GET /drops/{dropId}").length;
    expect(screen.getByTestId("chip")).toBeInTheDocument(); // F90: an upcoming drop wears the start chip
    const before = reads();
    fake.push(story.cancelled(0, -599));
    await run(500);
    expect(screen.getByRole("link", { name: "See the result" })).toBeInTheDocument();
    await run(SHARED_DROP_AGE_MS * 3);
    expect(reads()).toBe(before);
    expect(screen.getByRole("link", { name: "See the result" })).toBeInTheDocument();
    expect(screen.queryByTestId("chip")).toBeNull();
  });
});
