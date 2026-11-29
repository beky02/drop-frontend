// F35 B3: the quiz's two answers (the wrong tap's approved line and its shake) and Done's "In a real drop" rows, which
// read `/config`'s default drop through How it works' approved lines and show nothing without an answer.
import { configQuery } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { PracticeTour, type TourStep } from "./tour-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/practice/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const mock = setupMockServer();
beforeAll(() => {
  mock.listen();
  // jsdom has no matchMedia: motion on (prefers-reduced-motion doesn't match).
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  mock.reset();
  vi.restoreAllMocks();
});
afterAll(() => mock.close());

const open = (step: TourStep, options: Parameters<typeof openScreen>[1] = {}) =>
  openScreen((deps) => <PracticeTour step={step} api={deps.api} />, {
    insideTelebirr: false,
    copy: PAGE_MESSAGES.practice,
    ...options,
  });

const WRONG = "Not quite. Meron bid after them, so Meron's bid was the last one before 0:00.";

describe("B3 the quiz", () => {
  it("a wrong tap explains why and shakes the answers (motion on); the right tap shows the ✓ line instead", async () => {
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate as unknown as HTMLElement["animate"];
    await open("quiz");
    fireEvent.click(screen.getByRole("button", { name: "Hana" }));
    expect(screen.getByRole("status")).toHaveTextContent(WRONG);
    expect(animate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Meron" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Yes! Meron's bid was the last one before 0:00.",
    );
    expect(screen.queryByText(WRONG)).toBeNull();
    expect(animate).toHaveBeenCalledTimes(1); // the right answer doesn't shake
  });
});

describe("B3 Done: In a real drop", () => {
  it("How it works' cost rows with /config's default drop", async () => {
    await open("done");
    const drop = mock.db.config.defaultDrop;
    expect(await screen.findByRole("heading", { name: "In a real drop" })).toBeInTheDocument();
    const amount = (label: string | RegExp) =>
      screen.getByText(label).nextElementSibling?.textContent?.replace(/\s/g, " ");
    expect(amount("Entry fee")).toBe(`ETB ${drop.entryFeeSantim / 100}`);
    expect(amount(`All ${drop.ladderSantim.length} bids`)).toMatch(/^ETB \d/);
    expect(amount("Most a drop can cost you")).toBe(
      `ETB ${(drop.maxSpendSantim / 100).toLocaleString("en")}`,
    );
  });

  it("no answer from /config: no rows, no amount (never a bundled one)", async () => {
    const { sent, client, api } = await open("done", {
      delay: (path) =>
        path === "/config" ? Promise.reject(new TypeError("Failed to fetch")) : undefined,
      prepare: (c) => c.setDefaultOptions({ queries: { retry: false } }),
    });
    await waitFor(() => expect(sent.some((request) => request.path === "/config")).toBe(true));
    await waitFor(() =>
      expect(client.getQueryState(configQuery(api).queryKey)?.status).toBe("error"),
    );
    expect(screen.getByRole("heading", { level: 1, name: "You've got it!" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "In a real drop" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/ETB/);
  });
});
