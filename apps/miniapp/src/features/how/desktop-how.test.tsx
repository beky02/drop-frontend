// How it works on desktop (F99's layout, F101's new mix; AC2 on desktop): the side menu and the article's title over the
// phone's content in the desktop sizes. Every number is `/config` `defaultDrop`'s: another ladder gives another chart,
// another box and another text version; no answer, no numbers.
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

async function open(locale: Locale = "en", practiceReady = true) {
  const app = await openScreen(
    (deps) => <DesktopHow api={deps.api} practiceReady={practiceReady} />,
    { mocked: true, locale, copy: PAGE_MESSAGES.howItWorks },
  );
  // The terms are in: the cost panel is drawn.
  await screen.findByRole("heading", { level: 2 });
  return app;
}

const step = (n: number) => document.querySelector<HTMLElement>(`[data-step="${n}"]`)!;
const bars = () => [...document.querySelectorAll<HTMLElement>("[data-chart] [data-bar]")];
const values = () => bars().map((bar) => bar.querySelector("b")!.textContent);
const heights = () => bars().map((bar) => Number(bar.querySelector("svg")!.dataset.height));
const numbers = () =>
  [...document.querySelectorAll("[data-numbers] dd")].map((amount) => amount.textContent);
const textVersion = () =>
  [...document.querySelectorAll("[data-chart-text] li")].map((li) => li.textContent);

describe("How it works on desktop, the new mix (F101)", () => {
  it("the board's article: the title and intro, the 4 steps, the cost panel in the desktop sizes", async () => {
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "How it works" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "A drop is a live countdown for a real prize. Every bid puts the clock back. When it reaches zero, the last person who bid wins.",
      ),
    ).toBeInTheDocument();
    expect(document.querySelector("[data-how]")).toHaveAttribute("data-how", "desk");
    expect(step(1)).toHaveTextContent("(for example ETB 10 for a phone)");
    expect(step(2).querySelectorAll("[data-chips] li")).toHaveLength(10);
    expect(step(3).querySelectorAll("[data-phases] li")).toHaveLength(5);
    expect(step(4)).toHaveTextContent("Last bid takes it home");
    expect(
      screen.getByRole("heading", { level: 2, name: "What a drop can cost you" }),
    ).toBeVisible();
    expect(values()).toEqual(["10", "12", "15", "20", "28", "38", "53", "73", "98", "128", "168"]);
    // In proportion to the most, 120 px on desktop; the entry at least 7 px.
    expect(heights()).toEqual([7, 9, 11, 14, 20, 27, 38, 52, 70, 91, 120]);
    expect(numbers()).toEqual(["ETB 10", "ETB 158", "ETB 168"]);
    // The chart is drawn, not read: its text version says each bar.
    expect(textVersion()[0]).toBe("Entry: ETB 10");
    expect(textVersion().at(-1)).toBe("Bid 10: ETB 40. Spent so far: ETB 168.");
    expect(screen.getByText("Try it free first")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try a practice drop" })).toHaveAttribute(
      "href",
      "/practice/",
    );
    // Phone only: the next page's link (the side menu does that here).
    const article = document.querySelector("article")!;
    expect(
      within(article)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Try a practice drop"]);
  });

  it("another ladder: the chart, the box and the text version follow (AC2)", async () => {
    mock.db.config.defaultDrop = {
      ...mock.db.config.defaultDrop,
      entryFeeSantim: 500,
      ladderSantim: [500, 1_000],
      maxSpendSantim: 2_000,
    };
    await open();
    expect(values()).toEqual(["5", "10", "20"]);
    expect(heights()).toEqual([30, 60, 120]);
    expect(numbers()).toEqual(["ETB 5", "ETB 15", "ETB 20"]);
    expect(textVersion()).toEqual([
      "Entry: ETB 5",
      "Bid 1: ETB 5. Spent so far: ETB 10.",
      "Bid 2: ETB 10. Spent so far: ETB 20.",
    ]);
    expect(step(2)).toHaveTextContent("up to 2 bids.");
  });

  it("in Amharic: the board's words", async () => {
    await open("am");
    expect(screen.getByRole("heading", { level: 1, name: "እንዴት ይሰራል" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "አንድ ጨረታ የሚያስወጣዎት" })).toBeVisible();
    expect(screen.getByText("ምሳሌ፦ የስልክ ጨረታ")).toBeInTheDocument();
  });

  it("the side menu: this page current, the three pages linked", async () => {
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
  });

  it("without `/practice` built, no practice card", async () => {
    await open("en", false);
    expect(screen.queryByText("Try it free first")).toBeNull();
  });

  describe("no terms", () => {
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
      await screen.findByRole("heading", { level: 2 });
      expect(bars()).toHaveLength(11);
    });

    it("another failure: the generic error, still no numbers", async () => {
      await openFailing({
        answer: (path) => (path === "/config" ? new Response(null, { status: 500 }) : undefined),
      });
      expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "You're offline" })).toBeNull();
      expect(document.querySelector("[data-chart]")).toBeNull();
      expect(document.body).not.toHaveTextContent(/ETB/);
    });
  });
});
