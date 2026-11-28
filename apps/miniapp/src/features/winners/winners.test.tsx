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
    const lost = mock.db.results[LOST]!;
    expect(hero).toHaveTextContent("Abel_77");
    expect(text(hero.querySelector("[data-won-for]"))).toBe("ETB 63");
    expect(text(hero.querySelector("[data-won-with]"))).toBe(
      `Won with · ${lost.winnerBidsUsed} bids`,
    );
    expect(hero).toHaveTextContent("Verified · number hidden"); // no mask: Abel_77 didn't opt in
    expect(
      within(hero as HTMLElement).getByRole("link", { name: "See every bid" }),
    ).toHaveAttribute("href", `/drop/bids/?code=${mock.db.drops[LOST]!.code}`);
    const row = document.querySelector("[data-winner-row]")!;
    expect(row).toHaveTextContent("Selam_42");
    expect(
      row.querySelector(`a[href="/drop/result/?code=${mock.db.drops[WON]!.code}"]`),
    ).not.toBeNull();
    expect(winnerReads().every((entry) => !entry.authenticated)).toBe(true);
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

  it("search: q only after the debounce, sent as typed (a phone-like one is text); no match says so", async () => {
    await open();
    await screen.findByText("Abel_77");
    const before = winnerReads().length;
    fireEvent.change(screen.getByRole("searchbox", { name: "Search by prize or code" }), {
      target: { value: "+251911223344" },
    });
    // Not yet, well inside the debounce (a third of it): typing settles first.
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS / 3));
    expect(winnerReads()).toHaveLength(before);
    await waitFor(() => expect(winnerReads().length).toBe(before + 1), {
      timeout: SEARCH_DEBOUNCE_MS + 1000,
    });
    expect(winnerReads().at(-1)!.query.q).toBe("+251911223344");
    expect(await screen.findByText('No winners match "+251911223344".')).toBeInTheDocument();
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
