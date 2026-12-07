// F90: the MIX drop page (the owner's boards "Mix · drop, upcoming (signed in)" and "Mix · business kit, upcoming
// (signed in)") on the app's wiring: the balance line only for someone who can join and pay the entry, the photos, the
// kit's items and worth, About the prize, How to win on the drop's own numbers, Coming up next from the drops list,
// the share row and the help card. F90b: contract 0.13.45's prize content (B36): the description, the key facts, the
// highlights, each kit row's note, value and picture, Start your business, the joined line and the small thumbnails, each
// present and absent, and a 0.13.44 answer (staging until the owner's redeploy) drawn as F90 drew it.
import type { Schemas } from "@drop/api";
import { messages as dropMoreCopy } from "@drop/i18n/messages/dropMore";
import { createMockApi, FIXTURE_IDS, dropCode } from "@drop/api/mocks";
import { createTelebirrBridge } from "@drop/telebirr";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { act, fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useToasts } from "../../state/toasts";
import { renderLiveRoom, serve } from "../../test/live-room";
import { DropDetailRoute } from "./drop-detail";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/drop/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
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
type Mock = ReturnType<typeof createMockApi>;

beforeEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 27, 9, 0, 0));
  fake = createFakeLive();
  const story = liveStory({ dropId: galaxy, startedAtMs: fake.serverNow() - 2200_000 });
  serve(fake, galaxy, [story.lobby(100, 2200)]);
  useToasts.setState(useToasts.getInitialState(), true);
});
afterEach(() => vi.useRealTimers());

async function open(
  id: string,
  prepare: (mock: Mock) => void = () => {},
  { guest = false, locale = "en" }: { guest?: boolean; locale?: "en" | "am" } = {},
) {
  search = new URLSearchParams(`code=${dropCode(id)}`);
  const mock = createMockApi({ liveUrl: FAKE_LIVE_URL });
  prepare(mock);
  const room = await renderLiveRoom(fake, {
    mock,
    mocked: true,
    locale,
    copy: PAGE_MESSAGES.drop,
    ...(guest ? { bridge: () => createTelebirrBridge(undefined) as never } : {}),
    route: (deps) => <DropDetailRoute api={deps.api} session={deps.session} />,
  });
  await run(300);
  await run(300); // the lower blocks' chunk, then the drops list they read
  return { ...room, mock };
}

const joined = (mock: Mock) => {
  mock.db.myDrops[lgTv] = {
    registeredAt: new Date().toISOString(),
    entryPaidSantim: 1000,
    bidsUsed: 0,
    spentSantim: 1000,
  };
};
/** A kit drop (B33's shape): the TV drop's product turned into a kit of 2 + 2 + 4 items, its rows the items alone. */
const asKit = (mock: Mock) => {
  const product = mock.db.drops[lgTv]!.product;
  product.kind = "KIT";
  product.name = "Barber starter kit";
  product.category = "BARBER";
  product.highlights = []; // a KIT's are always empty (0.13.45)
  product.items = [
    { name: '43" Smart TV', qty: 2 },
    { name: "Barber chair", qty: 2 },
    { name: "Clipper set", qty: 4 },
  ];
};
const SMALL_TV = "https://cdn.drop.test/products/smart-tv-160.webp";
/**
 * The owner's Game zone kit (request 027's sample): each row's note and its total value (2 × PS5 = ETB 136,000, not a
 * unit price), adding up to the kit's ETB 230,000; the first row's own picture, the second's an http one (not shown),
 * and three business ideas.
 */
const asGameZone = (mock: Mock) => {
  const product = mock.db.drops[lgTv]!.product;
  product.kind = "KIT";
  product.name = "Game zone kit";
  product.category = "GAMING";
  product.referencePriceSantim = 23_000_000;
  product.highlights = [];
  product.items = [
    {
      qty: 2,
      name: '43" Smart TV',
      note: "Full HD, HDMI, wall mount included",
      valueSantim: 7_600_000,
      imageSmall: SMALL_TV,
    },
    {
      qty: 2,
      name: "PlayStation 5",
      note: "Disc edition, 1 TB",
      valueSantim: 13_600_000,
      imageSmall: "http://cdn.drop.test/products/ps5-160.webp",
    },
    {
      qty: 4,
      name: "DualSense controller",
      note: "Wireless, rechargeable",
      valueSantim: 1_800_000,
      imageSmall: null,
    },
  ];
  product.businessIdeas = [
    "Open a game zone with 2 playing stations.",
    "Charge per hour or per match.",
    "Everything arrives together, in one delivery.",
  ];
};
/** Another scheduled drop in the list, a copy of the TV drop under its own id and name. */
const another = (mock: Mock, id: string, name: string, hoursAway: number) => {
  const tv = mock.db.drops[lgTv]!;
  mock.db.drops[id] = {
    ...structuredClone(tv),
    id,
    code: `DR-${id.slice(-5).toUpperCase()}`,
    startAt: new Date(Date.now() + hoursAway * 3_600_000).toISOString(),
    product: { ...structuredClone(tv.product), id: id.replace(/^b/, "c"), name },
  } satisfies Schemas["DropDetail"];
};

describe("the balance line (plan D1)", () => {
  it("someone who can join sees what their balance covers: the entry, then the ladder's bids", async () => {
    await open(lgTv); // the sample wallet: ETB 85; entry ETB 10, then 2+3+5+8+10+15+20 = 63 of the 75 left
    expect(screen.getByTestId("covers")).toHaveTextContent("Your ETB 85 covers the entry + 7 bids");
  });

  it("one bid reads singular, from the server's balance", async () => {
    await open(lgTv, (mock) => {
      mock.db.wallet.balanceSantim = 1400; // entry 10, then the first fee (2) fits, the second (3) doesn't
    });
    expect(screen.getByTestId("covers")).toHaveTextContent("Your ETB 14 covers the entry + 1 bid");
  });

  it("none under the entry, none when the entry alone fits, none once joined, none for a guest", async () => {
    const under = await open(lgTv, (mock) => {
      mock.db.wallet.balanceSantim = 500;
    });
    expect(screen.queryByTestId("covers")).toBeNull();
    under.view.unmount();
    const exact = await open(lgTv, (mock) => {
      mock.db.wallet.balanceSantim = 1100; // the entry, and ETB 1 short of the first bid
    });
    expect(screen.queryByTestId("covers")).toBeNull();
    exact.view.unmount();
    const inIt = await open(lgTv, joined);
    expect(screen.queryByTestId("covers")).toBeNull();
    inIt.view.unmount();
    await open(lgTv, () => {}, { guest: true });
    expect(screen.getByRole("button", { name: "Log in or sign up" })).toBeInTheDocument();
    expect(screen.queryByTestId("covers")).toBeNull();
  });
});

describe("in Amharic", () => {
  it("the balance line and the kit's count read as the board's lines, with the server's numbers", async () => {
    const am = dropMoreCopy.am;
    await open(lgTv, asKit, { locale: "am" });
    expect(screen.getByTestId("covers")).toHaveTextContent(
      am.covers.replace("{balance}", "ETB 85").replace("{bids, plural, other {#}}", "7"),
    );
    expect(
      within(screen.getByTestId("kit")).getByText(
        am.kitCount.replace("{count, plural, other {#}}", "8"),
      ),
    ).toBeInTheDocument();
  });
});

describe("the cost card", () => {
  it("the drop's entry, its fee range and the most it can cost", async () => {
    await open(lgTv);
    const cost = within(screen.getByTestId("cost"));
    expect(cost.getByText("ETB 10")).toBeInTheDocument(); // entry
    expect(cost.getByText("ETB 2–40")).toBeInTheDocument(); // the ladder's least and most
    expect(cost.getByText("ETB 168")).toBeInTheDocument(); // maxSpendSantim
  });
});

describe("the photos", () => {
  const big = () => screen.getByTestId("stage").querySelector("img")!;

  it("thumbnails with two photos or more; a tap shows that one, its count and its pressed state", async () => {
    const { mock } = await open(lgTv);
    const product = mock.db.drops[lgTv]!.product;
    expect(big()).toHaveAttribute("src", product.imageMedium);
    expect(within(screen.getByTestId("stage")).getByText("1/2")).toBeInTheDocument();
    const second = screen.getByRole("button", { name: "Photo 2" });
    expect(second).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(second);
    expect(second).toHaveAttribute("aria-pressed", "true");
    expect(big()).toHaveAttribute("src", product.images[1]);
    expect(within(screen.getByTestId("stage")).getByText("2/2")).toBeInTheDocument();
  });

  it("only https photos: an http one is left out, and one photo has no thumbnails", async () => {
    await open(lgTv, (mock) => {
      const product = mock.db.drops[lgTv]!.product;
      product.images = [product.images[0]!, "http://cdn.drop.test/products/plain.png"];
    });
    expect(screen.queryByRole("button", { name: /^Photo \d$/ })).toBeNull();
    expect(screen.queryByText("1/2")).toBeNull();
  });
});

describe("a kit (the business-kit board)", () => {
  it("every item as qty × name, their count, the kit's worth; no specifications", async () => {
    await open(lgTv, asKit);
    const kit = within(screen.getByTestId("kit"));
    expect(kit.getByRole("heading", { name: "In the kit" })).toBeInTheDocument();
    expect(kit.getByText("8 items")).toBeInTheDocument();
    expect(kit.getByText('2 × 43" Smart TV')).toBeInTheDocument();
    expect(kit.getByText("2 × Barber chair")).toBeInTheDocument();
    expect(kit.getByText("4 × Clipper set")).toBeInTheDocument();
    expect(within(screen.getByTestId("kit-total")).getByText("ETB 150,000")).toBeInTheDocument();
    expect(screen.queryByTestId("specs")).toBeNull();
    // Rows with no note, value or picture (each optional in 0.13.45), and no business ideas: the item alone.
    expect(kit.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      '2 × 43" Smart TV',
      "2 × Barber chair",
      "4 × Clipper set",
    ]);
    expect(screen.queryByText("Start your business")).toBeNull();
  });

  it("a product has no kit block", async () => {
    await open(lgTv);
    expect(screen.queryByTestId("kit")).toBeNull();
  });
});

describe("About the prize", () => {
  it("a product's specifications as given, its condition, warranty and delivery", async () => {
    await open(lgTv);
    const specs = within(screen.getByTestId("specs"));
    expect(specs.getByText("Screen")).toBeInTheDocument();
    expect(specs.getByText('55" 4K UHD')).toBeInTheDocument();
    const about = within(screen.getByTestId("about"));
    expect(about.getByText("New")).toBeInTheDocument();
    expect(about.getByText("2 years")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("delivery")).getByText("[DELIVERY TERMS]"),
    ).toBeInTheDocument();
  });

  it("a condition without words yet, no warranty and no delivery terms: their cards stay out", async () => {
    await open(lgTv, (mock) => {
      const product = mock.db.drops[lgTv]!.product;
      product.condition = "USED";
      delete product.warranty;
      product.deliveryTerms = "  ";
    });
    const about = within(screen.getByTestId("about"));
    expect(about.queryByText("Condition")).toBeNull();
    expect(about.queryByText("Warranty")).toBeNull();
    expect(screen.queryByTestId("delivery")).toBeNull();
  });
});

describe("How to win", () => {
  it("on the drop's own numbers: its entry and the first three different fees of its ladder", async () => {
    await open(lgTv, (mock) => {
      const tv = mock.db.drops[lgTv]!;
      tv.entryFeeSantim = 2500;
      tv.ladderSantim = [400, 400, 600, 900, 1200];
      tv.maxSpendSantim = 2500 + 3500; // the contract's entry + sum(ladder)
    });
    const how = within(screen.getByTestId("how-to-win"));
    expect(
      how.getByText("Pay ETB 25 to join, before it starts or while it's live."),
    ).toBeInTheDocument();
    expect(how.getByText(/Bids cost a little more each time: ETB 4, 6, 9…$/)).toBeInTheDocument();
    expect(how.getByRole("link", { name: /practice round/ })).toHaveAttribute("href", "/practice/");
  });
});

describe("How to win, free and About, empty", () => {
  it("a free entry: joining is free, no Pay step", async () => {
    await open(lgTv, (mock) => {
      const tv = mock.db.drops[lgTv]!;
      tv.entryFeeSantim = 0;
      tv.maxSpendSantim = tv.ladderSantim.reduce((sum, fee) => sum + fee, 0);
    });
    const how = within(screen.getByTestId("how-to-win"));
    expect(how.getByText(dropMoreCopy.en.noteFree)).toBeInTheDocument();
    expect(how.queryByText(/^Pay ETB/)).toBeNull();
  });

  it("no About heading when nothing under it shows (a kit, no description or key facts, used, no warranty, no delivery words)", async () => {
    await open(lgTv, (mock) => {
      asKit(mock);
      const product = mock.db.drops[lgTv]!.product;
      product.description = null;
      product.keyFacts = [];
      product.condition = "USED";
      delete product.warranty;
      delete product.deliveryTerms;
    });
    expect(screen.getByTestId("how-to-win")).toBeInTheDocument(); // the lower blocks are in
    expect(screen.queryByTestId("about")).toBeNull();
  });
});

describe("Coming up next (plan D7)", () => {
  it("the list's other scheduled drops, two at most, each linked by its code", async () => {
    await open(galaxy, (mock) => {
      another(mock, "b0000000-0000-4000-8000-0000000c0001", "Juice bar kit", 30);
      another(mock, "b0000000-0000-4000-8000-0000000c0002", "Cafe kit", 50);
    });
    const next = within(screen.getByTestId("next"));
    const links = next
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href") !== "/drops/");
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", `/drop/?code=${dropCode(lgTv)}`);
    expect(next.getByRole("link", { name: /See all/ })).toHaveAttribute("href", "/drops/");
  });

  it("only https photos: a drop whose small photo is http shows none", async () => {
    await open(galaxy, (mock) => {
      another(mock, "b0000000-0000-4000-8000-0000000c0001", "Juice bar kit", 30);
      mock.db.drops["b0000000-0000-4000-8000-0000000c0001"]!.product.imageSmall =
        "http://cdn.drop.test/products/juice-small.png";
    });
    const next = screen.getByTestId("next");
    expect(within(next).getByText("Juice bar kit")).toBeInTheDocument();
    expect(next.querySelectorAll("img")).toHaveLength(1); // the TV's, not the juice bar's
  });

  it("never this drop, and no block when nothing else is coming", async () => {
    await open(lgTv); // the only scheduled drop is this one
    expect(screen.queryByTestId("next")).toBeNull();
  });
});

describe("share and help", () => {
  it("the share row's Facebook link carries the drop's share page only", async () => {
    await open(lgTv);
    const row = within(screen.getByTestId("share-row"));
    const facebook = row.getByRole("link", { name: "Facebook" });
    expect(facebook).toHaveAttribute(
      "href",
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://drop.test/d/${dropCode(lgTv)}`)}`,
    );
    expect(facebook).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("the support chat's card with an https link from /config, naming the drop's code", async () => {
    await open(lgTv, (mock) => {
      mock.db.config.support = { ...mock.db.config.support, chatUrl: "https://t.me/drop_support" };
    });
    const card = screen.getByTestId("help-card");
    expect(card).toHaveAttribute("href", "https://t.me/drop_support");
    expect(card).toHaveTextContent(`Send us the code ${dropCode(lgTv)}`);
  });

  it.each([null, "http://t.me/drop_support", "javascript:alert(1)", "https://chat.drop.test/help"])(
    "today's support row when the chat link is %s",
    async (chatUrl) => {
      await open(lgTv, (mock) => {
        mock.db.config.support = { ...mock.db.config.support, chatUrl };
      });
      expect(screen.queryByTestId("help-card")).toBeNull();
      expect(screen.getByText("Problem with this drop?")).toBeInTheDocument();
    },
  );
});

describe("the name block", () => {
  it("the code chip is named by what it shows, then what it does; a tap copies the code and says so", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await open(lgTv);
    const code = dropCode(lgTv);
    const chip = screen.getByRole("button", { name: `Code ${code} Copy drop code` });
    fireEvent.click(chip);
    await run(0);
    expect(writeText).toHaveBeenCalledWith(code);
    expect(useToasts.getState().toasts.map((toast) => toast.title)).toContain("Code copied");
  });
});

describe("the bar (plan D2)", () => {
  it("the price on the button, the next fee under it, the start counting down beside it", async () => {
    await open(lgTv);
    const join = screen.getByRole("button", { name: "Join · ETB 10" });
    expect(join).toHaveTextContent("then bids from ETB 2");
    const bar = document.querySelector("[data-sticky-action-bar]")!;
    expect(within(bar as HTMLElement).getByText("Starts in")).toBeInTheDocument();
    expect(bar.querySelector("[data-left]")!.textContent).toBe("Starts in5:14:30"); // the fixture's 5:14:30, 0.6 s on, rounded up
  });

  it("the bar's seconds turn with the when card's boxes: one ticker, one clock (core-ts, the pong's offset)", async () => {
    fake = createFakeLive({ serverOffsetMs: 90_000 }); // the server is 90 s ahead of the phone
    // Half a second off a whole one: the clocks turn at …500 ms, where a 1 s ticker would still show the last second.
    const startMs = Date.now() + 2 * 3_600_000 + 5 * 60_000 + 30_500;
    await open(lgTv, (mock) => {
      mock.db.drops[lgTv]!.startAt = new Date(startMs).toISOString();
    });
    const bar = () => document.querySelector("[data-left]")!.textContent!;
    const boxes = () => screen.getByRole("timer").getAttribute("aria-label")!;
    const chip = () => screen.getByTestId("chip").textContent!;
    for (const step of [250, 250, 250, 250, 600]) {
      await run(step);
      const seconds = /:(\d\d)$/.exec(bar().replace(/^\D+/, ""))![1];
      expect(boxes()).toMatch(new RegExp(` ${Number(seconds)} sec$`));
    }
    // 2:05:30.5 on the phone's clock, less the 90 s offset, less the 2.2 s run = 2:03:58.3, rounded up: all three on
    // the server's clock (the phone's would read 2:05:29).
    expect(bar()).toBe("Starts in2:03:59");
    expect(boxes()).toBe("2 hrs 3 min 59 sec");
    expect(chip()).toBe("2h 3m");
  });

  it("Join live has no left side: the when card has the clock, the sheet the balance", async () => {
    await open(galaxy, (mock) => {
      delete mock.db.myDrops[galaxy];
    });
    expect(screen.getByRole("button", { name: "Join live · ETB 10" })).toHaveTextContent(
      "then bids from ETB 2",
    );
    expect(document.querySelector("[data-left]")).toBeNull();
  });

  it("the stage's chip counts to the start in hours and minutes", async () => {
    await open(lgTv);
    expect(screen.getByTestId("chip")).toHaveTextContent("5h 14m");
  });
});

describe("the prize content: About the prize (B36, 0.13.45)", () => {
  it("the description with its line breaks kept, as text", async () => {
    await open(lgTv, (mock) => {
      mock.db.drops[lgTv]!.product.description = "A 55 inch TV.\nSealed box, <b>new</b>.";
    });
    const description = screen.getByTestId("description");
    expect(description.textContent).toBe("A 55 inch TV.\nSealed box, <b>new</b>.");
    expect(description.querySelector("b")).toBeNull(); // text, never HTML
    expect(description).toHaveClass("whitespace-pre-line"); // the breaks show
    expect(
      within(screen.getByTestId("about")).getByRole("heading", { name: "About the prize" }),
    ).toBeInTheDocument();
  });

  it("the key facts: a tile each, the value over its label, in the server's order", async () => {
    await open(lgTv, (mock) => {
      mock.db.drops[lgTv]!.product.keyFacts.reverse();
    });
    const facts = within(screen.getByTestId("key-facts"));
    expect(screen.getByRole("heading", { name: "Key facts" })).toBeInTheDocument();
    expect(facts.getAllByRole("listitem").map((tile) => tile.textContent)).toEqual([
      "3 HDMI+ 2 USB",
      "SmartwebOS · Wi-Fi",
      "4KHDR picture",
      '55"Screen',
    ]);
  });

  it("a product's highlights: the title, then its line", async () => {
    await open(lgTv);
    const highlights = within(screen.getByTestId("highlights"));
    expect(screen.getByRole("heading", { name: "Highlights" })).toBeInTheDocument();
    const rows = highlights.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toBe(
      "4K picture — four times the detail of Full HD, with HDR for brighter colours.",
    );
  });

  it("no description, key facts or highlights: none of them, and no heading of theirs", async () => {
    await open(lgTv, (mock) => {
      const product = mock.db.drops[lgTv]!.product;
      product.description = null;
      product.keyFacts = [];
      product.highlights = [];
    });
    expect(screen.getByTestId("specs")).toBeInTheDocument(); // the lower blocks are in
    expect(screen.queryByTestId("description")).toBeNull();
    expect(screen.queryByTestId("key-facts")).toBeNull();
    expect(screen.queryByTestId("highlights")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Key facts" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Highlights" })).toBeNull();
  });

  it("About for a kit that has only its description and key facts (no specs, used, no warranty or delivery)", async () => {
    await open(lgTv, (mock) => {
      asKit(mock);
      const product = mock.db.drops[lgTv]!.product;
      product.condition = "USED";
      delete product.warranty;
      delete product.deliveryTerms;
    });
    const about = within(screen.getByTestId("about"));
    expect(about.getByRole("heading", { name: "About the prize" })).toBeInTheDocument();
    expect(about.getByTestId("description")).toHaveTextContent(/^A 55-inch 4K smart TV/);
    expect(about.getByTestId("key-facts")).toBeInTheDocument();
  });

  it("a kit never shows highlights, even if an answer brings some", async () => {
    await open(lgTv, (mock) => {
      asKit(mock);
      mock.db.drops[lgTv]!.product.highlights = [{ title: "Fast", line: "Very fast." }];
    });
    expect(screen.getByTestId("kit")).toBeInTheDocument();
    expect(screen.queryByTestId("highlights")).toBeNull();
  });

  it("the specifications in the order received (word keys, not alphabetical)", async () => {
    await open(lgTv, (mock) => {
      mock.db.drops[lgTv]!.product.specs = {
        Zoom: "4×",
        Brand: "LG",
        Model: "55UR",
        Audio: "20 W",
      };
    });
    const names = [...screen.getByTestId("specs").querySelectorAll("dt")].map(
      (dt) => dt.textContent,
    );
    expect(names).toEqual(["Zoom", "Brand", "Model", "Audio"]);
  });
});

describe("the prize content: the business kit (B36, 0.13.45)", () => {
  it("each row's note and value, the value the row's total; the rows add up to Total value", async () => {
    const { mock } = await open(lgTv, asGameZone);
    const rows = within(screen.getByTestId("kit")).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      '2 × 43" Smart TVFull HD, HDMI, wall mount includedETB 76,000',
      "2 × PlayStation 5Disc edition, 1 TBETB 136,000",
      "4 × DualSense controllerWireless, rechargeableETB 18,000",
    ]);
    expect(screen.queryByText("ETB 272,000")).toBeNull(); // never value × qty
    // The fixture keeps the contract's rule (the rows add up to the worth; the server enforces it), so the server's
    // Total value below is the rows' sum without the page adding anything.
    const product = mock.db.drops[lgTv]!.product;
    const sum = product.items.reduce((total, item) => total + (item.valueSantim ?? 0), 0);
    expect(sum).toBe(product.referencePriceSantim);
    expect(within(screen.getByTestId("kit-total")).getByText("ETB 230,000")).toBeInTheDocument();
  });

  it("a row's own https picture, else the kit's category picture", async () => {
    await open(lgTv, asGameZone);
    const rows = within(screen.getByTestId("kit")).getAllByRole("listitem");
    expect(rows[0]!.querySelector("img")).toHaveAttribute("src", SMALL_TV);
    expect(rows[1]!.querySelector("img")).toBeNull(); // http: the category picture
    expect(rows[1]!.querySelector("svg")).not.toBeNull();
    expect(rows[2]!.querySelector("img")).toBeNull(); // none: the category picture
    expect(rows[2]!.querySelector("svg")).not.toBeNull();
  });

  it("Start your business: the kit's ideas", async () => {
    await open(lgTv, asGameZone);
    const business = within(screen.getByTestId("business"));
    expect(business.getByText("Start your business")).toBeInTheDocument();
    expect(business.getAllByRole("listitem").map((idea) => idea.textContent)).toEqual([
      "Open a game zone with 2 playing stations.",
      "Charge per hour or per match.",
      "Everything arrives together, in one delivery.",
    ]);
  });

  it("in Amharic: the board's title, a row's value written as in English", async () => {
    await open(lgTv, asGameZone, { locale: "am" });
    expect(within(screen.getByTestId("business")).getByText("ሥራዎን ይጀምሩ")).toBeInTheDocument();
    const rows = within(screen.getByTestId("kit")).getAllByRole("listitem");
    expect(rows[1]).toHaveTextContent(/ETB 136,000$/); // the row total, as in English
  });

  it("no ideas, no card; a product never shows one", async () => {
    const kit = await open(lgTv, asKit);
    expect(screen.getByTestId("kit")).toBeInTheDocument();
    expect(screen.queryByTestId("business")).toBeNull();
    kit.view.unmount();
    await open(lgTv, (mock) => {
      mock.db.drops[lgTv]!.product.businessIdeas = ["Rent it out."];
    });
    expect(screen.getByTestId("about")).toBeInTheDocument();
    expect(screen.queryByTestId("business")).toBeNull();
  });
});

describe("the prize content: the when card and the photos (B36, 0.13.45)", () => {
  const joinedText = /joined in the last hour/;

  it("N joined in the last hour: the count only, no avatars", async () => {
    await open(lgTv);
    const line = within(screen.getByTestId("when")).getByTestId("joined");
    expect(line).toHaveTextContent(/^318 joined in the last hour$/);
    expect(line.querySelectorAll("span[aria-hidden]")).toHaveLength(0);
  });

  it("in Amharic, the board's line with the server's count", async () => {
    await open(lgTv, () => {}, { locale: "am" });
    expect(screen.getByTestId("joined")).toHaveTextContent("ባለፈው ሰዓት 318 ተቀላቀሉ");
  });

  it("none at 0", async () => {
    await open(lgTv, (mock) => {
      mock.db.drops[lgTv]!.joinedLastHour = 0;
    });
    expect(screen.getByTestId("when")).toBeInTheDocument();
    expect(screen.queryByText(joinedText)).toBeNull();
  });

  it("launch mode: hidden while the drop has fewer players than the threshold, shown at it", async () => {
    const under = await open(lgTv, (mock) => {
      mock.db.config.display = { launchMode: true, minPlayersToShow: 2141 }; // 2,140 players
    });
    expect(screen.getByTestId("when")).toBeInTheDocument();
    expect(screen.queryByText(joinedText)).toBeNull();
    under.view.unmount();
    await open(lgTv, (mock) => {
      mock.db.config.display = { launchMode: true, minPlayersToShow: 2140 };
    });
    expect(screen.getByTestId("joined")).toHaveTextContent("318 joined in the last hour");
  });

  // Review Q1: the page's wiring is the guard: a /config that fails, or an older server's answer without `display`, is
  // launch mode on with 50 (the contract's rule), never the fallback's launch mode off.
  const small = (mock: Mock) => {
    mock.db.drops[lgTv]!.registeredCount = 3;
  };

  it("a small drop while /config fails: launch mode on with 50, no line", async () => {
    await open(lgTv, (mock) => {
      small(mock);
      Object.defineProperty(mock.db, "config", {
        get: () => {
          throw new Error("config down");
        },
      });
    });
    expect(screen.getByTestId("when")).toHaveTextContent("3");
    expect(screen.queryByText(joinedText)).toBeNull();
  });

  it("a small drop on a server whose /config has no display yet: no line", async () => {
    await open(lgTv, (mock) => {
      small(mock);
      delete (mock.db.config as Partial<typeof mock.db.config>).display;
    });
    expect(screen.getByTestId("when")).toHaveTextContent("3");
    expect(screen.queryByText(joinedText)).toBeNull();
  });

  it("never on a live drop (its card has the lobby's clock)", async () => {
    await open(galaxy, (mock) => {
      mock.db.drops[galaxy]!.joinedLastHour = 57;
    });
    expect(screen.getByTestId("when")).toBeInTheDocument();
    expect(screen.queryByText(joinedText)).toBeNull();
  });

  it("thumbnails from imagesSmall when it lists every photo; else the big photos", async () => {
    const thumbs = () =>
      within(screen.getByRole("group", { name: "Photos" }))
        .getAllByRole("button")
        .map((button) => button.querySelector("img")!.getAttribute("src"));
    const small = await open(lgTv);
    const product = small.mock.db.drops[lgTv]!.product;
    expect(product.imagesSmall).toHaveLength(2);
    expect(thumbs()).toEqual(product.imagesSmall);
    small.view.unmount();
    const short = await open(lgTv, (mock) => {
      const tv = mock.db.drops[lgTv]!.product;
      // Not one per photo (three for two): today's rule, the first from imageSmall, the rest the photos.
      tv.imagesSmall = [...tv.imagesSmall, "https://cdn.drop.test/products/extra-160.webp"];
    });
    const tv = short.mock.db.drops[lgTv]!.product;
    expect(thumbs()).toEqual([tv.imageSmall, tv.images[1]]);
    short.view.unmount();
    const plain = await open(lgTv, (mock) => {
      const tv = mock.db.drops[lgTv]!.product;
      tv.imagesSmall = [tv.imagesSmall[0]!, "http://cdn.drop.test/products/tv-2-160.webp"];
    });
    const again = plain.mock.db.drops[lgTv]!.product;
    expect(thumbs()).toEqual([again.imagesSmall[0], again.images[1]]); // an http one: its big photo
  });

  it("a 0.13.44 answer (none of B36's members) draws the page as F90 did", async () => {
    await open(lgTv, (mock) => {
      const tv = mock.db.drops[lgTv]! as Partial<Schemas["DropDetail"]>;
      delete tv.joinedLastHour;
      const product = tv.product! as Partial<Schemas["Product"]>;
      delete product.description;
      delete product.keyFacts;
      delete product.highlights;
      delete product.businessIdeas;
      delete product.imagesSmall;
    });
    expect(screen.getByTestId("specs")).toBeInTheDocument();
    expect(screen.queryByTestId("description")).toBeNull();
    expect(screen.queryByTestId("key-facts")).toBeNull();
    expect(screen.queryByTestId("highlights")).toBeNull();
    expect(screen.queryByText(joinedText)).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Photo \d$/ })).toHaveLength(2);
  });
});
