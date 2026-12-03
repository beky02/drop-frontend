// F04b: A3 Detail (`/drop?id=`) — the drop from `GET /drops/{dropId}`, the pinned bar by state, G5, the read states and
// Share — against the shared mock API through the app's real wiring, as Selam_42 or a browser outside telebirr.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { TIME_ZONE } from "@drop/i18n";
import { createTelebirrBridge } from "@drop/telebirr";
import { ACTION_BAR_SPACE } from "@drop/ui";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderDetail } from "../../test/detail";

const navigation = vi.hoisted(() => {
  let search = new URLSearchParams();
  return {
    push: vi.fn(),
    replace: vi.fn(),
    search: () => search,
    setUrl(href: string) {
      search = new URL(href, "https://app.test").searchParams;
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => navigation.search(),
}));
// next/link needs Next's router; a plain anchor keeps the href the app built (and drops `prefetch`).
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    prefetch?: boolean;
  }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

/** An element's text with the no-break spaces that keep amounts whole read as spaces. */
const text = (node: Element | null | undefined) =>
  node?.textContent?.replaceAll("\u00a0", " ") ?? null;

const mock = setupMockServer();
beforeAll(() => mock.listen());
beforeEach(() => {
  navigation.push.mockReset();
  navigation.replace.mockReset();
});
afterEach(() => {
  mock.reset();
  // jsdom has neither; a test that adds one takes it away again.
  delete (navigator as { share?: unknown }).share;
  delete (navigator as { clipboard?: unknown }).clipboard;
});
afterAll(() => mock.close());

const { lgTv, galaxy, won } = FIXTURE_IDS;
const DAY = 86_400_000;

async function openDrop(
  id: string,
  boot: Parameters<typeof renderDetail>[0] = {},
  options: Parameters<typeof renderDetail>[1] = {},
) {
  mock.db.me.preferences.locale = options.locale ?? "en";
  navigation.setUrl(`/drop/?id=${encodeURIComponent(id)}`);
  return renderDetail(boot, options);
}
const openLgTv = async (
  ...args: [Parameters<typeof renderDetail>[0]?, Parameters<typeof renderDetail>[1]?]
) => {
  const opened = await openDrop(lgTv, ...args);
  await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' });
  return opened;
};
const bar = () => document.querySelector("[data-action-bar]") as HTMLElement;
const ops = () => mock.log.map((entry) => entry.op);
const anonymous = () => ({ bridge: createTelebirrBridge(undefined) });
const addis = (iso: string) =>
  new Intl.DateTimeFormat("en", {
    timeZone: TIME_ZONE,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));

describe("A3: the drop", () => {
  it("shows the API's drop: photo and tag, name, store, stats, specs, fee table, phases and the six rules", async () => {
    await openLgTv();
    const drop = mock.db.drops[lgTv]!;
    expect(document.querySelector("img")).toHaveAttribute("src", drop.product.image);
    expect(screen.getByText("Winner takes it home")).toBeInTheDocument();
    expect(screen.getByText("Sold in Addis at [STORE]")).toBeInTheDocument();
    const stats = [...document.querySelectorAll("main > dl > div")].map((stat) => [
      text(stat.querySelector("dt")),
      text(stat.querySelector("dd")),
    ]);
    expect(stats).toEqual([
      ["Entry fee", "ETB 10"],
      ["Joined", "2,140"],
      ["Each bid", "ETB 2 to ETB 40"],
    ]);
    const specs = within(screen.getByRole("region", { name: "Specs" }));
    expect(specs.getByText("Screen")).toBeInTheDocument();
    expect(specs.getByText('55" 4K UHD')).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "What it can cost (max ETB 168)" });
    expect(within(table).getAllByRole("row")).toHaveLength(12);
    expect(table.querySelector("[data-last-total]")).toHaveTextContent("ETB 168");
    const phases = within(
      screen.getByRole("region", { name: "After each bid the clock resets to" }),
    );
    expect(phases.getAllByRole("listitem").map(text)).toEqual([
      "Warm-up · 5:00",
      "Heating · 3:00",
      "Hot · 1:00",
      "Final · 0:30",
    ]);
    const rules = within(screen.getByRole("region", { name: "How this drop works" }));
    expect(rules.getAllByRole("listitem").map(text)).toEqual([
      "Pay ETB 10 to join",
      "Each bid restarts the clock",
      "Each bid costs a bit more",
      "Last bidder takes it home",
      "The clock shrinks from 5:00 to 0:30",
      "Cancelled = every birr back",
    ]);
  });

  it("the top bar: back to Home's Upcoming tab, when it starts (a date and time, no countdown), share", async () => {
    await openLgTv();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/?tab=upcoming");
    expect(screen.getByText(`Starts ${addis(mock.db.drops[lgTv]!.startAt)}`)).toBeInTheDocument();
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });

  it("the pinned bar names the price and when joining closes; the page leaves room for it", async () => {
    await openLgTv();
    expect(within(bar()).getByRole("button", { name: "Join drop · ETB 10" })).toBeInTheDocument();
    expect(
      within(bar()).getByText(
        `Joining closes at ${addis(mock.db.drops[lgTv]!.registrationClosesAt)} · entry fee is non-refundable`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("main").className).toContain(ACTION_BAR_SPACE);
  });

  it("the phases and the rule about them come from the API, not the design's numbers", async () => {
    mock.db.drops[lgTv]!.phases = [
      { fromS: 0, resetS: 240, kind: "WARMUP" },
      { fromS: 900, resetS: 120, kind: "HEATING" },
      { fromS: 1800, resetS: 45, kind: "HOT" },
      { fromS: 2400, resetS: 20, kind: "FINAL" },
    ];
    await openLgTv();
    expect(screen.getByText("The clock shrinks from 4:00 to 0:20")).toBeInTheDocument();
    expect(screen.getByText("Final · 0:20")).toBeInTheDocument();
  });

  it("a free drop has no entry stat or entry row and reads Join drop · Free (design-spec §8.5)", async () => {
    mock.db.drops[lgTv]!.entryFeeSantim = 0;
    mock.db.drops[lgTv]!.maxSpendSantim = 15800;
    await openLgTv();
    expect(screen.queryByText("Entry fee")).toBeNull();
    expect(screen.queryByText("Entry fee · non-refundable")).toBeNull();
    expect(screen.queryByText(/ETB 0\b/)).toBeNull();
    expect(
      screen.getByRole("table", { name: "What it can cost (max ETB 158)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Joining is free")).toBeInTheDocument();
    expect(within(bar()).getByRole("button", { name: "Join drop · Free" })).toBeInTheDocument();
    expect(
      within(bar()).getByText(
        `Joining closes at ${addis(mock.db.drops[lgTv]!.registrationClosesAt)}`,
      ),
    ).toBeInTheDocument();
    expect(bar().textContent).not.toContain("non-refundable");
  });

  it("in Amharic", async () => {
    await openLgTv({}, { locale: "am" });
    expect(within(bar()).getByRole("button", { name: "ጨረታውን ይቀላቀሉ · ETB 10" })).toBeInTheDocument();
    expect(screen.getByText("ETB 10 ከፍለው ይቀላቀሉ")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "ቢበዛ የሚያስወጣው (ETB 168)" })).toBeInTheDocument();
  });
});

describe("the pinned bar by state", () => {
  it("before registrationOpensAt: when joining opens, and nothing to tap", async () => {
    const opens = new Date(Date.now() + DAY).toISOString();
    mock.db.drops[lgTv]!.registrationOpensAt = opens;
    await openLgTv();
    expect(within(bar()).getByText(`Joining opens ${addis(opens)}`)).toBeInTheDocument();
    expect(within(bar()).queryByRole("button")).toBeNull();
    expect(ops()).not.toContain("POST /drops/{dropId}/registrations");
  });

  it("already joined (the user's own /me/drops, F64): Go to waiting room, a link", async () => {
    mock.db.myDrops[lgTv] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
    await openLgTv();
    expect(within(bar()).getByRole("link", { name: "Go to waiting room" })).toHaveAttribute(
      "href",
      `/drop/wait/?id=${lgTv}`,
    );
    expect(within(bar()).queryByRole("button")).toBeNull();
  });

  it("postponed: no priced button — the note, See upcoming drops, and Postponed in the top bar (plan gate G2)", async () => {
    mock.db.drops[lgTv]!.status = "POSTPONED";
    await openLgTv();
    expect(within(bar()).getByText("This drop has been postponed.")).toBeInTheDocument();
    expect(within(bar()).getByRole("link", { name: "See upcoming drops" })).toHaveAttribute(
      "href",
      "/?tab=upcoming",
    );
    expect(bar().textContent).not.toContain("ETB");
    expect(screen.getByRole("banner")).toHaveTextContent("Postponed");
    // 0.5.0: a postponed drop is listed with the results.
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/?tab=results");
  });

  it("outside telebirr: the drop as everyone sees it, no join and no share — open DROP in telebirr", async () => {
    await openDrop(lgTv, anonymous());
    expect(await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' })).toBeInTheDocument();
    expect(within(bar()).getByText("Open DROP in telebirr to join.")).toBeInTheDocument();
    expect(within(bar()).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    // The drop, and the public `/config` the share link's host comes from (F31b: no share read).
    expect(ops().filter((op) => op !== "GET /config")).toEqual(["GET /drops/{dropId}"]);
    expect(mock.log.every((entry) => !entry.authenticated)).toBe(true);
  });
});

describe("G5 and ended drops", () => {
  it("a live drop shows G5: Watch live goes to the live room, See upcoming drops to Home", async () => {
    await openDrop(galaxy);
    expect(await screen.findByRole("heading", { name: "Joining has closed" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Galaxy A17" })).toBeInTheDocument();
    expect(bar()).toBeNull();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/?tab=live");
    fireEvent.click(screen.getByRole("button", { name: "Watch live" }));
    expect(navigation.push).toHaveBeenCalledWith(`/drop/live/?id=${galaxy}`);
    fireEvent.click(screen.getByRole("button", { name: "See upcoming drops" }));
    expect(navigation.push).toHaveBeenCalledWith("/?tab=upcoming");
  });

  it("a JOIN_CLOSED answer (the drop started meanwhile) shows G5 instead of the sheet", async () => {
    mock.use("join:JOIN_CLOSED", { once: true });
    const opened = await openLgTv();
    fireEvent.click(within(bar()).getByRole("button", { name: "Join drop · ETB 10" }));
    const a4 = await screen.findByRole("dialog", { name: "Pay the entry fee to join" });
    fireEvent.click(within(a4).getByRole("button", { name: "Pay ETB 10 & join" }));
    expect(await screen.findByRole("heading", { name: "Joining has closed" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opened.keys.get(lgTv)).toBeNull();
    expect(mock.db.wallet.balanceSantim).toBe(8500);
  });

  it("an ended drop goes to its result", async () => {
    await openDrop(won);
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith(`/drop/result/?id=${won}`));
    expect(bar()).toBeNull();
  });
});

describe("reading the drop", () => {
  it("G1 with the page's heading while the session starts and the drop loads", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await openDrop(lgTv, { delay: (path) => (path === `/drops/${lgTv}` ? held : undefined) });
    expect(screen.getByRole("heading", { level: 1, name: "Drop details" })).toBeInTheDocument();
    expect(document.querySelector('[aria-busy="true"] [data-skeleton]')).not.toBeNull();
    release();
    expect(await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' })).toBeInTheDocument();
  });

  it("fetched once the session has settled, never before, and without its token (B31's shared answer; F64)", async () => {
    await openLgTv();
    expect(mock.log.find((entry) => entry.op === "GET /drops/{dropId}")?.authenticated).toBe(false);
    expect(ops().filter((op) => op === "GET /drops/{dropId}")).toHaveLength(1);
  });

  it("no answer: G3, and Try again fetches it again", async () => {
    // The read is retried twice on a network failure before G3 shows.
    for (let i = 0; i < 3; i += 1) mock.use("drop:NETWORK", { once: true });
    await openDrop(lgTv);
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' })).toBeInTheDocument();
  });

  it("an id that isn't a UUID is never fetched; a drop the server doesn't know says so too", async () => {
    const first = await openDrop("demo-drop");
    expect(
      await screen.findByRole("heading", { name: "This drop isn't available" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Drop details" })).toBeInTheDocument();
    expect(ops()).not.toContain("GET /drops/{dropId}");
    first.view.unmount();

    await openDrop("d0000000-0000-4000-8000-00000000dead");
    expect(
      await screen.findByRole("heading", { name: "This drop isn't available" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See upcoming drops" })).toHaveAttribute(
      "href",
      "/?tab=upcoming",
    );
  });

  it("any other failure shows the generic error with Try again", async () => {
    mock.use("drop:FORBIDDEN", { once: true });
    await openDrop(lgTv);
    expect(
      await screen.findByRole("heading", { name: "Something went wrong" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: 'LG 55" TV' })).toBeInTheDocument();
  });
});

describe("Share", () => {
  /** The share page's host is `/config`'s: tap once it has answered (before, the app's fallback host builds it). */
  const configRead = () =>
    waitFor(() =>
      expect(mock.log.some((entry) => entry.op === "GET /config" && entry.status === 200)).toBe(
        true,
      ),
    );
  it("uses the Web Share API with the share page, built on the client: no GET /drops/{id}/share (F31b)", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    await openLgTv();
    await configRead();
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({
        url: `https://drop.test/d/${mock.db.drops[lgTv]!.code}`, // 0.13.14: the share page
      }),
    );
    expect(ops()).not.toContain("GET /drops/{dropId}/share");
    await act(async () => {}); // let the share's outcome land before saying no toast came (review Q7)
    expect(screen.queryByText("Link copied")).toBeNull();
  });

  it("without it (Android's WebView), copies the link and says Link copied", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await openLgTv();
    await configRead();
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(await screen.findByText("Link copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(`https://drop.test/d/${mock.db.drops[lgTv]!.code}`);
    // In the toast region that is always there, so it is read out.
    expect(screen.getByText("Link copied").closest('[role="status"]')).not.toBeNull();
  });

  it("a cancelled share sheet says nothing; a share that can't happen says so", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("cancelled", "AbortError"));
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    await openLgTv();
    await configRead();
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(share).toHaveBeenCalled());
    await act(async () => {}); // the cancel's outcome lands first (review Q7)
    expect(screen.queryByText("We couldn't share this drop. Please try again.")).toBeNull();

    share.mockRejectedValue(new DOMException("no activation", "NotAllowedError"));
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(
      await screen.findByText("We couldn't share this drop. Please try again."),
    ).toBeInTheDocument();
  });

  it("a share host that isn't a bare host gives no link: never shared or copied, the share failed (review SEC1)", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mock.db.config.links.shareHost = "javascript:alert(1)//";
    await openLgTv();
    await configRead();
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(
      await screen.findByText("We couldn't share this drop. Please try again."),
    ).toBeInTheDocument();
    expect(share).not.toHaveBeenCalled();
    expect(writeText).not.toHaveBeenCalled();
  });
});
