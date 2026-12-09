// I1 How it works, the new mix (F101 AC2): every number is `/config`'s `defaultDrop`: the entry in step 1, the ladder
// as chips, the phases' resets as the clock bar (coloured by kind), the cost card's line, its 11 bars and its numbers
// box. Another config gives other numbers; no answer gives none. The phone page: paper, back + title, "Fairness ›".
import { setupMockServer } from "@drop/api/mocks/node";
import type { Locale } from "@drop/i18n";
import { fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { HowScreen } from "./how-screen";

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

async function open(locale: Locale = "en", practiceReady?: boolean) {
  const app = await openScreen(
    (deps) => (
      <HowScreen api={deps.api} {...(practiceReady === undefined ? {} : { practiceReady })} />
    ),
    { mocked: true, locale, copy: PAGE_MESSAGES.howItWorks },
  );
  // The terms are in: the cost card is drawn.
  await screen.findByRole("heading", { level: 2 });
  return app;
}

const step = (n: number) => document.querySelector<HTMLElement>(`[data-step="${n}"]`)!;
const chips = () => [...step(2).querySelectorAll("[data-chips] li")].map((li) => li.textContent);
const phases = () =>
  [...step(3).querySelectorAll<HTMLElement>("[data-phases] li")].map((li) => [
    li.textContent,
    li.dataset.kind,
    li.querySelector<HTMLElement>("span")!.dataset.tone,
  ]);
const bars = () => [...document.querySelectorAll<HTMLElement>("[data-chart] [data-bar]")];
const values = () => bars().map((bar) => bar.querySelector("b")!.textContent);
const labels = () => bars().map((bar) => bar.querySelector("span")!.textContent);
const heights = () => bars().map((bar) => Number(bar.querySelector("svg")!.dataset.height));
const numbers = () =>
  [...document.querySelectorAll("[data-numbers] > div")].map((row) => [
    row.querySelector("dt")!.textContent,
    row.querySelector("dd")!.textContent,
  ]);
const costLine = () => document.querySelector("[data-cost] p")!.textContent;

describe("I1 How it works, the new mix (F101)", () => {
  it("the default drop's numbers: step 1's entry, the chips, the 5-step clock, the chart and the numbers box", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "How it works" })).toBeInTheDocument();
    // The board's paper page; hidden from 1024 px (CSS, before the width is known): two classes (F99 S1).
    expect(screen.getByRole("heading", { level: 1 }).closest(".min-h-dvh")).toHaveClass(
      "bg-paper",
      "lg:hidden",
    );
    expect(step(1)).toHaveTextContent("Pay the entry fee to join");
    expect(step(1)).toHaveTextContent("(for example ETB 10 for a phone)");
    expect(step(2)).toHaveTextContent(
      "Each bid costs a little more than your last, up to 10 bids.",
    );
    expect(chips()).toEqual(["2", "3", "5", "8", "10", "15", "20", "25", "30", "40"]);
    // Today's five phases (the board's 1:00 … 0:10 are a sample, plan D3), coloured by kind (D4).
    expect(step(3)).toHaveTextContent("It starts at 5 minutes, and as the drop goes on");
    expect(phases()).toEqual([
      ["5:00", "WARMUP", undefined],
      ["3:00", "HEATING", undefined],
      ["1:00", "HOT", "amber"],
      ["0:30", "FINAL", "orange"],
      ["0:10", "LAST", "red"],
    ]);
    expect(screen.getByText("Example: a phone drop")).toBeInTheDocument();
    expect(costLine()).toContain(
      "In this phone drop: entry ETB 10, then each bid adds a little. Even after all 10 bids you stop at ETB 168.",
    );
    expect(values()).toEqual(["10", "12", "15", "20", "28", "38", "53", "73", "98", "128", "168"]);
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
    // In proportion to the most (80 px on the phone), the entry's at least 6 px.
    expect(heights()).toEqual([6, 6, 7, 10, 13, 18, 25, 35, 47, 61, 80]);
    expect(numbers()).toEqual([
      ["Entry fee", "ETB 10"],
      ["All 10 bids", "ETB 158"],
      ["Most this drop can cost you", "ETB 168"],
    ]);
    expect(
      screen.getByText("Fees aren't refunded, but if a drop is cancelled you get every birr back."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Fairness" })).toHaveAttribute("href", "/fairness/");
  });

  it("another default drop, other numbers everywhere: nothing on the page is a literal (AC2)", async () => {
    mock.db.config.defaultDrop = {
      entryFeeSantim: 2_000,
      ladderSantim: [100, 250, 400],
      phases: [
        { fromS: 0, resetS: 120, kind: "WARMUP" },
        { fromS: 600, resetS: 45, kind: "HOT" },
        { fromS: 900, resetS: 10, kind: "LAST" },
      ],
      maxSpendSantim: 2_750,
    };
    await open();
    expect(step(1)).toHaveTextContent("(for example ETB 20 for a phone)");
    expect(step(2)).toHaveTextContent("up to 3 bids.");
    expect(chips()).toEqual(["1", "2.50", "4"]);
    expect(step(3)).toHaveTextContent("It starts at 2 minutes");
    expect(phases()).toEqual([
      ["2:00", "WARMUP", undefined],
      ["0:45", "HOT", "amber"],
      ["0:10", "LAST", "red"],
    ]);
    expect(costLine()).toContain("entry ETB 20,");
    expect(costLine()).toContain("Even after all 3 bids you stop at ETB 27.50.");
    expect(values()).toEqual(["20", "21", "23.50", "27.50"]);
    expect(labels()).toEqual(["Entry", "+1", "+2.50", "+4"]);
    expect(heights()).toEqual([58, 61, 68, 80]);
    expect(numbers()).toEqual([
      ["Entry fee", "ETB 20"],
      ["All 3 bids", "ETB 7.50"],
      ["Most this drop can cost you", "ETB 27.50"],
    ]);
  });

  it("the most a drop can cost is the server's figure: the line, the last bar and the box's last row (plan D10)", async () => {
    mock.db.config.defaultDrop = {
      ...mock.db.config.defaultDrop,
      entryFeeSantim: 2_000,
      ladderSantim: [100, 250, 400],
      // Not the entry plus the ladder (ETB 27.50): /config's figure wins where the most is shown.
      maxSpendSantim: 2_800,
    };
    await open();
    expect(costLine()).toContain("Even after all 3 bids you stop at ETB 28.");
    expect(values().at(-1)).toBe("28");
    expect(numbers().at(-1)).toEqual(["Most this drop can cost you", "ETB 28"]);
  });

  it("a first reset that isn't whole minutes: the approved line without a number (plan D3); WARMUP is grey", async () => {
    mock.db.config.defaultDrop = {
      ...mock.db.config.defaultDrop,
      phases: [
        { fromS: 0, resetS: 90, kind: "WARMUP" },
        { fromS: 600, resetS: 10, kind: "LAST" },
      ],
    };
    await open();
    expect(step(3)).toHaveTextContent(
      "Each bid resets the clock. As the drop goes on, it resets to less time:",
    );
    expect(step(3)).not.toHaveTextContent("It starts at");
    expect(phases()).toEqual([
      ["1:30", "WARMUP", undefined],
      ["0:10", "LAST", "red"],
    ]);
  });

  it("no /config answer: no numbers, the offline state; Try again brings them", async () => {
    mock.use("config:NETWORK", { once: true });
    await openScreen((deps) => <HowScreen api={deps.api} />, {
      mocked: true,
      copy: PAGE_MESSAGES.howItWorks,
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
    expect(screen.queryByText(/ETB/)).toBeNull();
    expect(document.querySelector("[data-chart]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { level: 2 });
    expect(numbers().at(-1)).toEqual(["Most this drop can cost you", "ETB 168"]);
  });

  it("in am: the board's words with the same amounts and counts", async () => {
    await open("am");
    expect(step(1)).toHaveTextContent("(ለምሳሌ ለስልክ ETB 10)");
    expect(step(2)).toHaveTextContent("እስከ 10 ቢድ።");
    expect(step(3)).toHaveTextContent("በ5 ደቂቃ ይጀምራል");
    expect(chips()).toEqual(["2", "3", "5", "8", "10", "15", "20", "25", "30", "40"]);
    expect(labels()[0]).toBe("መግቢያ");
    expect(costLine()).toContain("መግቢያ ETB 10፣");
    expect(costLine()).toContain("10ሩንም ቢዶች ቢጠቀሙ እንኳ ETB 168 ላይ ይቆማሉ።");
    expect(numbers()).toEqual([
      ["የመግቢያ ክፍያ", "ETB 10"],
      ["10ሩም ቢዶች", "ETB 158"],
      ["ይህ ጨረታ ቢበዛ የሚያስወጣዎት", "ETB 168"],
    ]);
  });

  it("Try a practice drop links to /practice now that it is built (F35 AC 6); hidden without it", async () => {
    const hidden = await open("en", false);
    expect(screen.queryByRole("link", { name: "Try a practice drop" })).toBeNull();
    hidden.view.unmount();
    await open(); // the default: `/practice`'s route row has its heading (F35)
    expect(screen.getByText("Try it free first")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try a practice drop" })).toHaveAttribute(
      "href",
      "/practice/",
    );
  });
});
