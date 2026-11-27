// F26a AC6: Home's winners strip — the phone mask only when the API sends one (the winner opted in), else "Verified ·
// number hidden"; "Won for" read with the amount; each to its result; a failed read hides only this section.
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

const open = (options: Parameters<typeof openScreen>[1] = {}) =>
  openScreen((deps) => <WinnersStrip {...deps} />, { mocked: true, ...options });

describe("Recent winners (F26a AC6)", () => {
  it("the mask only for the winner who opted in; the other reads Verified · number hidden", async () => {
    await open();
    const section = await screen.findByRole("region", { name: "Recent winners" });
    const [abel, selam] = within(section).getAllByRole("listitem");
    expect(abel).toHaveTextContent("Abel_77");
    expect(abel).toHaveTextContent("+251 9•• ••• •77");
    expect(selam).toHaveTextContent("Selam_42");
    expect(selam).toHaveTextContent("Verified · number hidden");
    expect(selam).not.toHaveTextContent(/\+251/);
  });

  it("each winner links to its result and says what they spent, with the words read", async () => {
    await open();
    const section = await screen.findByRole("region", { name: "Recent winners" });
    const links = within(section).getAllByRole("link", { name: /Abel_77|Selam_42/ });
    expect(links[0]).toHaveAttribute("href", expect.stringContaining(FIXTURE_IDS.lost));
    expect(links[0]!.getAttribute("href")).toMatch(/^\/drop\/result\//);
    expect(links[1]).toHaveAccessibleName(/Won for ETB\s15/);
    expect(within(section).getByRole("link", { name: "See all" })).toHaveAttribute(
      "href",
      "/winners/",
    );
  });

  it("a failed read hides the section and nothing else", async () => {
    mock.use("winners:NETWORK");
    const { sent } = await open({
      prepare: (client) => client.setDefaultOptions({ queries: { retry: false } }),
    });
    await waitFor(() => expect(sent.some((request) => request.path === "/winners")).toBe(true));
    expect(screen.queryByRole("region", { name: "Recent winners" })).toBeNull();
  });
});
