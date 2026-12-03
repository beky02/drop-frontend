// F61: the Terms and Privacy pages show the owner's drafts word for word (AC 2), the source comments never shown, the
// banner first, open to anyone; `?lang=am` shows the same English draft, marked English, under the app's own language.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { I18nProvider } from "@drop/i18n";
import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { PageCopy, rootCopy } from "../../test/copy";
import { LegalRoute, type LegalDoc } from "./legal-screen";
import { LegalText, legalWords, parseLegal } from "./markdown";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => search,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/legal/terms/",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const draft = (doc: LegalDoc) =>
  readFileSync(join(__dirname, `../../../content/legal/${doc}.en.md`), "utf8");
/** What a reader reads, block by block (a heading, a paragraph, a list item, a table cell), spaces collapsed. */
const readText = (container: HTMLElement) =>
  [...container.querySelectorAll("h2, h3, p, li, th, td")]
    .map((block) => block.textContent ?? "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

describe("the drafts, word for word (F61 AC 2)", () => {
  it.each(["terms", "privacy"] as const)(
    "%s: the rendered text is the owner's file's, every word, and no source comment is shown",
    (doc) => {
      const markdown = draft(doc);
      const { container } = render(<LegalText blocks={parseLegal(markdown)} />);
      expect(readText(container)).toBe(legalWords(markdown));
      expect(container.textContent).not.toContain("src:");
      expect(container.innerHTML).not.toContain("<!--");
    },
  );

  it("the drafts' own banner comes first, as a note: DRAFT for legal review… Not legal advice", () => {
    const { container } = render(<LegalText blocks={parseLegal(draft("terms"))} />);
    const first = container.firstElementChild!;
    expect(first).toHaveAttribute("role", "note");
    expect(first.textContent).toMatch(/^DRAFT for legal review, .+ Not legal advice\./);
  });

  it("the fee table, the lists and the bold and code marks render as structure, the words unchanged", () => {
    const blocks = parseLegal(
      "## 2. Head\n\n2.1 **Bold** and `code` text\nwrapped.\n\n- one\n- two\n\n6. six\n7. seven\n\n| A | B |\n|---|---|\n| 1 | 2 |\n<!-- src: hidden -->",
    );
    const { container } = render(<LegalText blocks={blocks} />);
    expect(container.querySelector("h3")).toHaveTextContent("2. Head");
    expect(container.querySelector("strong")).toHaveTextContent("Bold");
    expect(container.querySelector("code")).toHaveTextContent("code");
    expect(container.querySelector("p")).toHaveTextContent("2.1 Bold and code text wrapped.");
    expect(container.querySelectorAll("ul li")).toHaveLength(2);
    expect(container.querySelectorAll("ol li")).toHaveLength(2);
    expect([...container.querySelectorAll("th, td")].map((cell) => cell.textContent)).toEqual([
      "A",
      "B",
      "1",
      "2",
    ]);
    expect(container.textContent).not.toContain("hidden");
  });
});

describe("the page (F61)", () => {
  const open = (doc: LegalDoc, query: string, locale: "en" | "am" = "en") => {
    search = new URLSearchParams(query);
    const markdown = draft(doc);
    const copy = PAGE_MESSAGES.auth;
    return render(
      <I18nProvider {...rootCopy(copy)} locale={locale}>
        <PageCopy copy={copy}>
          <LegalRoute
            doc={doc}
            texts={{ en: { markdown, lang: "en" }, am: { markdown, lang: "en" } }}
          />
        </PageCopy>
      </I18nProvider>,
    );
  };

  it("?lang=am: the same English draft, marked English, under the app's language; Back falls back to Welcome", () => {
    open("privacy", "lang=am", "am");
    const article = screen.getByRole("article");
    expect(article).toHaveAttribute("lang", "en");
    expect(within(article).getByRole("heading", { level: 2 })).toHaveTextContent(
      "DROP Privacy Notice",
    );
    expect(screen.getByRole("link", { name: /back|ተመለስ/i })).toHaveAttribute("href", "/welcome/");
  });

  it("the bar's title is the app's own word for the page (no new copy)", () => {
    open("terms", "lang=en");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Terms");
  });
});
