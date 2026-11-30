// G3 Winners (F31a), on the app's real wiring against the shared mock server: the sample's two winners (D2 lost: Abel_77,
// ETB 63 with 6 bids; D1 won: Selam_42), newest first. Search is debounced; paging by cursor.
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { TAP_LATCH_MS } from "@drop/ui";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { openScreen } from "../../test/screen";
import { httpsPhoto } from "./https-photo";
import { SEARCH_DEBOUNCE_MS, WinnersScreen } from "./winners-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/winners/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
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

const { lost: LOST, won: WON } = FIXTURE_IDS;
const text = (node: Element | null | undefined) => node?.textContent?.replaceAll(" ", " ") ?? null;
const winnerReads = () => mock.log.filter((entry) => entry.op === "GET /winners");
const pastLatch = () => new Promise((resolve) => setTimeout(resolve, TAP_LATCH_MS + 50));

function open(options: Parameters<typeof openScreen>[1] = {}) {
  return openScreen((deps) => <WinnersScreen api={deps.api} />, {
    copy: PAGE_MESSAGES.winners,
    ...options,
  });
}

describe("G3 Winners (F31a AC4)", () => {
  it("the latest winner as the hero (Won for from the API, Won with · bids, the proof link); earlier ones open their results", async () => {
    await open();
    const hero = await waitFor(() => {
      const node = document.querySelector("[data-hero]");
      expect(node).not.toBeNull();
      return node!;
    });
    expect(hero).toHaveTextContent("Abel_77");
    // As written (review M1): the prize's worth (LG 55" TV, ETB 150,000) beside what the winner spent (ETB 63, 6 bids).
    expect(text(hero.querySelector("[data-prize-worth]"))).toBe("ETB 150,000");
    expect(text(hero.querySelector("[data-won-for]"))).toBe("ETB 63");
    expect(text(hero.querySelector("[data-won-with]"))).toBe("Won with · 6 bids");
    expect(hero).toHaveTextContent("Verified · number hidden"); // no mask: Abel_77 didn't opt in
    expect(
      within(hero as HTMLElement).getByRole("link", { name: "See every bid" }),
    ).toHaveAttribute("href", `/drop/bids/?code=${mock.db.drops[LOST]!.code}`);
    const row = document.querySelector("[data-winner-row]")!;
    expect(row).toHaveTextContent("Selam_42");
    // The row's money as written (Galaxy A17: worth ETB 33,000; Selam_42 spent ETB 15 with 2 bids).
    expect(text(row.querySelector("[data-prize-worth]"))).toBe("Prize worth ETB 33,000");
    expect(text(row.querySelector("[data-row-spend]"))).toBe("Won for ETB 15 · Won with · 2 bids");
    expect(
      row.querySelector(`a[href="/drop/result/?code=${mock.db.drops[WON]!.code}"]`),
    ).not.toBeNull();
    expect(winnerReads().every((entry) => !entry.authenticated)).toBe(true);
  });

  it("the Delivered pill on the hero when its drop is FULFILLED (0.13.30, request 022's B); none on a row still AWARDED", async () => {
    mock.db.results[LOST]!.status = "FULFILLED";
    await open();
    const hero = await waitFor(() => {
      const node = document.querySelector("[data-hero]");
      expect(node).not.toBeNull();
      return node!;
    });
    expect(text(hero.querySelector("[data-delivered]"))).toBe("Delivered");
    const row = document.querySelector("[data-winner-row]")!;
    expect(row.querySelector("[data-delivered]")).toBeNull();
    expect(document.body).not.toHaveTextContent(/Delivery booked/);
  });

  it("a row's pill on its first line, before the date (V2Winners)", async () => {
    mock.db.results[WON]!.status = "FULFILLED";
    await open();
    const row = await waitFor(() => {
      const node = document.querySelector("[data-winner-row] [data-delivered]");
      expect(node).not.toBeNull();
      return node!;
    });
    expect(text(row)).toBe("Delivered");
    expect(document.querySelector("[data-hero] [data-delivered]")).toBeNull();
  });

  it("no Prize worth when the drop has no reference price: one column (review M1)", async () => {
    mock.db.drops[LOST]!.product.referencePriceSantim = null;
    mock.db.drops[WON]!.product.referencePriceSantim = null;
    await open();
    await screen.findByText("Abel_77");
    expect(document.querySelector("[data-prize-worth]")).toBeNull();
    expect(screen.queryByText(/Prize worth/)).toBeNull();
    expect(text(document.querySelector("[data-won-for]"))).toBe("ETB 63");
  });

  it("the hero shows the delivery photo only over https, else the product's (review S1)", async () => {
    mock.db.deliveryPhotos[LOST] = "https://cdn.drop.example/delivery/d2.webp";
    const opened = await open();
    const delivery = await waitFor(() => {
      const node = document.querySelector('[data-hero] img[data-photo="delivery"]');
      expect(node).not.toBeNull();
      return node!;
    });
    expect(delivery).toHaveAttribute("src", "https://cdn.drop.example/delivery/d2.webp");
    opened.view.unmount();
    mock.db.deliveryPhotos[LOST] = "http://cdn.drop.example/delivery/d2.webp";
    await open();
    const product = await waitFor(() => {
      const node = document.querySelector("[data-hero] img[data-photo]");
      expect(node).not.toBeNull();
      return node!;
    });
    expect(product).toHaveAttribute("data-photo", "product");
    expect(product.getAttribute("src")).not.toContain("delivery");
  });

  it("a mask only from winnerPhoneMask (the winner opted in)", async () => {
    mock.db.results[LOST]!.winnerPhoneMask = "+251 9•• ••• •77";
    await open();
    expect(await screen.findByText("+251 9•• ••• •77")).toBeInTheDocument();
  });

  it("the photo: the delivery photo only over https; otherwise the product's", () => {
    expect(httpsPhoto("https://cdn.drop.example/delivery/1.webp")).toBe(
      "https://cdn.drop.example/delivery/1.webp",
    );
    expect(httpsPhoto("http://cdn.drop.example/delivery/1.webp")).toBeNull();
    expect(httpsPhoto("data:image/png;base64,AAAA")).toBeNull();
    expect(httpsPhoto("javascript:alert(1)")).toBeNull();
    expect(httpsPhoto(null)).toBeNull();
  });

  it("search: q only after the debounce, trimmed; no match says so", async () => {
    await open();
    await screen.findByText("Abel_77");
    const before = winnerReads().length;
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by prize or code" }), {
      target: { value: " zzz " },
    });
    // Not yet, well inside the debounce (a third of it): typing settles first.
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS / 3));
    expect(winnerReads()).toHaveLength(before);
    await waitFor(() => expect(winnerReads().length).toBe(before + 1), {
      timeout: SEARCH_DEBOUNCE_MS + 1000,
    });
    expect(winnerReads().at(-1)!.query.q).toBe("zzz");
    expect(await screen.findByText('No winners match "zzz".')).toBeInTheDocument();
  });

  it("a phone number is never sent: no match, said here (the contract: q never searches a phone; review SEC1)", async () => {
    await open();
    await screen.findByText("Abel_77");
    const before = winnerReads().length;
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by prize or code" }), {
      target: { value: "0911 22 33 44" },
    });
    expect(await screen.findByText('No winners match "0911 22 33 44".')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS));
    expect(winnerReads()).toHaveLength(before);
    expect(mock.log.some((entry) => JSON.stringify(entry.query).includes("0911"))).toBe(false);
  });

  it("paging: Show more asks the next page by its cursor", async () => {
    // 25 winners: the sample's two and 23 copies of D2, a minute apart (pages of 20).
    const lost = mock.db.results[LOST]!;
    for (let i = 0; i < 23; i += 1) {
      const id = `d0000000-0000-4000-8000-${String(900000000000 + i)}`;
      mock.db.drops[id] = { ...mock.db.drops[LOST]!, id };
      mock.db.results[id] = {
        ...lost,
        dropId: id,
        closedAt: new Date(Date.parse(lost.closedAt!) - (i + 1) * 60_000).toISOString(),
      };
    }
    await open();
    await waitFor(() => expect(document.querySelectorAll("[data-winner-row]")).toHaveLength(19));
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await waitFor(() => expect(document.querySelectorAll("[data-winner-row]")).toHaveLength(24));
    expect(winnerReads().at(-1)!.query.cursor).toBe("20");
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("Show more that fails says so, and stays to try again (review Q5)", async () => {
    const lost = mock.db.results[LOST]!;
    for (let i = 0; i < 23; i += 1) {
      const id = `d0000000-0000-4000-8000-${String(900000000000 + i)}`;
      mock.db.drops[id] = { ...mock.db.drops[LOST]!, id };
      mock.db.results[id] = {
        ...lost,
        dropId: id,
        closedAt: new Date(Date.parse(lost.closedAt!) - (i + 1) * 60_000).toISOString(),
      };
    }
    await open({ prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }) });
    await waitFor(() => expect(document.querySelectorAll("[data-winner-row]")).toHaveLength(19));
    mock.use("winners:NETWORK", { once: true });
    await pastLatch();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("button", { name: "Show more" })).toBeInTheDocument();
    expect(document.querySelectorAll("[data-winner-row]")).toHaveLength(19);
  });

  it("no winner yet: says so", async () => {
    for (const result of Object.values(mock.db.results)) result.winnerHandle = null;
    await open();
    expect(
      await screen.findByText("No winners yet. The first one will show here."),
    ).toBeInTheDocument();
  });

  it("offline: G3 with Try again", async () => {
    mock.use("winners:NETWORK");
    await open({ prepare: (client) => client.setDefaultOptions({ queries: { retryDelay: 0 } }) });
    expect(await screen.findByRole("heading", { name: "You're offline" })).toBeInTheDocument();
  });
});
