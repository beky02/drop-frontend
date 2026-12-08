// F99: How it works on desktop (AC2, AC3, AC4). Every number is `/config` `defaultDrop`'s: another ladder gives another
// chart and another text version; the telebirr line follows `flags.topup`; the board's lines give way to the phone's
// approved ones when the terms can't say them (plan D4); the side menu marks this page and links the other two.
import { setupMockServer } from "@drop/api/mocks/node";
import type { Locale } from "@drop/i18n";
import { fireEvent, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { DesktopHow } from "./desktop-how";

vi.mock("next/navigation", () => ({
  usePathname: () => "/how-it-works/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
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

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const ETB = (birr: number) => birr * 100;

async function open(locale: Locale = "en", practiceReady = true) {
  const app = await openScreen(
    (deps) => <DesktopHow api={deps.api} practiceReady={practiceReady} />,
    { mocked: true, locale, copy: PAGE_MESSAGES.howItWorks },
  );
  // The terms are in: the chart is drawn.
  await screen.findByRole("heading", { level: 2, name: /cost you|ሊያስወጣዎት/ });
  return app;
}

const step = (n: number) => document.querySelector<HTMLElement>(`[data-step="${n}"]`)!;
const bars = () => [...document.querySelectorAll<HTMLElement>("[data-chart] [data-bar]")];
const values = () => bars().map((bar) => bar.querySelector("b")!.textContent);
const labels = () => bars().map((bar) => bar.querySelector("span")!.textContent);
const heights = () => bars().map((bar) => Number(bar.querySelector("svg")!.dataset.height));
const textVersion = () =>
  [...document.querySelectorAll("[data-chart-text] li")].map((li) => li.textContent);

describe("How it works on desktop (F99)", () => {
  it("the default drop's numbers: the steps, 11 bars with the running totals, the last one the most a drop costs", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "How DROP works" })).toBeInTheDocument();
    expect(step(1)).toHaveTextContent("Join for ETB 10");
    expect(step(2)).toHaveTextContent(
      "Each bid costs a little more than the last: ETB 2, then 3, 5, 8… Up to 10 bids per drop.",
    );
    // The HOT phase's reset and the last phase's (Last call, 0:10 on today's five), by kind.
    expect(step(3)).toHaveTextContent(
      "The clock goes back to 1:00 when it's hot, and to 0:10 in the final phase.",
    );
    // The phone's approved line, not the board's free delivery (plan D4).
    expect(step(4)).toHaveTextContent("Last bid wins");
    expect(step(4)).toHaveTextContent("Our team calls you to deliver it.");
    expect(values()).toEqual([
      "ETB 10",
      "12",
      "15",
      "20",
      "28",
      "38",
      "53",
      "73",
      "98",
      "128",
      "168",
    ]);
    expect(labels()).toEqual([
      "Entry",
      "+2",
      "+3",
      "+5",
      "+8",
      "+10",
      "+15",
      "+20",
      "+25",
      "+30",
      "+40",
    ]);
    // In proportion to the last total (168 = 150 px), the shortest still drawn.
    expect(heights()).toEqual([9, 11, 13, 18, 25, 34, 47, 65, 88, 114, 150]);
    expect(bars().at(-1)!.querySelector("rect")).toHaveAttribute("data-last", "true");
    // The last bar is every bid together, the same as the server's most a drop can cost.
    const { entryFeeSantim, ladderSantim, maxSpendSantim } = mock.db.config.defaultDrop;
    expect(entryFeeSantim + ladderSantim.reduce((a, b) => a + b, 0)).toBe(maxSpendSantim);
    expect(screen.getByText(/Entry ETB 10, then each bid adds a little/)).toHaveTextContent(
      "Entry ETB 10, then each bid adds a little. Even after all 10 bids you stop at ETB 168.",
    );
    expect(textVersion()[0]).toBe("Entry: ETB 10");
    expect(textVersion()[1]).toBe("Bid 1: ETB 2. Spent so far: ETB 12.");
    expect(textVersion().at(-1)).toBe("Bid 10: ETB 40. Spent so far: ETB 168.");
    expect(document.querySelector("[data-chart]")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { name: "Start a free practice" })).toHaveAttribute(
      "href",
      "/practice/",
    );
  });

  it("another ladder: the chart, its line and its text version follow (AC2)", async () => {
    mock.db.config.defaultDrop = {
      ...mock.db.config.defaultDrop,
      entryFeeSantim: ETB(5),
      ladderSantim: [ETB(1), ETB(2), ETB(4)],
      maxSpendSantim: ETB(12),
    };
    await open();
    expect(step(1)).toHaveTextContent("Join for ETB 5");
    expect(step(2)).toHaveTextContent("ETB 1, then 2, 4… Up to 3 bids per drop.");
    expect(values()).toEqual(["ETB 5", "6", "8", "12"]);
    expect(labels()).toEqual(["Entry", "+1", "+2", "+4"]);
    expect(heights()).toEqual([63, 75, 100, 150]);
    expect(screen.getByText(/Even after all/)).toHaveTextContent(
      "Entry ETB 5, then each bid adds a little. Even after all 3 bids you stop at ETB 12.",
    );
    expect(textVersion()).toEqual([
      "Entry: ETB 5",
      "Bid 1: ETB 1. Spent so far: ETB 6.",
      "Bid 2: ETB 2. Spent so far: ETB 8.",
      "Bid 3: ETB 4. Spent so far: ETB 12.",
    ]);
  });

  it("phase 1: no telebirr top-up in step 1 while `flags.topup` is off; the board's line once it's on (AC3)", async () => {
    mock.db.config.flags = { ...mock.db.config.flags, topup: false };
    const off = await open();
    expect(step(1)).toHaveTextContent(
      "Join before a drop starts or while it is live. Watching needs a paid entry too, and the fee is non-refundable.",
    );
    expect(document.body).not.toHaveTextContent(/telebirr/i);
    off.view.unmount();

    mock.db.config.flags = { ...mock.db.config.flags, topup: true };
    await open();
    expect(step(1)).toHaveTextContent(
      "Pay the entry before it starts or while it's live. Paid from your DROP wallet; you top up with telebirr.",
    );
  });

  it("terms the board's lines can't say: the phone's approved lines with the chips and the phase row", async () => {
    mock.db.config.defaultDrop = {
      ...mock.db.config.defaultDrop,
      ladderSantim: [ETB(3)],
      maxSpendSantim: ETB(13),
      phases: [
        { fromS: 0, resetS: 300, kind: "WARMUP" },
        { fromS: 2700, resetS: 30, kind: "FINAL" },
      ],
    };
    await open();
    expect(step(2)).toHaveTextContent(
      "Each bid costs a little more than your last. Max 1 bids (ETB):",
    );
    expect(
      within(step(2))
        .getAllByRole("listitem")
        .map((chip) => chip.textContent),
    ).toEqual(["3"]);
    expect(step(3)).toHaveTextContent(
      "Each bid resets the clock. As the drop goes on, it resets to less time:",
    );
    const phases = step(3).querySelectorAll("[data-kind]");
    expect([...phases].map((phase) => phase.textContent)).toEqual(["5:00", "0:30"]);
    expect(phases[1]!.querySelector("[data-red]")).not.toBeNull();
    expect(phases[0]!.querySelector("[data-red]")).toBeNull();
  });

  it("in Amharic: the board's words, the list with the Ethiopic comma", async () => {
    await open("am");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("DROP እንዴት ይሰራል");
    expect(step(2)).toHaveTextContent("ETB 2፣ ከዚያ 3፣ 5፣ 8… በአንድ ጨረታ እስከ 10 ቢዶች።");
    expect(textVersion().at(-1)).toBe("ቢድ 10፦ ETB 40። እስካሁን ያወጡት፦ ETB 168።");
  });

  it("the side menu: this page current, the three pages linked (AC4)", async () => {
    await open();
    const menu = screen.getByRole("navigation", { name: "Help pages" });
    const links = within(menu).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["How it works", "/how-it-works/"],
      ["Fairness", "/fairness/"],
      ["Help & support", "/help/"],
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(links[1]).not.toHaveAttribute("aria-current");
    expect(links[2]).not.toHaveAttribute("aria-current");
  });

  it("without `/practice` built, no practice card", async () => {
    await open("en", false);
    expect(screen.queryByRole("link", { name: "Start a free practice" })).toBeNull();
  });
  describe("no terms (review Q3)", () => {
    const openFailing = (options: Parameters<typeof openScreen>[1] = {}) =>
      openScreen((deps) => <DesktopHow api={deps.api} practiceReady />, {
        mocked: true,
        copy: PAGE_MESSAGES.howItWorks,
        prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
        ...options,
      });

    it("no /config answer: the offline state and no numbers; Try again draws the chart", async () => {
      mock.use("config:NETWORK", { once: true });
      await openFailing();
      expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
      expect(document.querySelector("[data-chart]")).toBeNull();
      expect(document.body).not.toHaveTextContent(/ETB/);
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      await screen.findByRole("heading", { level: 2, name: /cost you/ });
      expect(bars()).toHaveLength(11);
    });

    it("another failure: the generic error, still no numbers", async () => {
      await openFailing({
        answer: (path) => (path === "/config" ? new Response(null, { status: 500 }) : undefined),
      });
      expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "You're offline" })).toBeNull();
      expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
      expect(document.querySelector("[data-chart]")).toBeNull();
      expect(document.body).not.toHaveTextContent(/ETB/);
    });
  });
});
