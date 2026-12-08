// F99: Fairness on desktop (AC3, AC4, AC5). The six rules, the cap's numbers from `/config` `defaultDrop`, "Limits you
// control" only with `flags.saferPlay`, and "See a real bid log ›" to the latest winner's public result, hidden with
// none (or when `/winners` can't be read).
import { winnersQuery } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, waitFor, within } from "@testing-library/react";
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

const ETB = (birr: number) => birr * 100;

async function open(options: Parameters<typeof openScreen>[1] = {}) {
  const app = await openScreen((deps) => <DesktopFairness api={deps.api} />, {
    mocked: true,
    copy: PAGE_MESSAGES.fairness,
    ...options,
  });
  // The cap's numbers are in (the terms answered).
  await screen.findByText(/is the most a drop can cost you/);
  return app;
}

const titles = () =>
  [...document.querySelectorAll("[data-rule] b")].map((title) => title.textContent);

describe("Fairness on desktop (F99)", () => {
  it("phase 1: five rules, the cap from the default drop, no Limits card while safer play is off (AC3)", async () => {
    mock.db.config.flags = { ...mock.db.config.flags, saferPlay: false };
    await open();
    expect(screen.getByRole("heading", { level: 1, name: "Fairness" })).toBeInTheDocument();
    expect(titles()).toEqual([
      "Every bid is public",
      "DROP never bids",
      "One clock, on our server",
      "A cap on what you spend",
      "Cancelled drop?",
    ]);
    // The phone's approved pledge, not the board's "No staff, no bots, no fake players": no staff blocklist is enforced
    // at join (drop-backend's PM, 8 Dec), so the page claims nothing the server doesn't do.
    expect(document.querySelector('[data-rule="1"]')).toHaveTextContent(
      "DROP and its staff never bid in our own drops. No bots in real drops.",
    );
    expect(document.body).not.toHaveTextContent(/fake players/);
    expect(document.querySelector('[data-rule="3"]')).toHaveTextContent(
      "10 bids at most per drop, so ETB 168 is the most a drop can cost you.",
    );
    expect(document.body).not.toHaveTextContent(/daily spend limit/);
  });

  it("with safer play on: the board's six, Limits you control fifth (AC3)", async () => {
    mock.db.config.flags = { ...mock.db.config.flags, saferPlay: true };
    await open();
    await waitFor(() => expect(titles()).toHaveLength(6));
    expect(titles()[4]).toBe("Limits you control");
    expect(document.querySelector('[data-rule="4"]')).toHaveTextContent(
      "Set a daily spend limit or take a break from your account.",
    );
  });

  it("another default drop: the cap follows it", async () => {
    mock.db.config.defaultDrop = {
      ...mock.db.config.defaultDrop,
      ladderSantim: [ETB(1), ETB(2), ETB(4)],
      maxSpendSantim: ETB(12),
    };
    await open();
    expect(document.querySelector('[data-rule="3"]')).toHaveTextContent(
      "3 bids at most per drop, so ETB 12 is the most a drop can cost you.",
    );
  });

  it("See a real bid log opens the latest winner's public result (AC5)", async () => {
    const app = await open();
    const link = await screen.findByRole("link", { name: "See a real bid log" });
    // The first row of the list the app read (newest first), whichever drop the mock's sample makes it.
    const latest = app.client.getQueryData(winnersQuery(app.api).queryKey)!.items[0]!;
    expect(latest.code).toMatch(/^DR-/);
    expect(link).toHaveAttribute("href", `/drop/result/?code=${latest.code}`);
  });

  it("no winner yet: no bid log link (AC5)", async () => {
    const app = await open({
      answer: (path) =>
        path === "/winners" ? Response.json({ items: [], nextCursor: null }) : undefined,
    });
    // The list answered, empty: the rules are there, the link isn't.
    await waitFor(() =>
      expect(app.client.getQueryData(winnersQuery(app.api).queryKey)?.items).toEqual([]),
    );
    expect(screen.queryByRole("link", { name: /See a real bid log/ })).toBeNull();
  });

  it("`/winners` can't be read: no link either", async () => {
    mock.use("winners:NETWORK");
    const app = await open({
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    await waitFor(() =>
      expect(app.client.getQueryState(winnersQuery(app.api).queryKey)?.status).toBe("error"),
    );
    expect(screen.queryByRole("link", { name: /See a real bid log/ })).toBeNull();
  });

  it("the side menu marks Fairness (AC4)", async () => {
    await open();
    const menu = screen.getByRole("navigation", { name: "Help pages" });
    expect(within(menu).getByRole("link", { name: "Fairness" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(menu).getByRole("link", { name: "How it works" })).not.toHaveAttribute(
      "aria-current",
    );
  });
});
