// F61: the Terms and Privacy pages show the owner's drafts word for word (AC 2), the source comments never shown, the
// banner before the text, open to anyone; `?lang=am` shows the same English draft, marked English, under the app's own
// language. F111 (the owner's final boards, phone row 13): the same words in the boards' layout — the bar "Terms &
// privacy", the Terms | Privacy switch, the text's title, the numbered sections in one card, the Telegram card.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { I18nProvider, type Locale } from "@drop/i18n";
import { act, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PAGE_MESSAGES } from "../../lib/page-messages";
import { PageCopy, rootCopy } from "../../test/copy";
import { openScreen } from "../../test/screen";
import { LegalBody, legalLook, useLegalPage, type LegalLook } from "./legal-body";
import { LegalRoute, type LegalDoc, type LegalTexts } from "./legal-screen";
import { LegalBlocks, lastUpdatedOf, parseLegal, splitLegal } from "./markdown";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useSearchParams: () => search,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/legal/terms/",
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    replace,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    replace?: boolean;
  }) => {
    const attributes: Record<string, unknown> = { ...rest };
    delete attributes.prefetch;
    return (
      <a href={href} data-replace={replace ? "" : undefined} {...attributes}>
        {children}
      </a>
    );
  },
}));

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const draft = (doc: LegalDoc) =>
  readFileSync(join(__dirname, `../../../content/legal/${doc}.en.md`), "utf8");
// The test's own reading of the markdown, with its own patterns (not the renderer's: a shared mistake would agree with
// itself; quality review Q4). Each line is one kind: a heading keeps its own number ("1. About these terms"); a list
// item's marker, a quote's `>` and a table's pipes and rule go; bold and code marks go; comments go.
const SOURCE_COMMENT = /<!--[\s\S]*?-->/g;
/** The boards draw the text's title (its `#` line) first, over the banner (plan D2): the source with that line moved up. */
const titleFirst = (markdown: string) => {
  const lines = markdown.replace(SOURCE_COMMENT, " ").split("\n");
  const at = lines.findIndex((line) => /^#\s/.test(line));
  return at < 0 ? lines.join("\n") : [lines[at]!, ...lines.filter((_, i) => i !== at)].join("\n");
};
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
  titleFirst(markdown)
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

/** The classes the tests draw the body with: their own names, so a query can tell the labels from the text. */
const LOOK: LegalLook = {
  article: "article",
  title: "title",
  intro: "intro",
  updated: "updated",
  note: "note",
  card: "card",
  section: "section",
  heading: "heading",
  num: "num",
};

/** What a reader reads of the text, block by block (a heading, a paragraph, a list item, a table cell), not the labels. */
const readText = (container: HTMLElement) =>
  [...container.querySelectorAll("h1, h2, h3, h4, p, li, th, td")]
    .filter((block) => !block.matches(".intro, .updated"))
    .map((block) => block.textContent ?? "")
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

function Body({ doc, markdown, level }: { doc: LegalDoc; markdown: string; level: 1 | 2 }) {
  const page = useLegalPage(markdown);
  return <LegalBody doc={doc} page={page} lang="en" level={level} look={LOOK} />;
}

/** The body alone, as a layout draws it (2: the phone's levels; 1: the desktop's), in `locale`. */
const drawBody = (doc: LegalDoc, markdown = draft(doc), level: 1 | 2 = 2, locale: Locale = "am") =>
  render(
    <I18nProvider {...rootCopy(PAGE_MESSAGES.auth)} locale={locale}>
      <PageCopy copy={PAGE_MESSAGES.auth}>
        <Body doc={doc} markdown={markdown} level={level} />
      </PageCopy>
    </I18nProvider>,
  );

describe("the drafts, word for word (F61 AC 2), in the boards' layout (F111)", () => {
  it.each(["terms", "privacy"] as const)(
    "%s: the rendered text is the owner's file's, every word (the title first), and no source comment is shown",
    (doc) => {
      const markdown = draft(doc);
      const { container } = drawBody(doc, markdown);
      expect(readText(container)).toBe(wordsOf(markdown));
      expect(container.textContent).not.toContain("src:");
      expect(container.innerHTML).not.toContain("<!--");
    },
  );

  it.each(["terms", "privacy"] as const)(
    "%s: every heading, paragraph, banner, table and list is its own block, and no markdown marker shows",
    (doc) => {
      const markdown = draft(doc);
      const { container } = drawBody(doc, markdown);
      const source = blocksOf(markdown);
      expect(container.querySelectorAll("h2, h3, h4")).toHaveLength(source.heading);
      expect(container.querySelectorAll("section > p")).toHaveLength(source.paragraph);
      expect(container.querySelectorAll("[role=note]")).toHaveLength(source.quote);
      expect(container.querySelectorAll("table")).toHaveLength(source.table);
      expect(container.querySelectorAll("ul, ol")).toHaveLength(source.list);
      for (const block of container.querySelectorAll("p, li, th, td"))
        expect(block.textContent).not.toMatch(/^(#{1,6}\s|>|\|\s|[-*]\s|\d+\.\s)/);
      for (const heading of container.querySelectorAll("h2, h3, h4"))
        expect(heading.textContent).not.toMatch(/^#/);
    },
  );

  it("a `###` sub-heading in the final text is read and counted too (quality review Q2: h4 under the phone's h3)", () => {
    const markdown = draft("terms").replace(/^(## 1\. .*)$/m, "$1\n\n### 1.1 A sub-heading\n");
    expect(markdown).toContain("### 1.1 A sub-heading");
    const { container } = drawBody("terms", markdown);
    expect(container.querySelector("h4")).toHaveTextContent("1.1 A sub-heading");
    expect(readText(container)).toBe(wordsOf(markdown));
    expect(container.querySelectorAll("h2, h3, h4")).toHaveLength(blocksOf(markdown).heading);
  });

  it("the text's title heads the page, the draft's own banner comes next as a note, then the card", () => {
    const { container } = drawBody("terms");
    const article = container.querySelector("article")!;
    const [title, banner, card] = [...article.children];
    expect(title!.tagName).toBe("H2"); // the phone's bar holds the h1
    expect(title).toHaveTextContent(/^DROP Terms of Use$/);
    expect(banner).toHaveAttribute("role", "note");
    expect(banner!.textContent).toMatch(/^DRAFT for legal review, .+ Not legal advice\./);
    expect(card).toHaveAttribute("data-legal-card");
  });

  it("the card: the version line, then one section per `## N.`, its number as the text writes it, grey before the title", () => {
    const { container } = drawBody("terms");
    const sections = [...container.querySelectorAll("[data-legal-card] > section")];
    expect(sections).toHaveLength(16); // the preface's version line, then §1–§15
    expect(sections[0]).toHaveTextContent(/^Version: 2026-11-19 · Last updated: \[OWNER: date\]$/);
    const first = sections[1]!.querySelector("h3")!;
    expect(first).toHaveTextContent(/^1\. About these terms$/);
    expect(first.querySelector(".num")).toHaveTextContent(/^1\.$/);
    expect(sections[15]!.querySelector("h3")).toHaveTextContent(/^15\. Contact$/);
  });

  it("on desktop the title is the h1 and the sections h2 (the side menu's page)", () => {
    const { container } = drawBody("privacy", draft("privacy"), 1);
    expect(container.querySelector("h1")).toHaveTextContent(/^DROP Privacy Notice$/);
    expect(container.querySelectorAll("[data-legal-card] h2")).toHaveLength(13);
    expect(container.querySelector("h3")).toBeNull();
  });

  it("the article is in the text's language; the labels in the app's (Privacy's board intro, plan D3)", () => {
    const { container } = drawBody("privacy");
    expect(container.querySelector("article")).toHaveAttribute("lang", "en");
    expect(container.querySelector(".intro")).toHaveAttribute("lang", "am");
    expect(container.querySelector(".intro")).toHaveTextContent(
      "ስለእርስዎ ምን እንደምንይዝ፣ ለምን፣ እና ማን እንደሚያየው።",
    );
  });

  it("Terms draws no intro: the board's \"in plain words\" describes a text that isn't shipped (plan D3)", () => {
    const { container } = drawBody("terms");
    expect(container.querySelector(".intro")).toBeNull();
  });

  it("the fee table, the lists and the bold and code marks render as structure, the words unchanged", () => {
    const blocks = parseLegal(
      "## 2. Head\n\n2.1 **Bold** and `code` text\nwrapped.\n\n- one\n- two\n\n6. six\n7. seven\n\n| A | B |\n|---|---|\n| 1 | 2 |\n<!-- src: hidden -->",
    );
    const { container } = render(
      <LegalBlocks blocks={blocks} tag="h3" classes={{ heading: "heading", note: "note" }} />,
    );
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

  it("a `###` is one level under the sections: h4 under the phone's h3, h3 under the desktop's h2", () => {
    const blocks = parseLegal("## 1. Head\n\n### 1.1 Sub\n\ntext");
    const classes = { heading: "heading", note: "note" };
    const phone = render(<LegalBlocks blocks={blocks} tag="h3" classes={classes} />);
    expect(phone.container.querySelector("h4")).toHaveTextContent("1.1 Sub");
    phone.unmount();
    const desktop = render(<LegalBlocks blocks={blocks} tag="h2" classes={classes} />);
    expect(desktop.container.querySelector("h3")).toHaveTextContent("1.1 Sub");
    expect(desktop.container.querySelector("h4")).toBeNull();
  });

  it("a layout's CSS module missing one of the body's classes throws (quality review Q3: no class vanishes quietly)", () => {
    const all = Object.fromEntries(Object.keys(LOOK).map((key) => [key, `x-${key}`]));
    expect(legalLook(all)).toEqual(
      Object.fromEntries(Object.keys(LOOK).map((key) => [key, `x-${key}`])),
    );
    const withoutNum = Object.fromEntries(Object.entries(all).filter(([key]) => key !== "num"));
    expect(() => legalLook(withoutNum)).toThrow("no .num");
  });

  it("a heading or a table right under a list ends it (no blank line between)", () => {
    const blocks = parseLegal("- one\n## Two\n- three\n| A |\n|---|\n| 1 |");
    expect(blocks.map((block) => block.kind)).toEqual(["list", "heading", "list", "table"]);
  });
});

describe("the split and the date (F111)", () => {
  it("each `##` starts a section (numbered or not); a `###` stays inside; what comes first is the preface", () => {
    const { preface, sections } = splitLegal(
      parseLegal("> note\n\n# Title\n\nVersion\n\n## 1. One\n\nA\n\n### Sub\n\nB\n\n## Plain\n\nC"),
    );
    expect(preface.map((block) => block.kind)).toEqual(["quote", "heading", "paragraph"]);
    expect(sections.map(({ n, title }) => [n, title])).toEqual([
      ["1.", "One"],
      [null, "Plain"],
    ]);
    expect(sections[0]!.blocks.map((block) => block.kind)).toEqual([
      "paragraph",
      "heading",
      "paragraph",
    ]);
  });

  it.each([
    ["Version: 2026-11-19 · Last updated: [OWNER: date]", null],
    ["Version: 2026-11-19 · Last updated: 1 Dec 2026", "1 Dec 2026"],
    ["Last updated: 2026-12-01 · Version: 3", "2026-12-01"],
    ["Last updated: soon", null],
    ["Version: 2026-11-19", null],
  ])("%s → %s (scope 3: drawn only for a date)", (line, date) => {
    expect(lastUpdatedOf(parseLegal(`# T\n\n${line}`))).toBe(date);
  });

  it("a date in the text draws the board's line in the app's language, beside the version line kept as text", () => {
    const { container } = drawBody(
      "terms",
      "# T\n\nVersion: 3 · Last updated: 1 Dec 2026\n\n## 1. One\n\nA",
      2,
      "en",
    );
    expect(container.querySelector(".updated")).toHaveTextContent(/^Last updated: 1 Dec 2026$/);
    expect(container.querySelector("[data-legal-card]")).toHaveTextContent(
      "Version: 3 · Last updated: 1 Dec 2026",
    );
  });

  it("today's drafts carry no date: no line drawn", () => {
    for (const doc of ["terms", "privacy"] as const) {
      const { container, unmount } = drawBody(doc);
      expect(container.querySelector(".updated")).toBeNull();
      unmount();
    }
  });
});

describe("the phone page (F61, F111)", () => {
  const open = async (doc: LegalDoc, query: string, locale: Locale = "en", texts?: LegalTexts) => {
    search = new URLSearchParams(query);
    const markdown = draft(doc);
    return openScreen(
      (deps) => (
        <LegalRoute
          doc={doc}
          api={deps.api}
          texts={texts ?? { en: { markdown, lang: "en" }, am: { markdown, lang: "en" } }}
        />
      ),
      { mocked: true, locale, copy: PAGE_MESSAGES.auth },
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
  ] as const)("?%s with the app in %s shows the text %s", async (query, locale, heading, lang) => {
    await open("terms", query, locale, TWO);
    const article = screen.getByRole("article");
    expect(within(article).getByRole("heading", { level: 2 })).toHaveTextContent(heading);
    expect(article).toHaveAttribute("lang", lang);
  });

  it("?lang=am: the same English draft, marked English, under the app's language; Back falls back to Welcome", async () => {
    await open("privacy", "lang=am", "am");
    const article = screen.getByRole("article");
    expect(article).toHaveAttribute("lang", "en");
    expect(within(article).getByRole("heading", { level: 2 })).toHaveTextContent(
      "DROP Privacy Notice",
    );
    expect(screen.getByRole("link", { name: /back|ተመለስ/i })).toHaveAttribute("href", "/welcome/");
  });

  it.each([
    ["en", "Terms & privacy"],
    ["am", "ደንቦችና ግላዊነት"],
  ] as const)(
    "the bar's h1 is the board's title, in the app's language (%s)",
    async (locale, title) => {
      await open("terms", "", locale);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(new RegExp(`^${title}$`));
    },
  );

  it("the switch: Terms and Privacy link both pages (no dynamic segment), the current one marked, ?lang kept, the entry replaced", async () => {
    await open("privacy", "lang=am", "en");
    const nav = screen.getByRole("navigation", { name: "Terms & privacy" });
    const terms = within(nav).getByRole("link", { name: "Terms" });
    const privacy = within(nav).getByRole("link", { name: "Privacy" });
    expect(terms).toHaveAttribute("href", "/legal/terms/?lang=am");
    expect(privacy).toHaveAttribute("href", "/legal/privacy/?lang=am");
    expect(privacy).toHaveAttribute("aria-current", "page");
    expect(terms).not.toHaveAttribute("aria-current");
    expect(terms).toHaveAttribute("data-replace");
  });

  it("the switch without ?lang links the bare pages", async () => {
    await open("terms", "", "am");
    const nav = screen.getByRole("navigation", { name: "ደንቦችና ግላዊነት" });
    expect(within(nav).getByRole("link", { name: "ግላዊነት" })).toHaveAttribute(
      "href",
      "/legal/privacy/",
    );
    expect(within(nav).getByRole("link", { name: "ደንቦች" })).toHaveAttribute("aria-current", "page");
  });

  it("the Telegram card: /config's Telegram chat, in a new tab, once /config has answered", async () => {
    await open("terms", "");
    const card = await screen.findByRole("link", { name: /Questions\? We're on Telegram\./ });
    expect(card).toHaveAttribute("href", "https://t.me/drop_support_placeholder");
    expect(card).toHaveAttribute("target", "_blank");
    expect(card).toHaveAttribute("rel", "noopener noreferrer");
    expect(card).toHaveTextContent("Chat with us");
  });

  it.each([null, "https://example.com/chat", "http://t.me/drop"])(
    "no Telegram card without an https Telegram link (%s)",
    async (url) => {
      mock.db.config.support.chatUrl = url;
      const app = await open("terms", "");
      // `/config` has answered (before it, no card is drawn either; quality review Q1). Then the page re-renders: the
      // query tells its observers in a 0 ms task (TanStack's notifyManager), queued before this one, so this one runs
      // after it, every time.
      await vi.waitFor(() =>
        expect(app.client.getQueryState(queryKeys.config)?.status).toBe("success"),
      );
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      expect(document.querySelector("[data-telegram]")).toBeNull();
    },
  );
});
