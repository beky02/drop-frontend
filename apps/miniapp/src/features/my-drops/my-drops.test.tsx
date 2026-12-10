// F30b AC 3: My drops (G2) on the app's wiring and the mock. Every amount is the row's or the live drop's own (rules
// 3 and 7): Bid back's fee, the spend of the max, the empty state's join price. No tab counts and no "Reminder on"
// (the owner, 28 Nov 2026). F104: one scroll, no tabs: both tabs of GET /me/drops are read and shown at once (Live
// now, Upcoming, Finished), so a card is found in its section and reads are counted per tab. Paging keeps the tab. A finished row reads the server's status before "won" (a FORFEITED
// win has no Claim, plan D4). F30d (0.13.24): live mode lists the route's rows; the photo is `imageSmall ?? image`; a
// LIVE row whose clock ran out says "result coming", never Bid back; the list reloads from the first page on focus.
import { MY_DROPS_STALE_MS, queryKeys, type ApiClient } from "@drop/api";
import { MY_DROPS_AGAIN_SPREAD_MS } from "./use-overdue";
import { createMockApi, FIXTURE_IDS } from "@drop/api/mocks";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { focusManager } from "@tanstack/react-query";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { messages as myDropsCopy } from "@drop/i18n/messages/myDrops";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { renderLiveRoom, serve } from "../../test/live-room";
import { FINISHED_ID, MyDropsRoute } from "./my-drops-screen";

let search = new URLSearchParams();
const replace = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/me/drops/",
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
const { galaxy, lgTv, won, lost } = FIXTURE_IDS;
let fake: FakeLive;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  fake = createFakeLive();
  replace.mockReset();
});
afterEach(() => {
  vi.restoreAllMocks(); // a pinned Math.random never outlives its test (review Q9)
  vi.useRealTimers();
  focusManager.setFocused(undefined); // a failed focus test never leaves focus forced
});

async function open(
  query: string,
  prepare: (mock: Mock) => void = () => {},
  api?: (real: ApiClient) => ApiClient,
  mocked = true,
  serverAheadMs = 0,
  locale: "en" | "am" = "en",
) {
  search = new URLSearchParams(query);
  // The server's clock (its `X-Server-Time`) may differ from the phone's.
  const mock = createMockApi({
    liveUrl: FAKE_LIVE_URL,
    now: () => new Date(Date.now() + serverAheadMs),
  });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked,
    copy: PAGE_MESSAGES.myDrops,
    locale,
    route: (deps) => <MyDropsRoute api={api ? api(deps.api) : deps.api} session={deps.session} />,
  });
  await run(300);
  return { ...room, mock };
}

const card = (name: string) =>
  screen.getAllByRole("article").find((article) => within(article).queryByText(name) !== null)!;
/** A finished card (F104: the won drop is a "Galaxy A17" too, under the live one on the same page; any language). */
const done = (name: string) =>
  within(document.getElementById(FINISHED_ID)!)
    .getAllByRole("article")
    .find((article) => within(article).queryByText(name) !== null)!;
/** The live cards and upcoming rows that name a product (Active's part of the page). */
const active = (name: string) =>
  [...document.querySelectorAll("[data-live-card], [data-upcoming]")].filter((el) =>
    el.textContent?.includes(name),
  );
/** One tab's reads of GET /me/drops in the mock's log (F104: both tabs are read at once). */
const readsOf = (log: readonly { op: string; query: Record<string, string> }[], tab: string) =>
  log.filter((entry) => entry.op === "GET /me/drops" && entry.query.tab === tab).length;

describe("My drops, active (F30b AC 3)", () => {
  it("a live outbid card: the row's numbers — outbid by the leader, bids used, spent of max, Bid back at the next fee", async () => {
    await open("tab=active");
    const live = card("Galaxy A17");
    expect(within(live).getByText("Outbid by Meron_19")).toBeInTheDocument();
    expect(within(live).getByText("4 of 10 bids used")).toBeInTheDocument();
    expect(within(live).getByText("Spent ETB 28 of 168")).toBeInTheDocument();
    expect(within(live).getByRole("link", { name: "Bid back · ETB 10" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/live\/\?code=DR-/),
    );
  });

  it("a row whose status says the drop ended isn't shown on Active (F75b: whatever put it in the cache)", async () => {
    const page = await open("tab=active");
    expect(card("Galaxy A17")).toBeDefined();
    act(() =>
      page.client.setQueryData(
        queryKeys.myDropsPages("active"),
        (data: { pages: { items: { dropId: string; status: string }[] }[] } | undefined) =>
          data && {
            ...data,
            pages: data.pages.map((p) => ({
              ...p,
              items: p.items.map((r) => (r.dropId === galaxy ? { ...r, status: "AWARDED" } : r)),
            })),
          },
      ),
    );
    await run(100);
    // Nowhere on Active: not as a live card, nor as an upcoming row (where its status would put it).
    expect(active("Galaxy A17")).toEqual([]);
  });

  it("the fee is the row's own: a dearer next bid is on the button", async () => {
    await open("tab=active", (mock) => {
      mock.db.drops[galaxy]!.ladderSantim[4] = 1500; // bid 5's fee
    });
    expect(
      within(card("Galaxy A17")).getByRole("link", { name: "Bid back · ETB 15" }),
    ).toBeInTheDocument();
  });

  it("no Bid back when every bid is used (no next fee): Enter live drop", async () => {
    await open("tab=active", (mock) => {
      mock.db.myDrops[galaxy]!.bidsUsed = 10;
    });
    const live = card("Galaxy A17");
    expect(within(live).queryByRole("link", { name: /Bid back/ })).toBeNull();
    expect(within(live).getByRole("link", { name: "Enter live drop" })).toBeInTheDocument();
  });

  it("leading: Back to the live drop and no outbid line (the server's isLeader; F104 plan D3)", async () => {
    await open("tab=active", (mock) => {
      mock.db.leaders[galaxy] = mock.db.me.handle;
    });
    const live = card("Galaxy A17");
    expect(within(live).queryByText(/Outbid by/)).toBeNull();
    expect(within(live).getByRole("link", { name: "Back to the live drop" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/live\/\?code=DR-/),
    );
  });

  it('an upcoming row: Entry paid, to the drop page in its "you\'re in" state; no tabs, no counts and no Reminder on (the owner; F104 one scroll)', async () => {
    await open("tab=active", (mock) => {
      mock.db.myDrops[lgTv] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 2000,
        bidsUsed: 0,
        spentSantim: 2000,
      };
    });
    const row = screen.getByRole("link", { name: /LG 55" TV/ });
    expect(row).toHaveAttribute("href", expect.stringMatching(/^\/drop\/\?code=DR-/));
    expect(within(row).getByText("Entry paid")).toBeInTheDocument();
    expect(screen.getByText("Upcoming · entry paid")).toBeInTheDocument(); // the owner, 28 Nov 2026
    expect(screen.queryByText("Reminder on")).toBeNull();
    // One scroll (F104): no tabs; the sections in the board's order.
    expect(screen.queryByRole("tab")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Live now",
      "Upcoming · entry paid",
      "Finished",
    ]);
  });
});

describe("My drops, a followed live card (review Q1, M2, L1)", () => {
  /** The Galaxy's room as its server sends it: a snapshot, then the user's own `you` with `you` overrides. */
  const room = (you: Parameters<ReturnType<typeof liveStory>["you"]>[2]) => {
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2_200_000 });
    serve(fake, galaxy, [story.snapshot(3411, 2200), story.you(3411, 2200, you)]);
    return story;
  };

  it("the room's `you` wins over the row: its bids used, its spend, its next fee", async () => {
    room({ bidsUsed: 6, spentSantim: 4800, nextFeeSantim: 1500, isLeader: false });
    await open("tab=active");
    await run(1000);
    const live = card("Galaxy A17");
    expect(within(live).getByText("6 of 10 bids used")).toBeInTheDocument();
    expect(within(live).getByText("Spent ETB 48 of 168")).toBeInTheDocument();
    expect(within(live).getByRole("link", { name: "Bid back · ETB 15" })).toBeInTheDocument();
  });

  it("leading in the room while the row says outbid: Back to the live drop, no outbid line (never stale, rule 2)", async () => {
    room({ isLeader: true });
    await open("tab=active");
    await run(1000);
    const live = card("Galaxy A17");
    expect(within(live).queryByText(/Outbid by/)).toBeNull();
    expect(within(live).queryByRole("link", { name: /Bid back/ })).toBeNull();
    expect(within(live).getByRole("link", { name: "Back to the live drop" })).toBeInTheDocument();
  });

  it("the drop closes while the page is open: the card leaves Active at once, never a Bid back, and the list is read again (F75 writes the close's status into the row; F75b: Active shows no ended row)", async () => {
    const story = room({ isLeader: false });
    const page = await open("tab=active");
    await run(1000);
    expect(card("Galaxy A17")).toBeInTheDocument();
    const reads = () => page.mock.log.filter((entry) => entry.op === "GET /me/drops").length;
    const before = reads();
    fake.push(story.closed(3411, 2210, "Meron_19")); // the close carries the last bid's seq
    await run(1000);
    expect(active("Galaxy A17")).toEqual([]); // off Active (Finished's next read lists it)
    expect(screen.queryByRole("link", { name: /Bid back/ })).toBeNull();
    expect(screen.queryByText(/Outbid by/)).toBeNull();
    expect(reads()).toBeGreaterThan(before);
  });
});

describe("My drops, a moved row (review D5)", () => {
  it("says its new time once: the moved line carries it", async () => {
    await open("tab=active", (mock) => {
      const tv = mock.db.drops[lgTv]!;
      tv.postponedFromStartAt = new Date(Date.parse(tv.startAt) - 86_400_000).toISOString();
      mock.db.myDrops[lgTv] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 2000,
        bidsUsed: 0,
        spentSantim: 2000,
      };
    });
    const text = screen.getByRole("link", { name: /LG 55" TV/ }).textContent ?? "";
    const when = /Moved to (.+?) · your entry/.exec(text)?.[1];
    expect(when).toBeTruthy();
    expect(text.split(when!).length - 1).toBe(1);
  });
});

describe("My drops, empty (F30b AC 3)", () => {
  it("the open live drop with its own entry fee (rule 7), to its join sheet", async () => {
    await open("tab=active", (mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
      mock.db.drops[galaxy]!.entryFeeSantim = 2000;
    });
    expect(screen.getByRole("heading", { name: "No drops yet" })).toBeInTheDocument();
    // The practice link is back (F35 AC 6).
    expect(screen.getByRole("link", { name: /^Try a free practice first/ })).toHaveAttribute(
      "href",
      "/practice/",
    );
    expect(screen.getByRole("link", { name: "Join live · ETB 20" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/drop\/\?code=DR-.+&sheet=join$/),
    );
  });

  it("the open live drop closes while shown: no list is read (F75b, the review's R5: the close is every player's same second)", async () => {
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2_200_000 });
    serve(fake, galaxy, [story.lobby(3411, 2200)]);
    const page = await open("tab=active", (mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    });
    expect(screen.getByText("Live now · you can still join")).toBeInTheDocument();
    const lists = () => page.mock.log.filter((entry) => entry.op === "GET /drops").length;
    const before = lists();
    fake.push(story.closed(3411, 2201, "Meron_19"));
    await run(12_000);
    expect(lists()).toBe(before);
    // The row and its priced Join go at once (review S1/M1), on the socket's word.
    expect(screen.queryByText("Live now · you can still join")).toBeNull();
  });

  it("a free live drop says Free, never ETB 0 (review M1)", async () => {
    await open("tab=active", (mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
      mock.db.drops[galaxy]!.entryFeeSantim = 0;
    });
    expect(screen.getByRole("link", { name: "Join · Free" })).toBeInTheDocument();
    expect(screen.queryByText(/ETB 0/)).toBeNull();
  });

  it("nothing finished while the user is in the open live drop: its card, never empty nor a Join row for it, by their own /me/drops (F64 review C1; F104 one scroll)", async () => {
    await open("tab=finished", (mock) => {
      for (const id of Object.keys(mock.db.myDrops)) if (id !== galaxy) delete mock.db.myDrops[id];
    });
    expect(card("Galaxy A17")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No drops yet" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Finished" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Join live/ })).toBeNull();
  });

  it("Finished empty and in no drop: the open live drop's row, once their /me/drops says so (F64)", async () => {
    await open("tab=finished", (mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    });
    expect(screen.getByRole("heading", { name: "No drops yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Join live · ETB 10" })).toBeInTheDocument();
  });

  it("no live row when no live drop is open", async () => {
    await open("tab=active", (mock) => {
      for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
      mock.db.drops[galaxy]!.joinOpen = false;
    });
    expect(screen.getByRole("heading", { name: "No drops yet" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Join live/ })).toBeNull();
  });
});

describe("My drops, finished (F30b AC 3, plan D4)", () => {
  it("won and unclaimed: Claim your prize; lost: See the result; each line with the row's own numbers", async () => {
    await open("tab=finished");
    expect(within(done("Galaxy A17")).getByText("You won!")).toBeInTheDocument();
    // The won row: 2 bids, ETB 15 spent (entry included), from the row.
    expect(
      within(done("Galaxy A17")).getByText("Won with 2 bids · spent ETB 15"),
    ).toBeInTheDocument();
    expect(
      within(done("Galaxy A17")).getByRole("link", { name: "Claim your prize" }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/claim\/\?code=DR-/));
    const lostCard = done('LG 55" TV');
    expect(within(lostCard).getByText("Ended")).toBeInTheDocument();
    // To the drop's result (its Winner page once it has one: resultHref, F104 plan D6).
    expect(within(lostCard).getByRole("link", { name: "See the result ›" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/winner\/\?code=DR-/),
    );
    // The lost row: the winner is the row's leader; 1 bid, ETB 22 spent.
    expect(
      within(lostCard).getByText("Abel_77 won · you made 1 bid · spent ETB 22"),
    ).toBeInTheDocument();
  });

  // F42: the owner's singular (30 Nov 2026): one bid reads "bid", two "bids"; Amharic keeps the noun singular after a count.
  it("one bid is singular, two are plural (en); Amharic says ቢድ after any count", async () => {
    const lostRow = (bidsUsed: number) => (mock: Mock) => {
      mock.db.myDrops[lost]!.bidsUsed = bidsUsed;
    };
    const first = await open("tab=finished", lostRow(1));
    expect(within(done('LG 55" TV')).getByText(/you made 1 bid ·/)).toBeInTheDocument();
    first.view.unmount();
    const second = await open("tab=finished", lostRow(2));
    expect(within(done('LG 55" TV')).getByText(/you made 2 bids ·/)).toBeInTheDocument();
    second.view.unmount();
    await open("tab=finished", lostRow(1), undefined, true, 0, "am");
    // The words after the count, as the approved am line writes them (read, never retyped).
    const after = /\{bids, plural, other \{#\}\} ([^·]+?) ·/.exec(myDropsCopy.am.lostLine)![1]!;
    expect(done('LG 55" TV').textContent).toContain(`1 ${after}`);
  });

  // F42 (spec S5, money M3): every line takes the singular, and Amharic's count reads the approved words at 2 and on a
  // cancelled row too.
  it("won and forfeited rows say 1 bid; in Amharic 2 bids and a cancelled row read the approved words", async () => {
    const won1 = await open("tab=finished", (mock) => {
      mock.db.myDrops[won]!.bidsUsed = 1;
    });
    expect(within(done("Galaxy A17")).getByText(/^Won with 1 bid ·/)).toBeInTheDocument();
    won1.view.unmount();
    const forfeit1 = await open("tab=finished", (mock) => {
      mock.db.drops[won]!.status = "FORFEITED";
      mock.db.myDrops[won]!.bidsUsed = 1;
    });
    expect(within(done("Galaxy A17")).getByText(/^You made 1 bid ·/)).toBeInTheDocument();
    forfeit1.view.unmount();
    // The words after the count, as the approved am lines write them (read, never retyped).
    const lostWords = /\{bids, plural, other \{#\}\} ([^·]+?) ·/.exec(myDropsCopy.am.lostLine)![1]!;
    const backWords = /\{bids, plural, other \{#\}\} (\S+ \S+)/.exec(
      myDropsCopy.am.cancelledLine,
    )![1]!;
    const lost2 = await open(
      "tab=finished",
      (mock) => {
        mock.db.myDrops[lost]!.bidsUsed = 2;
      },
      undefined,
      true,
      0,
      "am",
    );
    expect(done('LG 55" TV').textContent).toContain(`2 ${lostWords}`);
    lost2.view.unmount();
    await open(
      "tab=finished",
      (mock) => {
        delete mock.db.myDrops[won];
        delete mock.db.myDrops[lost];
        const cancelled = FIXTURE_IDS.cancelled;
        mock.db.myDrops[cancelled] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: 1000,
          bidsUsed: 1,
          spentSantim: 1200,
        };
        mock.db.results[cancelled]!.refundedSantim = 1500;
      },
      undefined,
      true,
      0,
      "am",
    );
    expect(document.body.textContent).toContain(`1 ${backWords}`);
    // The owner's change: the cancelled line's noun is the lost line's singular one (no plural after a count).
    expect(backWords.split(" ")[0]).toBe(lostWords.split(" ")[0]);
  });

  it("the amounts are the row's: a different spend is on the line", async () => {
    await open("tab=finished", (mock) => {
      mock.db.myDrops[won]!.spentSantim = 4100;
      mock.db.myDrops[won]!.bidsUsed = 3;
    });
    expect(
      within(done("Galaxy A17")).getByText("Won with 3 bids · spent ETB 41"),
    ).toBeInTheDocument();
  });

  it("claimed: Prize status, to the claim's status", async () => {
    await open("tab=finished", (mock) => {
      mock.db.claims[won]!.status = "DETAILS_CONFIRMED";
    });
    expect(
      within(done("Galaxy A17")).getByRole("link", { name: "Prize status ›" }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/claim\/status\/\?code=DR-/));
  });

  it("a FORFEITED win: no You won! and no Claim; Ended and See the result (status first)", async () => {
    await open("tab=finished", (mock) => {
      mock.db.drops[won]!.status = "FORFEITED";
    });
    const forfeited = done("Galaxy A17");
    expect(within(forfeited).queryByText("You won!")).toBeNull();
    expect(within(forfeited).queryByRole("link", { name: "Claim your prize" })).toBeNull();
    expect(within(forfeited).getByText("Ended")).toBeInTheDocument();
    expect(within(forfeited).getByText("You made 2 bids · spent ETB 15")).toBeInTheDocument();
    expect(within(forfeited).getByRole("link", { name: "See the result ›" })).toBeInTheDocument();
  });

  it("cancelled with bids: its chip, what came back (the row's refundedSantim), See it in transactions", async () => {
    const page = await open("tab=finished", (mock) => {
      delete mock.db.myDrops[won];
      delete mock.db.myDrops[lost];
      const cancelled = FIXTURE_IDS.cancelled;
      mock.db.myDrops[cancelled] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 1000,
        bidsUsed: 1,
        spentSantim: 1200,
      };
      // What came back is the server's `refundedSantim`, never the spend: set apart here.
      mock.db.results[cancelled]!.refundedSantim = 1500;
    });
    expect(screen.getByText("Cancelled · refunded")).toBeInTheDocument();
    expect(screen.getByText("Entry and 1 bid came back: ETB 15")).toBeInTheDocument();
    // The ledger's search by the drop's code (F104 spec: `/me/transactions?q=<drop code>`).
    const code = page.mock.db.drops[FIXTURE_IDS.cancelled]!.code;
    expect(screen.getByRole("link", { name: "See it in transactions ›" })).toHaveAttribute(
      "href",
      `/me/transactions/?q=${encodeURIComponent(code)}`,
    );
  });

  it("a cancel that gave back ETB 0 (a free entry, no bids) says Cancelled, never refunded (F66a, F59 M3)", async () => {
    await open("tab=finished", (mock) => {
      delete mock.db.myDrops[won];
      delete mock.db.myDrops[lost];
      const cancelled = FIXTURE_IDS.cancelled;
      mock.db.myDrops[cancelled] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 0,
        bidsUsed: 0,
        spentSantim: 0,
      };
      mock.db.results[cancelled]!.refundedSantim = 0;
    });
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByText("Cancelled · refunded")).toBeNull();
  });

  it("a cancel with bids that gave back ETB 0 has no 'came back: ETB 0' line beside Cancelled (review M3)", async () => {
    await open("tab=finished", (mock) => {
      delete mock.db.myDrops[won];
      delete mock.db.myDrops[lost];
      const cancelled = FIXTURE_IDS.cancelled;
      mock.db.myDrops[cancelled] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 0,
        bidsUsed: 3,
        spentSantim: 0,
      };
      mock.db.results[cancelled]!.refundedSantim = 0;
    });
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByText(/came back/)).toBeNull();
  });

  it("a drop the funding gate postponed (before 0.13.34): as a cancel, its chip and its refunds, never ended or lost (F59)", async () => {
    const page = await open("tab=finished", (mock) => {
      delete mock.db.myDrops[won];
      delete mock.db.myDrops[lost];
      const gated = FIXTURE_IDS.cancelled;
      mock.db.drops[gated]!.status = "POSTPONED";
      mock.db.myDrops[gated] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 1000,
        bidsUsed: 0,
        spentSantim: 1000,
      };
    });
    expect(screen.getByText("Cancelled · refunded")).toBeInTheDocument();
    // A lost row's chip and link (review Q2, S1): never.
    expect(screen.queryByText("Ended")).toBeNull();
    expect(screen.queryByRole("link", { name: /See the result/ })).toBeNull();
    // What came back is in the ledger, by the drop's code (no bids: the pending line stays out, never an amount made up).
    const code = page.mock.db.drops[FIXTURE_IDS.cancelled]!.code;
    expect(screen.getByRole("link", { name: "See it in transactions ›" })).toHaveAttribute(
      "href",
      `/me/transactions/?q=${encodeURIComponent(code)}`,
    );
    expect(screen.queryByText(/came back/)).toBeNull();
  });

  it("the pending lines stay out: a cancel with no bids and a no-winner row show their chip alone", async () => {
    await open("tab=finished", (mock) => {
      delete mock.db.myDrops[won];
      delete mock.db.myDrops[lost];
      for (const id of [FIXTURE_IDS.cancelled, FIXTURE_IDS.noWinner]) {
        mock.db.myDrops[id] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: 1000,
          bidsUsed: 0,
          spentSantim: 1000,
        };
      }
    });
    expect(screen.getByText("Cancelled · refunded")).toBeInTheDocument();
    expect(screen.getByText("No winner")).toBeInTheDocument();
    expect(screen.queryByText(/came back/)).toBeNull();
    expect(screen.queryByText(/spent ETB/)).toBeNull();
    expect(screen.queryByText(/No bids were placed/)).toBeNull();
  });
});

describe("My drops, pages and live mode (F30b AC 3)", () => {
  it("Upcoming's Show more fetches Active's next page, and every row once", async () => {
    const page = await open("tab=active", (mock) => {
      const tv = mock.db.drops[lgTv]!;
      for (let i = 0; i < 23; i++) {
        const id = `d0000000-0000-4000-8000-${String(900 + i).padStart(12, "0")}`;
        mock.db.drops[id] = {
          ...structuredClone(tv),
          id,
          code: `DR-9${String(i)
            .padStart(4, "0")
            .replace(/[ILOU]/g, "0")}`,
          product: { ...tv.product, name: `Drop ${i}` },
          startAt: new Date(Date.parse(tv.startAt) + (i + 1) * 3_600_000).toISOString(),
        };
        mock.db.myDrops[id] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: tv.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: tv.entryFeeSantim,
        };
      }
    });
    expect(screen.queryByText("Drop 22")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await run(300);
    expect(screen.getByText("Drop 22")).toBeInTheDocument();
    expect(screen.getByText("Drop 0")).toBeInTheDocument(); // page 1 kept, page 2 added (review Q8)
    expect(screen.getAllByRole("link", { name: /^Drop \d+/ })).toHaveLength(23);
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    // Active's two pages, and Finished's first page (F104: both tabs on one scroll), each sent once.
    expect(readsOf(page.mock.log, "active")).toBe(2);
    expect(readsOf(page.mock.log, "finished")).toBe(1);
    expect(page.sent.filter((s) => s.path === "/me/drops")).toHaveLength(3);
  });

  it("live mode (0.13.24 serves GET /me/drops): the route's rows, never Coming soon", async () => {
    const page = await open("tab=active", () => {}, undefined, false);
    expect(card("Galaxy A17")).toBeInTheDocument();
    expect(screen.queryByText(/Coming soon/)).toBeNull();
    expect(readsOf(page.mock.log, "active")).toBe(1);
    expect(readsOf(page.mock.log, "finished")).toBe(1);
  });

  it("back on the page (focus) past its 2 min lifetime: the tab is read again from its first page, then the next with the fresh cursor; within it, nothing (F57)", async () => {
    const queries: unknown[] = [];
    await open(
      "tab=active",
      (mock) => {
        const tv = mock.db.drops[lgTv]!;
        for (let i = 0; i < 23; i++) {
          const id = `d0000000-0000-4000-8000-${String(800 + i).padStart(12, "0")}`;
          mock.db.drops[id] = {
            ...structuredClone(tv),
            id,
            code: `DR-8${String(i).padStart(4, "0")}`,
            startAt: new Date(Date.parse(tv.startAt) + (i + 1) * 3_600_000).toISOString(),
          };
          mock.db.myDrops[id] = {
            registeredAt: new Date().toISOString(),
            entryPaidSantim: tv.entryFeeSantim,
            bidsUsed: 0,
            spentSantim: tv.entryFeeSantim,
          };
        }
      },
      (real) => ({
        ...real,
        GET: ((path: string, init: { params?: { query?: { tab?: string } } }) => {
          if (path === "/me/drops" && init.params?.query?.tab === "active")
            queries.push(init.params.query);
          return (real.GET as (p: string, i: unknown) => unknown)(path, init);
        }) as ApiClient["GET"],
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await run(300);
    expect(queries).toHaveLength(2); // two pages loaded
    // A return within the lifetime reads nothing (F57: the contract's "reload when you need it exact", not every focus).
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await run(300);
    expect(queries).toHaveLength(2);
    act(() => focusManager.setFocused(false));
    // Past the tab's lifetime, by the clock alone: running every timer for 2 min would let the live row's deadline pass,
    // which reads the tab again by its own rule (useOverdue), before the return this test is about.
    vi.setSystemTime(Date.now() + MY_DROPS_STALE_MS);
    const before = queries.length;
    act(() => focusManager.setFocused(true));
    await run(300);
    const again = queries.slice(before) as { tab: string; cursor?: string }[];
    expect(again[0]).toEqual({ tab: "active" }); // the first page: no cursor
    expect(again[1]).toEqual({ tab: "active", cursor: expect.any(String) }); // then the fresh page's cursor
  });
});

describe("My drops on 0.13.24 (F30d)", () => {
  /** The card's photo (decorative: `alt=""`, so no img role). */
  const photo = (name: string) => card(name).querySelector("img")?.getAttribute("src");

  it("the photo is imageSmall when there is one, else the main image (request 021)", async () => {
    const withSmall = await open("tab=active");
    expect(photo("Galaxy A17")).toBe(withSmall.mock.db.drops[galaxy]!.product.imageSmall);
    withSmall.view.unmount();
    const without = await open("tab=active", (mock) => {
      delete mock.db.drops[galaxy]!.product.imageSmall;
    });
    expect(photo("Galaxy A17")).toBe(without.mock.db.drops[galaxy]!.product.image);
  });

  it("a LIVE row past its deadlineAt on the server's clock (no socket): result coming, Enter live drop, no Bid back", async () => {
    await open("tab=active", (mock) => {
      mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() - 5_000).toISOString();
    });
    await run(1000);
    const live = card("Galaxy A17");
    expect(within(live).getByText("Drop ended · result coming")).toBeInTheDocument();
    expect(within(live).queryByText(/Outbid by/)).toBeNull();
    expect(within(live).queryByRole("link", { name: /Bid back/ })).toBeNull();
    expect(within(live).getByRole("link", { name: "Enter live drop" })).toBeInTheDocument();
  });

  it("followed: the socket's clock decides — at 0:00 result coming though the row's deadlineAt is ahead", async () => {
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2_200_000 });
    serve(fake, galaxy, [
      story.snapshot(3411, 2200, { deadlineAt: story.at(2199) }),
      story.you(3411, 2200, { isLeader: false }),
    ]);
    await open("tab=active");
    await run(1000);
    const live = card("Galaxy A17");
    expect(within(live).getByText("Drop ended · result coming")).toBeInTheDocument();
    expect(within(live).queryByRole("link", { name: /Bid back/ })).toBeNull();
  });

  // F12c L1: a silent socket's held deadline is no clock (a bid in the silence moved it); the row's read decides.
  it("followed, then the socket goes silent and its held deadline passes: Bid back stays (the row's deadline is ahead)", async () => {
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2_200_000 });
    serve(fake, galaxy, [
      story.snapshot(3411, 2200, { deadlineAt: story.at(2207) }),
      story.you(3411, 2200, { isLeader: false }),
    ]);
    await open("tab=active", (mock) => {
      mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() + 60_000).toISOString();
    });
    await run(300);
    // Silent, and no new socket gets through: no fresh snapshot to correct the held clock.
    act(() => {
      fake.silence();
      fake.refuse(60_000);
    });
    await run(10_000); // stale after its silence, then its held deadline (7 s) passes while it is
    const live = card("Galaxy A17");
    expect(within(live).queryByText("Drop ended · result coming")).toBeNull();
    expect(within(live).getByRole("link", { name: "Bid back · ETB 10" })).toBeInTheDocument();
  });

  // F12d's live-clock review L1: a deadline a live socket saw pass can't move (later bids are refused), so going
  // silent after it never brings back a priced Bid back.
  it("the live clock reached 0:00, then the socket goes silent: result coming stays, never Bid back", async () => {
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2_200_000 });
    serve(fake, galaxy, [
      story.snapshot(3411, 2200, { deadlineAt: story.at(2199) }),
      story.you(3411, 2200, { isLeader: false }),
    ]);
    await open("tab=active");
    await run(1000);
    expect(within(card("Galaxy A17")).getByText("Drop ended · result coming")).toBeInTheDocument();
    act(() => {
      fake.silence();
      fake.refuse(60_000);
    });
    await run(10_000); // stale, and no fresh snapshot gets through
    const live = card("Galaxy A17");
    expect(within(live).getByText("Drop ended · result coming")).toBeInTheDocument();
    expect(within(live).queryByRole("link", { name: /Bid back/ })).toBeNull();
  });

  it("followed: a reset moved the deadline past the row's old one — still Bid back, no result coming", async () => {
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2_200_000 });
    serve(fake, galaxy, [story.snapshot(3411, 2200), story.you(3411, 2200, { isLeader: false })]);
    await open("tab=active", (mock) => {
      mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() - 5_000).toISOString();
    });
    await run(1000);
    const live = card("Galaxy A17");
    expect(within(live).queryByText("Drop ended · result coming")).toBeNull();
    expect(within(live).getByRole("link", { name: "Bid back · ETB 10" })).toBeInTheDocument(); // you's next fee
  });

  it("a silent socket, the row read with its deadline ahead: no result coming as the clock passes it — the list is read again and the server's answer decides", async () => {
    const page = await open("tab=active", (mock) => {
      mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() + 3_000).toISOString();
    });
    const reads = () => readsOf(page.mock.log, "active");
    expect(reads()).toBe(1);
    expect(
      within(card("Galaxy A17")).getByRole("link", { name: "Bid back · ETB 10" }),
    ).toBeInTheDocument();
    const random = vi.spyOn(Math, "random").mockReturnValue(0.5);
    await run(4_000); // past the deadline read: never "ended" from the phone's guess
    // Read again once, after a random 0–10 s (F75b: the deadline is every player's same second): not at the deadline.
    expect(reads()).toBe(1);
    await run(MY_DROPS_AGAIN_SPREAD_MS / 2);
    expect(reads()).toBe(2);
    random.mockRestore();
    await run(300);
    // The server answered after the deadline, the drop still LIVE: now it is past it for good.
    expect(within(card("Galaxy A17")).getByText("Drop ended · result coming")).toBeInTheDocument();
    expect(within(card("Galaxy A17")).queryByRole("link", { name: /Bid back/ })).toBeNull();
  });

  it("a bid moved the deadline after the read (a silent socket): when the old one passes, never result coming — read again, the new deadline decides", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let reads = 0;
    const page = await open(
      "tab=active",
      (mock) => {
        mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() + 3_000).toISOString();
      },
      (real) => ({
        ...real,
        GET: (async (path: string, init: { params?: { query?: { tab?: string } } }) => {
          if (path === "/me/drops" && init.params?.query?.tab === "active" && ++reads === 2)
            await held; // the re-read on its way
          return (real.GET as (p: string, i: unknown) => unknown)(path, init);
        }) as ApiClient["GET"],
      }),
    );
    page.mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() + 60_000).toISOString(); // a bid on the server
    await run(3_500 + MY_DROPS_AGAIN_SPREAD_MS); // the old deadline passed, and the spread's random wait
    expect(reads).toBe(2); // read again
    const live = () => card("Galaxy A17");
    expect(within(live()).queryByText("Drop ended · result coming")).toBeNull(); // no guess meanwhile
    expect(within(live()).getByRole("link", { name: "Bid back · ETB 10" })).toBeInTheDocument();
    release();
    await run(300);
    expect(within(live()).queryByText("Drop ended · result coming")).toBeNull();
    expect(within(live()).getByRole("link", { name: "Bid back · ETB 10" })).toBeInTheDocument();
  });

  it("judged on the server's clock (2 min ahead): a deadline a minute ahead of the phone is past by the read — result coming", async () => {
    fake = createFakeLive({ serverOffsetMs: 120_000 }); // one server: its socket's clock too
    await open(
      "tab=active",
      (mock) => {
        mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() + 60_000).toISOString();
      },
      undefined,
      true,
      120_000,
    );
    expect(within(card("Galaxy A17")).getByText("Drop ended · result coming")).toBeInTheDocument();
  });

  it("…and the mirror (the server 2 min behind): a deadline a minute behind the phone is still ahead — Bid back, nothing read again", async () => {
    fake = createFakeLive({ serverOffsetMs: -120_000 });
    const page = await open(
      "tab=active",
      (mock) => {
        mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() - 60_000).toISOString();
      },
      undefined,
      true,
      -120_000,
    );
    await run(2_000);
    expect(within(card("Galaxy A17")).queryByText("Drop ended · result coming")).toBeNull();
    expect(
      within(card("Galaxy A17")).getByRole("link", { name: "Bid back · ETB 10" }),
    ).toBeInTheDocument();
    expect(readsOf(page.mock.log, "active")).toBe(1);
  });

  it("PAUSED, read past its old deadline (a paused clock stands still): never result coming, Bid back stays", async () => {
    await open("tab=active", (mock) => {
      mock.db.drops[galaxy]!.status = "PAUSED";
      mock.db.drops[galaxy]!.deadlineAt = new Date(Date.now() - 30_000).toISOString();
    });
    await run(1_000);
    expect(within(card("Galaxy A17")).queryByText("Drop ended · result coming")).toBeNull();
    expect(
      within(card("Galaxy A17")).getByRole("link", { name: "Bid back · ETB 10" }),
    ).toBeInTheDocument();
  });

  it("read PAUSED, resumed on the socket and run out: the socket's clock decides — result coming, no Bid back", async () => {
    const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2_200_000 });
    serve(fake, galaxy, [
      story.snapshot(3411, 2200, { deadlineAt: story.at(2199) }),
      story.you(3411, 2200, { isLeader: false }),
    ]);
    await open("tab=active", (mock) => {
      mock.db.drops[galaxy]!.status = "PAUSED";
    });
    await run(1_000);
    expect(within(card("Galaxy A17")).getByText("Drop ended · result coming")).toBeInTheDocument();
    expect(within(card("Galaxy A17")).queryByRole("link", { name: /Bid back/ })).toBeNull();
  });

  it("the upcoming and finished rows' photos fall back to the main image too", async () => {
    const page = await open("tab=active", (mock) => {
      mock.db.myDrops[lgTv] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: mock.db.drops[lgTv]!.entryFeeSantim,
        bidsUsed: 0,
        spentSantim: mock.db.drops[lgTv]!.entryFeeSantim,
      };
      delete mock.db.drops[lgTv]!.product.imageSmall;
      delete mock.db.drops[lost]!.product.imageSmall;
    });
    const upcoming = screen.getByRole("link", { name: /LG 55/ });
    expect(upcoming.querySelector("img")?.getAttribute("src")).toBe(
      page.mock.db.drops[lgTv]!.product.image,
    );
    page.view.unmount();
    const finished = await open("tab=finished", (mock) => {
      delete mock.db.drops[lost]!.product.imageSmall;
    });
    const name = finished.mock.db.drops[lost]!.product.name;
    expect(photo(name)).toBe(finished.mock.db.drops[lost]!.product.image);
  });
});

describe("My drops, a failed Show more (review Q2)", () => {
  it("says so, and Show more stays to try the same page again", async () => {
    const page = await open("tab=active", (mock) => {
      const tv = mock.db.drops[lgTv]!;
      for (let i = 0; i < 23; i++) {
        const id = `d0000000-0000-4000-8000-${String(900 + i).padStart(12, "0")}`;
        mock.db.drops[id] = {
          ...structuredClone(tv),
          id,
          product: { ...tv.product, name: `Drop ${i}` },
        };
        mock.db.myDrops[id] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: tv.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: tv.entryFeeSantim,
        };
      }
    });
    const failing = page.mock.scenario("myDrops:NETWORK");
    page.mock.handlers.unshift(failing);
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await run(8000); // the query's retries
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong");
    page.mock.handlers.splice(page.mock.handlers.indexOf(failing), 1);
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await run(300);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByRole("link", { name: /^Drop \d+/ })).toHaveLength(23);
  });
});

describe("My drops on one scroll (F104)", () => {
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it("Live now sits first; with no live drop the section isn't there (AC2)", async () => {
    const first = await open("");
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent("Live now");
    first.view.unmount();
    await open("", (mock) => {
      delete mock.db.myDrops[galaxy];
    });
    expect(screen.queryByRole("heading", { name: "Live now" })).toBeNull();
    expect(document.querySelector("[data-live-card]")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent("Finished");
  });

  it("one strong button each: Claim is the dark ink button, Bid back the mint one (AC4)", async () => {
    await open("");
    const claim = within(done("Galaxy A17")).getByRole("link", { name: "Claim your prize" });
    expect(claim).toHaveClass("bg-indigo", "text-white");
    expect(claim).not.toHaveClass("bg-mint");
    const bid = within(card("Galaxy A17")).getByRole("link", { name: "Bid back · ETB 10" });
    expect(bid).toHaveClass("bg-mint");
    expect(
      screen.getAllByRole("link").filter((link) => link.classList.contains("bg-mint")),
    ).toEqual([bid]);
  });

  it("?tab=finished (Home's and Me's links) scrolls to Finished once it is drawn; a plain visit doesn't scroll", async () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    const first = await open("");
    expect(document.getElementById(FINISHED_ID)).not.toBeNull();
    expect(scrolled).toEqual([]);
    first.view.unmount();
    await open("tab=finished");
    expect(scrolled).toEqual([document.getElementById(FINISHED_ID)]);
  });

  it("an upcoming row's start: a countdown under a day (the server's clock), the date beyond it", async () => {
    const entered = (mock: Mock) => {
      mock.db.myDrops[lgTv] = {
        registeredAt: new Date().toISOString(),
        entryPaidSantim: 2000,
        bidsUsed: 0,
        spentSantim: 2000,
      };
    };
    const soon = await open("", (mock) => {
      entered(mock);
      mock.db.drops[lgTv]!.startAt = new Date(Date.now() + 2 * 3_600_000).toISOString();
    });
    const row = () => screen.getByRole("link", { name: /LG 55" TV/ });
    expect(row().textContent).toMatch(/Starts in 2:00:00 · /);
    await run(1_000);
    expect(row().textContent).toMatch(/Starts in 1:59:59 · /); // the one shared second
    soon.view.unmount();
    await open("", (mock) => {
      entered(mock);
      mock.db.drops[lgTv]!.startAt = new Date(Date.now() + 3 * 86_400_000).toISOString();
    });
    expect(row().textContent).toMatch(/Starts (?!in )/);
    expect(row().textContent).not.toMatch(/\d+:\d\d:\d\d/);
  });

  it("an upcoming row's countdown is the server's even with no live card (the phone 3 min slow): the read's clock (review L1)", async () => {
    fake = createFakeLive({ serverOffsetMs: 180_000 }); // one server: its socket's clock too
    await open(
      "",
      (mock) => {
        delete mock.db.myDrops[galaxy]; // no Live now card: no pong offset on the page
        mock.db.myDrops[lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: 2000,
          bidsUsed: 0,
          spentSantim: 2000,
        };
        // Two hours from the server's now (the phone's now + 3 min).
        mock.db.drops[lgTv]!.startAt = new Date(Date.now() + 180_000 + 2 * 3_600_000).toISOString();
      },
      undefined,
      true,
      180_000,
    );
    expect(document.querySelector("[data-live-card]")).toBeNull();
    const row = () => screen.getByRole("link", { name: /LG 55" TV/ });
    expect(row().textContent).toMatch(/Starts in 2:00:00 · /);
    await run(1_000);
    expect(row().textContent).toMatch(/Starts in 1:59:59 · /);
  });

  it("one tab's first read fails: one error state for the page (no half list), and its Retry reads it again", async () => {
    let failing = true;
    await open(
      "",
      () => {},
      (real) => ({
        ...real,
        GET: ((path: string, init: { params?: { query?: { tab?: string } } }) => {
          if (path === "/me/drops" && init.params?.query?.tab === "finished" && failing)
            return Promise.resolve({
              error: { type: "about:blank", title: "Internal", status: 500, code: "INTERNAL" },
              response: new Response(null, { status: 500 }),
            });
          return (real.GET as (p: string, i: unknown) => unknown)(path, init);
        }) as ApiClient["GET"],
      }),
    );
    await run(8_000); // the query's retries
    expect(screen.queryAllByRole("article")).toEqual([]);
    expect(screen.queryByRole("heading", { name: "No drops yet" })).toBeNull();
    failing = false;
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    await run(300);
    expect(card("Galaxy A17")).toBeInTheDocument();
    expect(done("Galaxy A17")).toBeInTheDocument();
  });

  it("Finished's Show more fetches Finished's next page (Active's isn't read again)", async () => {
    const page = await open("", (mock) => {
      const base = mock.db.drops[lost]!;
      for (let i = 0; i < 23; i++) {
        const id = `d0000000-0000-4000-8000-${String(700 + i).padStart(12, "0")}`;
        mock.db.drops[id] = {
          ...structuredClone(base),
          id,
          code: `DR-7${String(i).padStart(4, "0")}`,
          product: { ...base.product, name: `Old ${i}` },
        };
        if (mock.db.results[lost]) mock.db.results[id] = structuredClone(mock.db.results[lost]!);
        mock.db.myDrops[id] = structuredClone(mock.db.myDrops[lost]!);
      }
    });
    const finished = () =>
      within(document.getElementById(FINISHED_ID)!).getAllByRole("article").length;
    const before = finished();
    expect(readsOf(page.mock.log, "active")).toBe(1);
    const buttons = screen.getAllByRole("button", { name: "Show more" });
    expect(buttons).toHaveLength(1); // Active has one page: only Finished's
    fireEvent.click(buttons[0]!);
    await run(300);
    expect(finished()).toBeGreaterThan(before);
    expect(readsOf(page.mock.log, "finished")).toBe(2);
    expect(readsOf(page.mock.log, "active")).toBe(1);
  });
});
