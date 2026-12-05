// F77: V3's guest header on Home (FRONTEND §2 item 1): the language chip switches the app to the other language, on the
// device only (a guest has no session to save it with), and Sign in opens F79's sheet over Home.
import { setupMockServer } from "@drop/api/mocks/node";
import { createTelebirrBridge } from "@drop/telebirr";
import { fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../test/screen";
import { GuestHeader } from "./guest-header";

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

describe("the guest header (F77)", () => {
  it("the chip switches to Amharic and back, with Sign in in the language shown", async () => {
    await openScreen((deps) => <GuestHeader deps={deps} />, {
      bridge: createTelebirrBridge(undefined),
    });
    fireEvent.click(await screen.findByRole("button", { name: "Language, አማ" }));
    expect(await screen.findByRole("button", { name: "ቋንቋ, EN" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ይግቡ" })).toHaveAttribute(
      "href",
      "/?sheet=signin&step=start&reason=general",
    );
    fireEvent.click(screen.getByRole("button", { name: "ቋንቋ, EN" }));
    expect(await screen.findByRole("button", { name: "Language, አማ" })).toBeInTheDocument();
  });
});
