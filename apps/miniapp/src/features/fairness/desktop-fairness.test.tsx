// Fairness on desktop (F99's layout, F101's new mix): the side menu and the article's title over the phone's content in
// the desktop sizes: the pledge, how the winner is decided beside every bid on record (the 3 latest finished drops with
// their bid logs, then the daily code, now on desktop too), and the rules in a row: the cap from `/config`
// `defaultDrop`, Limits only with `flags.saferPlay` (AC3).
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { DesktopFairness } from "./desktop-fairness";

vi.mock("next/navigation", () => ({
  usePathname: () => "/fairness/",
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

async function open() {
  const app = await openScreen((deps) => <DesktopFairness api={deps.api} />, {
    mocked: true,
    copy: PAGE_MESSAGES.fairness,
  });
  // The terms and the list are in: the rules and the rows are drawn.
  await screen.findByText(/for example ETB/);
  await screen.findAllByRole("link", { name: "Bid log" });
  return app;
}

const rules = () =>
  [...document.querySelectorAll<HTMLElement>("[data-rule]")].map((rule) => rule.dataset.rule);

describe("Fairness on desktop, the new mix (F101)", () => {
  it("the board's article: title and intro, the pledge, the two columns, the rules (phase 1: no Limits, AC3)", async () => {
    mock.db.config.flags = { ...mock.db.config.flags, saferPlay: false };
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Fairness" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "DROP only works if you can trust it. These are the rules we hold ourselves to.",
      ),
    ).toBeInTheDocument();
    expect(document.querySelector("[data-fair]")).toHaveAttribute("data-fair", "desk");
    expect(screen.getByRole("region", { name: "No house bidding" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "How the winner is decided" })).toBeInTheDocument();
    const record = screen.getByRole("region", { name: "Every bid is on record" });
    expect(within(record).getAllByRole("link", { name: "Bid log" })).toHaveLength(3);
    // The daily code row, on desktop too (F99's follow-up).
    expect(
      within(record).getByRole("button", { name: "For experts: the daily verification code" }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(rules()).toEqual(["cap", "cancelled"]);
    expect(document.querySelector('[data-rule="cap"]')).toHaveTextContent(
      "(for example ETB 168 for a phone)",
    );
    // Phone only: the next page's link (the side menu does that here).
    const article = document.querySelector("article")!;
    expect(within(article).queryByRole("link", { name: "How it works" })).toBeNull();
    expect(
      within(article)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Bid log", "Bid log", "Bid log"]);
  });

  it("with safer play on: Limits you control between the cap and the cancelled drop (AC3)", async () => {
    mock.db.config.flags = { ...mock.db.config.flags, saferPlay: true };
    await open();
    expect(rules()).toEqual(["cap", "limits", "cancelled"]);
  });

  it("each bid log link opens its drop's log by code, the cancelled one included (AC4)", async () => {
    await open();
    const links = screen.getAllByRole("link", { name: "Bid log" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      [FIXTURE_IDS.cancelled, FIXTURE_IDS.lost, FIXTURE_IDS.won].map(
        (id) => `/drop/bids/?code=${mock.db.drops[id]!.code}`,
      ),
    );
    expect(document.querySelector('[data-recent-row="cancelled"]')).toHaveTextContent(
      "cancelled · all refunded",
    );
  });

  it("the side menu marks Fairness", async () => {
    await open();
    const menu = screen.getByRole("navigation", { name: "Help pages" });
    expect(within(menu).getByRole("link", { name: "Fairness" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
