// F30a AC4: Me's language sheet — a choice changes the page at once, before its save answers; a failed save keeps the
// choice and toasts; the coming-soon languages can't be chosen; arrow keys move without saving. On the app's wiring
// with the page's own locale store (openScreen), against the shared mock server.
import { setupMockServer } from "@drop/api/mocks/node";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { useToasts } from "../../state/toasts";
import { holdRequests, openScreen } from "../../test/screen";
import { MeScreen } from "./me-screen";

vi.mock("next/navigation", () => ({
  usePathname: () => "/me/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams("sheet=language"),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    delete attributes.replace;
    return (
      <a href={href} {...attributes}>
        {children}
      </a>
    );
  },
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  useToasts.setState(useToasts.getInitialState(), true);
});
afterAll(() => mock.close());

const patches = () => mock.log.filter((entry) => entry.op === "PATCH /me/preferences");
const toastTitles = () => useToasts.getState().toasts.map((toast) => toast.title);

async function openSheet(options: Parameters<typeof openScreen>[1] = {}) {
  const page = await openScreen((deps) => <MeScreen {...deps} />, {
    copy: PAGE_MESSAGES.me,
    ...options,
  });
  const sheet = await screen.findByRole("dialog");
  return { ...page, sheet };
}

describe("the language sheet (F30a AC4)", () => {
  it("a choice changes the page before its save answers, then the save carries it", async () => {
    const gate = holdRequests("/me/preferences");
    const { sheet, store } = await openSheet({ delay: gate.delay });
    expect(within(sheet).getByRole("radio", { name: /English/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    act(() => within(sheet).getByRole("radio", { name: /አማርኛ/ }).click());
    // Held on its way: the page already reads Amharic.
    await waitFor(() =>
      expect(within(sheet).getByRole("heading", { name: "ቋንቋ ይምረጡ" })).toBeInTheDocument(),
    );
    expect(store.getLocale()).toBe("am");
    expect(patches()).toHaveLength(0);
    act(() => gate.release());
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patches()[0]?.body).toEqual({ locale: "am" });
  });

  it("a failed save keeps the choice and toasts", async () => {
    const { sheet, store } = await openSheet();
    mock.use("preferences:NETWORK");
    act(() => within(sheet).getByRole("radio", { name: /አማርኛ/ }).click());
    await waitFor(() =>
      expect(toastTitles()).toContain("ይህን ማስቀመጥ አልቻልንም። ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ።"),
    );
    expect(store.getLocale()).toBe("am");
    expect(within(screen.getByRole("dialog")).getByRole("radio", { name: /አማርኛ/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("the coming-soon languages can't be chosen; arrows move between the two that can, without saving", async () => {
    const { sheet } = await openSheet();
    for (const name of [/Afaan Oromoo/, /ትግርኛ/, /Soomaali/]) {
      const radio = within(sheet).getByRole("radio", { name });
      expect(radio).toHaveAttribute("aria-disabled", "true");
      act(() => radio.click());
    }
    const english = within(sheet).getByRole("radio", { name: /English/ });
    english.focus();
    fireEvent.keyDown(english, { key: "ArrowUp" });
    expect(within(sheet).getByRole("radio", { name: /አማርኛ/ })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "End" });
    expect(english).toHaveFocus();
    expect(patches()).toHaveLength(0);
  });
});
