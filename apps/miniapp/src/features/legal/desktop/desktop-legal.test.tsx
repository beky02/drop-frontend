// F111: Terms and Privacy on desktop (the owner's boards "Desktop · Terms / Privacy", guest and signed in). From 1024 px
// the page draws the side menu (Terms · Privacy · Help & support, the current page marked) beside the article: the text's
// title as the H1, the numbered sections (h2) in one card, the Telegram card. Narrower, or with a failed desktop chunk,
// the phone page. Every state on screen in e2e/desktop-legal.spec.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setupMockServer } from "@drop/api/mocks/node";
import type { Locale } from "@drop/i18n";
import { screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../../lib/page-messages";
import { resetDesktopFailure } from "../../../shell/desktop-pages";
import { DESKTOP_QUERY } from "../../../shell/use-desktop";
import { openScreen } from "../../../test/screen";
import type { LegalDoc } from "../legal-body";
import { LegalRoute } from "../legal-screen";

/** While `on`, the desktop chunk throws as it renders: a chunk that failed (F94 D19). */
const boom = vi.hoisted(() => ({ on: false }));
vi.mock("./desktop-legal", async (importOriginal) => {
  const real = await importOriginal<typeof import("./desktop-legal")>();
  function DesktopLegal(props: Parameters<typeof real.DesktopLegal>[0]) {
    if (boom.on) throw new Error("the desktop chunk failed");
    return <real.DesktopLegal {...props} />;
  }
  return { ...real, DesktopLegal };
});

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/legal/terms/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => search,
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
const native = window.matchMedia;
let wide = true;
beforeAll(async () => {
  mock.listen();
  // The desktop chunk, loaded up front (its first import is real time).
  await import("./desktop-legal");
});
beforeEach(() => {
  boom.on = false;
  wide = true;
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && wide;
    },
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  window.matchMedia = native;
  resetDesktopFailure();
  vi.restoreAllMocks();
  mock.reset();
});
afterAll(() => mock.close());

const draft = (doc: LegalDoc) =>
  readFileSync(join(__dirname, `../../../../content/legal/${doc}.en.md`), "utf8");

async function open(doc: LegalDoc, query = "", locale: Locale = "en") {
  search = new URLSearchParams(query);
  const markdown = draft(doc);
  const app = await openScreen(
    (deps) => (
      <LegalRoute
        doc={doc}
        api={deps.api}
        texts={{ en: { markdown, lang: "en" }, am: { markdown, lang: "en" } }}
      />
    ),
    { mocked: true, locale, copy: PAGE_MESSAGES.auth },
  );
  return app;
}

const desk = () => document.querySelector<HTMLElement>("[data-desktop-legal]");

describe("Terms and Privacy on desktop (Desktop · Terms / Privacy)", () => {
  it("the side menu beside the article: Terms current, Privacy, Help & support; the text's title as the H1; the sections in one card; the Telegram card", async () => {
    await open("terms");
    const page = await vi.waitFor(() => {
      const found = desk();
      if (!found) throw new Error("no desktop page yet");
      return found;
    });
    expect(page).toHaveAttribute("data-desktop-legal", "terms");
    const menu = within(page).getByRole("navigation", { name: "Terms & privacy" });
    const links = within(menu).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Terms", "/legal/terms/"],
      ["Privacy", "/legal/privacy/"],
      ["Help & support", "/help/"],
    ]);
    expect(links[0]).toHaveAttribute("aria-current", "page");
    expect(links[1]).not.toHaveAttribute("aria-current");
    expect(within(page).getByRole("heading", { level: 1 })).toHaveTextContent(
      /^DROP Terms of Use$/,
    );
    const card = page.querySelector("[data-legal-card]")!;
    expect(within(card as HTMLElement).getAllByRole("heading", { level: 2 })).toHaveLength(15);
    expect(within(card as HTMLElement).getAllByRole("heading", { level: 2 })[0]).toHaveTextContent(
      /^1\. About these terms$/,
    );
    // Phone-only parts aren't drawn: no bar, no switch.
    expect(screen.queryByRole("link", { name: "Back" })).toBeNull();
    const telegram = await within(page).findByRole("link", {
      name: /Questions\? We're on Telegram\./,
    });
    expect(telegram).toHaveAttribute("href", "https://t.me/drop_support_placeholder");
    expect(telegram).toHaveAttribute("target", "_blank");
  });

  it("Privacy: Privacy current, the board's intro in the app's language, the menu keeping ?lang", async () => {
    await open("privacy", "lang=en", "am");
    const page = await vi.waitFor(() => {
      const found = desk();
      if (!found) throw new Error("no desktop page yet");
      return found;
    });
    const menu = within(page).getByRole("navigation", { name: "ደንቦችና ግላዊነት" });
    expect(within(menu).getByRole("link", { name: "ግላዊነት" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(menu).getByRole("link", { name: "ደንቦች" })).toHaveAttribute(
      "href",
      "/legal/terms/?lang=en",
    );
    expect(within(menu).getByRole("link", { name: "እገዛ እና ድጋፍ" })).toHaveAttribute(
      "href",
      "/help/",
    );
    expect(within(page).getByRole("heading", { level: 1 })).toHaveTextContent(
      /^DROP Privacy Notice$/,
    );
    expect(within(page).getByText("ስለእርስዎ ምን እንደምንይዝ፣ ለምን፣ እና ማን እንደሚያየው።")).toHaveAttribute(
      "lang",
      "am",
    );
  });

  it("narrower than 1024 px: the phone page (the bar and the switch), no desktop page", async () => {
    wide = false;
    await open("terms");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Terms & privacy$/);
    expect(screen.getByRole("navigation", { name: "Terms & privacy" })).toBeInTheDocument();
    expect(desk()).toBeNull();
  });

  it("a failed desktop chunk: the phone page instead", async () => {
    boom.on = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await open("terms");
    await vi.waitFor(() =>
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Terms & privacy$/),
    );
    expect(desk()).toBeNull();
  });
});
