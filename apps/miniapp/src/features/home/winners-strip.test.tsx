// F26a AC6: Home's winners strip — the phone mask only when the API sends one (the winner opted in), else "Verified ·
// number hidden"; "Won for" read with the amount; each to its result; a failed read hides only this section.
import { queryKeys, type Schemas } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../test/screen";
import { WinnersStrip } from "./winners-strip";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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

const winner = (over: Partial<Schemas["Winner"]>): Schemas["Winner"] => ({
  dropId: FIXTURE_IDS.lost,
  code: "DR-3M8XA",
  productName: "Tecno Spark 30",
  image: "https://cdn.drop.test/products/tecno.svg",
  imageSmall: null,
  imageMedium: null,
  referencePriceSantim: 1_650_000,
  category: "PHONE",
  kind: "PRODUCT",
  registeredCount: 980,
  entryFeeSantim: 2000,
  winnerHandle: "Abel_77",
  winnerPhoneMask: "+251 9•• ••• •77",
  winnerBidsUsed: 6,
  winnerSpentSantim: 6300,
  closedAt: "2026-11-26T20:11:00.000Z",
  deliveryPhotoUrl: null,
  deliveryStatus: null,
  ...over,
});
/** `/winners` answering two winners: one who opted in to show a mask, one who didn't. */
const twoWinners = (path: string): Response | undefined =>
  path === "/winners"
    ? Response.json({
        items: [
          winner({}),
          winner({
            dropId: FIXTURE_IDS.won,
            code: "DR-7K2Q9",
            productName: "Galaxy A17",
            winnerHandle: "Selam_42",
            winnerPhoneMask: null,
            winnerBidsUsed: 2,
            winnerSpentSantim: 1500,
          }),
        ],
        nextCursor: null,
      })
    : undefined;

const open = (options: Parameters<typeof openScreen>[1] = {}) =>
  openScreen((deps) => <WinnersStrip {...deps} />, {
    mocked: true,
    answer: twoWinners,
    ...options,
  });

describe("They tapped last (F26a AC6; F77)", () => {
  it("the mask only for the winner who opted in; the other reads Verified · number hidden", async () => {
    await open();
    const section = await screen.findByRole("region", { name: "They tapped last" });
    const [abel, selam] = within(section).getAllByRole("listitem");
    expect(abel).toHaveTextContent("Abel_77");
    expect(abel).toHaveTextContent("+251 9•• ••• •77");
    expect(selam).toHaveTextContent("Selam_42");
    expect(selam).toHaveTextContent("Verified · number hidden");
    expect(selam).not.toHaveTextContent(/\+251/);
  });

  it("the Delivered pill when the server says DELIVERED, none for null or a field an older API leaves out (0.13.30, F50)", async () => {
    const old = winner({ dropId: FIXTURE_IDS.won, code: "DR-7K2Q9", winnerHandle: "Selam_42" });
    delete (old as Partial<Schemas["Winner"]>).deliveryStatus;
    await open({
      answer: (path) =>
        path === "/winners"
          ? Response.json({
              items: [
                winner({ deliveryStatus: "DELIVERED" }),
                old,
                winner({ dropId: FIXTURE_IDS.noWinner, winnerHandle: "Meron_19" }), // its own drop (one key per row)
              ],
              nextCursor: null,
            })
          : undefined,
    });
    const section = await screen.findByRole("region", { name: "They tapped last" });
    const [delivered, older, pending] = within(section).getAllByRole("listitem");
    expect(delivered!.querySelector("[data-delivered]")).toHaveTextContent(/^Delivered$/);
    expect(older!.querySelector("[data-delivered]")).toBeNull();
    expect(pending!.querySelector("[data-delivered]")).toBeNull();
    expect(section).not.toHaveTextContent(/Delivery booked/);
  });

  it("each winner links to its result and says what they spent, with the words read", async () => {
    await open();
    const section = await screen.findByRole("region", { name: "They tapped last" });
    const links = within(section).getAllByRole("link", { name: /Abel_77|Selam_42/ });
    // By its code (F41), never its id.
    expect(links[0]!.getAttribute("href")).toMatch(/^\/drop\/result\/\?code=DR-[0-9A-Z]{5}$/);
    expect(links[0]!.getAttribute("href")).not.toContain(FIXTURE_IDS.lost);
    expect(links[1]).toHaveAccessibleName(/Won for ETB\s15/);
    expect(within(section).getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/winners/",
    );
  });

  it("money is never cut: the prize line wraps rather than truncate, the amount on one line", async () => {
    await open();
    const section = await screen.findByRole("region", { name: "They tapped last" });
    const [prize] = within(section).getAllByText(/^Prize worth/, { selector: "span" });
    expect(prize!).not.toHaveClass("truncate");
    expect(prize!.textContent).toContain("ETB\u00a016,500");
  });

  it("a failed read hides the section (once the read has failed, not while it waits)", async () => {
    mock.use("winners:NETWORK");
    const { client } = await open({
      answer: () => undefined,
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    await waitFor(() => expect(client.getQueryState(queryKeys.winners())?.status).toBe("error"));
    expect(screen.queryByRole("region", { name: "They tapped last" })).toBeNull();
  });

  it("no winner yet: 'Our first winners will show here' to Fairness, no See all (F77, FRONTEND §2 item 8)", async () => {
    await open({
      answer: (path) =>
        path === "/winners" ? Response.json({ items: [], nextCursor: null }) : undefined,
    });
    const section = await screen.findByRole("region", { name: "They tapped last" });
    const card = within(section).getByRole("link", { name: /Our first winners will show here/ });
    expect(card).toHaveAttribute("href", "/fairness/");
    expect(card).toHaveTextContent("Every win is public, with the full bid log.");
    expect(within(section).queryByRole("link", { name: /See all/ })).toBeNull();
  });
});
