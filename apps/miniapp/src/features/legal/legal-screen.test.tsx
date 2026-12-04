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
import { LegalRoute, type LegalDoc, type LegalTexts } from "./legal-screen";
import { LegalText, parseLegal } from "./markdown";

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
// The test's own reading of the markdown, with its own patterns (not the renderer's: a shared mistake would agree with
// itself; quality review Q4). Each line is one kind: a heading keeps its own number ("1. About these terms"); a list
// item's marker, a quote's `>` and a table's pipes and rule go; bold and code marks go; comments go.
const SOURCE_COMMENT = /<!--[\s\S]*?-->/g;
const lineKind = (line: string) =>
  /^#{1,6}\s/.test(line)
    ? "heading"
    : line.startsWith(">")
      ? "quote"
      : line.trimStart().startsWith("|")
        ? "table"
        : /^\s*(?:[-*]|\d+\.)\s/.test(line)
          ? "item"
          : line.trim() === ""
            ? "blank"
            : "text";
/** The words in the source, in order, spaces collapsed. */
const wordsOf = (markdown: string) =>
  markdown
    .replace(SOURCE_COMMENT, " ")
    .split("\n")
    .filter((line) => !/^\s*\|?[\s|:-]*-{3,}[\s|:-]*\|?\s*$/.test(line))
    .map((line) => {
      const kind = lineKind(line);
      if (kind === "heading") return line.replace(/^#+\s+/, "");
      if (kind === "quote") return line.slice(1);
      if (kind === "table") return line.split("|").join(" ");
      if (kind === "item") return line.replace(/^\s*(?:[-*]|\d+\.)\s+/, "");
      return line;
    })
    .join(" ")
    .replaceAll("**", "")
    .replaceAll("`", "")
    .replace(/\s+/g, " ")
    .trim();
/** How many headings, paragraphs, quotes, tables and lists the source has (a wrapped item's line continues its list). */
function blocksOf(markdown: string) {
  const counts = { heading: 0, paragraph: 0, quote: 0, table: 0, list: 0 };
  let previous = "blank";
  for (const line of markdown.replace(SOURCE_COMMENT, "").split("\n")) {
    let kind = lineKind(line);
    if (kind === "text" && previous === "item") kind = "item";
    if (kind === "heading") counts.heading += 1;
    else if (kind !== previous && kind === "quote") counts.quote += 1;
    else if (kind !== previous && kind === "table") counts.table += 1;
    else if (kind !== previous && kind === "item") counts.list += 1;
    else if (kind !== previous && kind === "text") counts.paragraph += 1;
    previous = kind;
  }
  return counts;
}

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
      expect(readText(container)).toBe(wordsOf(markdown));
      expect(container.textContent).not.toContain("src:");
      expect(container.innerHTML).not.toContain("<!--");
    },
  );

  it.each(["terms", "privacy"] as const)(
    "%s: every heading, paragraph, banner, table and list is its own block, and no markdown marker shows",
    (doc) => {
      const markdown = draft(doc);
      const { container } = render(<LegalText blocks={parseLegal(markdown)} />);
      const source = blocksOf(markdown);
      expect(container.querySelectorAll("h2, h3")).toHaveLength(source.heading);
      expect(container.querySelectorAll(":scope > p")).toHaveLength(source.paragraph);
      expect(container.querySelectorAll("[role=note]")).toHaveLength(source.quote);
      expect(container.querySelectorAll("table")).toHaveLength(source.table);
      expect(container.querySelectorAll("ul, ol")).toHaveLength(source.list);
      for (const block of container.querySelectorAll("p, li, th, td"))
        expect(block.textContent).not.toMatch(/^(#{1,6}\s|>|\|\s|[-*]\s|\d+\.\s)/);
      for (const heading of container.querySelectorAll("h2, h3"))
        expect(heading.textContent).not.toMatch(/^#/);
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
    // The source's own numbers (quality review Q2): "6. six" reads 6, not 1.
    expect(
      [...container.querySelectorAll("ol li")].map((item) => item.getAttribute("value")),
    ).toEqual(["6", "7"]);
    expect([...container.querySelectorAll("th, td")].map((cell) => cell.textContent)).toEqual([
      "A",
      "B",
      "1",
      "2",
    ]);
    expect(container.textContent).not.toContain("hidden");
  });

  it("a heading or a table right under a list ends it (no blank line between)", () => {
    const blocks = parseLegal("- one\n## Two\n- three\n| A |\n|---|\n| 1 |");
    expect(blocks.map((block) => block.kind)).toEqual(["list", "heading", "list", "table"]);
  });
});

describe("the page (F61)", () => {
  const open = (doc: LegalDoc, query: string, locale: "en" | "am" = "en", texts?: LegalTexts) => {
    search = new URLSearchParams(query);
    const markdown = draft(doc);
    const copy = PAGE_MESSAGES.auth;
    return render(
      <I18nProvider {...rootCopy(copy)} locale={locale}>
        <PageCopy copy={copy}>
          <LegalRoute
            doc={doc}
            texts={texts ?? { en: { markdown, lang: "en" }, am: { markdown, lang: "en" } }}
          />
        </PageCopy>
      </I18nProvider>,
    );
  };

  // Two different texts, so the pick shows (quality review Q3): `?lang` wins, else the app's language.
  const TWO: LegalTexts = {
    en: { markdown: "# In English", lang: "en" },
    am: { markdown: "# In Amharic", lang: "am" },
  };
  it.each([
    ["lang=am", "en", "In Amharic", "am"],
    ["lang=en", "am", "In English", "en"],
    ["lang=xx", "am", "In Amharic", "am"],
    ["", "am", "In Amharic", "am"],
    ["", "en", "In English", "en"],
  ] as const)("?%s with the app in %s shows the text %s", (query, locale, heading, lang) => {
    open("terms", query, locale, TWO);
    const article = screen.getByRole("article");
    expect(within(article).getByRole("heading", { level: 2 })).toHaveTextContent(heading);
    expect(article).toHaveAttribute("lang", lang);
  });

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
