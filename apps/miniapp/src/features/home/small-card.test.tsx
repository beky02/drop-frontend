// F77: V3's small "Your drops" card (FRONTEND §4 item 5), built for F80 to place: the date line, the name to the
// joined drop's page, "✓ You're in".
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../test/screen";
import { LiveSlotsProvider } from "../drops/live-slots";
import { SmallCard } from "./small-card";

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

describe("SmallCard (F77)", () => {
  it("the date line, the name to the drop's page, You're in", async () => {
    await openScreen(() => (
      <LiveSlotsProvider>
        <SmallCard
          href="/drop/wait/?code=DR-7K2Q9"
          name="LG 55 Smart TV"
          imageUrl={null}
          startAt="2099-01-01T17:00:00.000Z"
        />
      </LiveSlotsProvider>
    ));
    const card = await screen.findByRole("article", { name: "LG 55 Smart TV" });
    expect(screen.getByRole("link", { name: "LG 55 Smart TV" })).toHaveAttribute(
      "href",
      "/drop/wait/?code=DR-7K2Q9",
    );
    expect(card).toHaveTextContent(/8:00\sPM/);
    expect(card).toHaveTextContent("You're in");
  });
});
