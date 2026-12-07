// F87: the guest's sign-up card as the Final board draws it (V3GuestFinal.dc.html, "Final call"): the owner's
// number-only line, the board's three tiles (F89: One tap first, the owner, 7 Dec 2026), "Sign up free" then its arrow,
// the drop mark hidden from screen readers, and the pill's count only at or above `/config`'s threshold (F83). The card
// in the page: home-screen.test.tsx.
import { queryKeys, type Schemas } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import type { Locale } from "@drop/i18n";
import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { openScreen } from "../../test/screen";
import { FinalCard } from "./final-card";
import { drop } from "./hero/test-data";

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

const LIVE = [drop({ status: "LIVE", registeredCount: 1284 })];
const NAME = { en: "Ready for your last tap?", am: "ለመጨረሻው ንክኪዎ ዝግጁ ነዎት?" } as const;

async function open({
  locale = "en",
  live = LIVE,
  display,
}: {
  locale?: Locale;
  live?: Schemas["DropSummary"][];
  display?: Schemas["Config"]["display"];
} = {}) {
  await openScreen(() => <FinalCard live={live} />, {
    locale,
    prepare: (client) => {
      if (display === undefined) return;
      const config = client.getQueryData<Schemas["Config"]>(queryKeys.config) ?? mock.db.config;
      client.setQueryData(queryKeys.config, { ...config, display });
    },
  });
  // The headline's two lines read with a space between them (review Q2).
  return screen.getByRole("region", { name: NAME[locale] });
}

describe("the guest's sign-up card (F87)", () => {
  it("the number-only line under the headline, en (the owner's decision)", async () => {
    const card = await open();
    const line = within(card).getByText("Sign up in a minute with your number. No password, ever.");
    expect(line.tagName).toBe("P");
    // The tile names both (the owner, 7 Dec 2026); the line doesn't (F89 D4).
    expect(line).not.toHaveTextContent(/telebirr|Telegram/);
  });

  it("the number-only line under the headline, am (the owner's decision)", async () => {
    const card = await open({ locale: "am" });
    const line = within(card).getByText("በቁጥርዎ በአንድ ደቂቃ ይመዝገቡ። የይለፍ ቃል በጭራሽ የለም።");
    expect(line.tagName).toBe("P");
    expect(line).not.toHaveTextContent(/telebirr|Telegram/);
  });

  // F89: the board's three tiles in its order, each its title then its line (the board's en and am `t`, lines 491 and
  // 527; the am copied from the board by script, F89 D1).
  const TILES = {
    en: [
      ["One tap", "telebirr or Telegram"],
      ["No password", "Just a 6-digit code"],
      ["Nothing hidden", "Every bid is public"],
    ],
    am: [
      ["በአንድ ንክኪ", "telebirr ወይም Telegram"],
      ["የይለፍ ቃል የለም", "ባለ 6 አሃዝ ኮድ ብቻ"],
      ["የተደበቀ የለም", "ሁሉም ቢድ ግልጽ ነው"],
    ],
  } as const;

  for (const locale of ["en", "am"] as const) {
    it(`three tiles in the board's order: One tap, No password, Nothing hidden, ${locale}`, async () => {
      const card = await open({ locale });
      const tiles = within(card).getAllByRole("listitem");
      expect(
        tiles.map((tile) =>
          Array.from(tile.children)
            .slice(1)
            .map((part) => part.textContent),
        ),
      ).toEqual(TILES[locale]);
      // Each tile's icon first: 19 px, hidden from screen readers.
      for (const tile of tiles) {
        const svg = tile.firstElementChild!.querySelector("svg")!;
        expect(svg).toHaveAttribute("width", "19");
        expect(svg).toHaveAttribute("aria-hidden", "true");
      }
    });
  }

  it("Sign up free, then its arrow (no icon before the words)", async () => {
    const card = await open();
    const link = within(card).getByRole("link", { name: "Sign up free" });
    expect(link).toHaveAttribute("href", "/?sheet=signin&step=start&reason=general");
    const icons = link.querySelectorAll("svg");
    expect(icons).toHaveLength(1);
    const arrow = icons[0]!;
    expect(arrow).toHaveAttribute("aria-hidden", "true");
    // The words are the link's first text, and its one icon comes after them.
    const words = document.createTreeWalker(link, NodeFilter.SHOW_TEXT).nextNode()!;
    expect(words.textContent).toBe("Sign up free");
    expect(words.compareDocumentPosition(arrow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("the drop mark: 64 px, tilted −12°, hidden from screen readers", async () => {
    const card = await open();
    const mark = card.querySelector("[data-drop-mark]")!;
    expect(mark).not.toBeNull();
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).toHaveStyle({ transform: "rotate(-12deg)" });
    const svg = mark.querySelector("svg")!;
    expect(svg).toHaveAttribute("width", "64");
    expect(svg).toHaveAttribute("height", "64");
  });

  it("the pill: the count at the threshold (F83)", async () => {
    const card = await open({ display: { launchMode: true, minPlayersToShow: 1284 } });
    expect(card).toHaveTextContent("1 drop live now · 1,284 bidding");
  });

  it("the pill: no count under the threshold (F83)", async () => {
    const card = await open({ display: { launchMode: true, minPlayersToShow: 1285 } });
    expect(card).toHaveTextContent("1 drop live now");
    expect(card).not.toHaveTextContent(/bidding/);
  });
});
