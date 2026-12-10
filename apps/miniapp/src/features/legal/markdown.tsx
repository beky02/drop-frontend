// The legal drafts' markdown (F61): exactly the parts the owner's files use — headings, paragraphs, the `>` banner,
// `-` and `1.` lists, a `|` table, `**bold**` and `` `code` `` — rendered as React text. HTML comments (the drafts'
// sources) are dropped, never shown, and nothing from the text is ever injected as HTML. The words are never changed.
// F111: the blocks split into the preface (the banner, the title, the version line) and the numbered `## N. Title`
// sections the owner's boards draw in one card; each layout styles them through its own CSS module.
import type { ReactNode } from "react";

export type LegalBlock =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "quote"; paragraphs: string[] }
  | { kind: "list"; ordered: boolean; items: ListItem[] }
  | { kind: "table"; head: string[]; rows: string[][] };

/** A list item; an ordered one keeps the source's own number (a list may start at 6, or skip one). */
export type ListItem = { text: string; n?: number };

const COMMENT = /<!--[\s\S]*?-->/g;
const HEADING = /^(#{1,3})\s+(.*)$/;
const BULLET = /^[-*]\s+(.*)$/;
const NUMBERED = /^(\d+)\.\s+(.*)$/;
/** A line that starts another block: it ends a list even without a blank line before it. */
const startsBlock = (line: string) =>
  HEADING.test(line) || line.startsWith(">") || line.trim().startsWith("|");
const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
const isRule = (line: string) => /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$/.test(line.trim());

/** The markdown without its HTML comments (the drafts' sources): the page is built with them gone, source included. */
export const withoutComments = (markdown: string) => markdown.replace(COMMENT, "");

/** The drafts' markdown as blocks, its comments dropped. */
export function parseLegal(markdown: string): LegalBlock[] {
  const lines = withoutComments(markdown).split(/\r?\n/);
  const blocks: LegalBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (line.trim() === "") {
      i += 1;
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({
        kind: "heading",
        level: heading[1]!.length as 1 | 2 | 3,
        text: heading[2]!.trim(),
      });
      i += 1;
      continue;
    }
    if (line.startsWith(">")) {
      const paragraphs: string[] = [];
      let current: string[] = [];
      while (i < lines.length && lines[i]!.startsWith(">")) {
        const text = lines[i]!.replace(/^>\s?/, "");
        if (text.trim() === "") {
          if (current.length) paragraphs.push(current.join(" "));
          current = [];
        } else current.push(text.trim());
        i += 1;
      }
      if (current.length) paragraphs.push(current.join(" "));
      blocks.push({ kind: "quote", paragraphs });
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        if (!isRule(lines[i]!)) rows.push(cells(lines[i]!));
        i += 1;
      }
      blocks.push({ kind: "table", head: rows[0] ?? [], rows: rows.slice(1) });
      continue;
    }
    const ordered = NUMBERED.test(line);
    if (ordered || BULLET.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length && lines[i]!.trim() !== "" && !startsBlock(lines[i]!)) {
        const numbered = ordered ? NUMBERED.exec(lines[i]!) : null;
        const bullet = ordered ? null : BULLET.exec(lines[i]!);
        if (numbered) items.push({ text: numbered[2]!.trim(), n: Number(numbered[1]) });
        else if (bullet) items.push({ text: bullet[1]!.trim() });
        else items[items.length - 1]!.text += ` ${lines[i]!.trim()}`; // a wrapped item (the first line is an item)
        i += 1;
      }
      blocks.push({ kind: "list", ordered, items });
      continue;
    }
    const text: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== "" &&
      !HEADING.test(lines[i]!) &&
      !lines[i]!.startsWith(">") &&
      !lines[i]!.trim().startsWith("|") &&
      !BULLET.test(lines[i]!) &&
      !NUMBERED.test(lines[i]!)
    ) {
      text.push(lines[i]!.trim());
      i += 1;
    }
    blocks.push({ kind: "paragraph", text: text.join(" ") });
  }
  return blocks;
}

/** `**bold**` and `` `code` `` inside a line; everything else as it is. */
export function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*|`([^`]+)`/g;
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      match[1] !== undefined ? (
        <strong key={match.index}>
          <Inline text={match[1]} />
        </strong>
      ) : (
        <code key={match.index}>{match[2]}</code>
      ),
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** A `## N. Title` section: its number as the text writes it ("1."), its title, and its blocks. */
export type LegalSection = { n: string | null; title: string; blocks: LegalBlock[] };

/** A text split for the boards' layout: what comes before the first `##` (its preface), then its sections. */
export type LegalDocument = { preface: LegalBlock[]; sections: LegalSection[] };

const SECTION_NUMBER = /^(\d+\.)\s+(.+)$/;

/** The blocks as the preface and the sections (each `##` heading starts one; a `###` stays inside its section). */
export function splitLegal(blocks: LegalBlock[]): LegalDocument {
  const preface: LegalBlock[] = [];
  const sections: LegalSection[] = [];
  for (const block of blocks) {
    if (block.kind === "heading" && block.level === 2) {
      const numbered = SECTION_NUMBER.exec(block.text);
      sections.push(
        numbered
          ? { n: numbered[1]!, title: numbered[2]!, blocks: [] }
          : { n: null, title: block.text, blocks: [] },
      );
    } else (sections.at(-1)?.blocks ?? preface).push(block);
  }
  return { preface, sections };
}

const LAST_UPDATED = /Last updated:\s*([^·]+?)\s*(?:·|$)/;

/**
 * The preface's "Last updated:" date, for the boards' line under the intro (F111 scope 3), or null: none, or still a
 * placeholder (`[OWNER: date]`) rather than a date.
 */
export function lastUpdatedOf(preface: LegalBlock[]): string | null {
  for (const block of preface) {
    if (block.kind !== "paragraph") continue;
    const value = LAST_UPDATED.exec(block.text)?.[1];
    if (value !== undefined) return /[[\]]/.test(value) || !/\d/.test(value) ? null : value;
  }
  return null;
}

/**
 * Blocks as structure, the words unchanged. A heading is `tag` (a `###`, one level deeper); every other block is plain
 * HTML its layout's CSS module styles under the card (`note`: the banner's class).
 */
export function LegalBlocks({
  blocks,
  tag,
  classes,
}: {
  blocks: LegalBlock[];
  tag: "h2" | "h3";
  classes: { heading: string; note: string };
}) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "heading": {
            const Tag = block.level === 3 ? (tag === "h2" ? "h3" : "h4") : tag;
            return (
              <Tag key={index} className={classes.heading}>
                <Inline text={block.text} />
              </Tag>
            );
          }
          case "paragraph":
            return (
              <p key={index}>
                <Inline text={block.text} />
              </p>
            );
          case "quote":
            return (
              <div key={index} role="note" className={classes.note}>
                {block.paragraphs.map((paragraph, at) => (
                  <p key={at}>
                    <Inline text={paragraph} />
                  </p>
                ))}
              </div>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return (
              <List key={index}>
                {block.items.map((item, at) => (
                  <li key={at} value={item.n}>
                    <Inline text={item.text} />
                  </li>
                ))}
              </List>
            );
          }
          case "table":
            return (
              <div key={index} data-legal-table="">
                <table>
                  <thead>
                    <tr>
                      {block.head.map((cell, at) => (
                        <th key={at} scope="col">
                          <Inline text={cell} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, at) => (
                      <tr key={at}>
                        {row.map((cell, c) => (
                          <td key={c}>
                            <Inline text={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default: {
            const unknown: never = block; // a new block kind fails the typecheck here
            return unknown;
          }
        }
      })}
    </>
  );
}
