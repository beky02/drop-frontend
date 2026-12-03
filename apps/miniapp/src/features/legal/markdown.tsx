// The legal drafts' markdown (F61): exactly the parts the owner's files use — headings, paragraphs, the `>` banner,
// `-` and `1.` lists, a `|` table, `**bold**` and `` `code` `` — rendered as React text. HTML comments (the drafts'
// sources) are dropped, never shown, and nothing from the text is ever injected as HTML. The words are never changed.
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
function Inline({ text }: { text: string }) {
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
        <code key={match.index} className="font-mono text-[0.95em]">
          {match[2]}
        </code>
      ),
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

/** The drafts' blocks, styled for reading at 360 px. */
export function LegalText({ blocks }: { blocks: LegalBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.kind) {
          case "heading": {
            const Tag = block.level === 1 ? "h2" : "h3"; // the page's h1 is its bar's title
            return (
              <Tag
                key={index}
                className={
                  block.level === 1 ? "mt-s-7 text-h2 text-text" : "mt-s-6 text-h3 text-text"
                }
              >
                <Inline text={block.text} />
              </Tag>
            );
          }
          case "paragraph":
            return (
              <p key={index} className="mt-s-4 text-v2-para text-text-2">
                <Inline text={block.text} />
              </p>
            );
          case "quote":
            return (
              <div
                key={index}
                role="note"
                className="mt-s-5 rounded-v2-card bg-amber-tint px-s-6 py-s-5 text-body-s text-amber-text"
              >
                {block.paragraphs.map((paragraph, at) => (
                  <p key={at} className={at === 0 ? undefined : "mt-s-3"}>
                    <Inline text={paragraph} />
                  </p>
                ))}
              </div>
            );
          case "list": {
            const List = block.ordered ? "ol" : "ul";
            return (
              <List
                key={index}
                className={`mt-s-4 flex flex-col gap-s-2 ps-s-6 text-v2-para text-text-2 ${block.ordered ? "list-decimal" : "list-disc"}`}
              >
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
              <div key={index} className="mt-s-4 overflow-x-auto">
                <table className="text-body-s text-text-2">
                  <thead>
                    <tr>
                      {block.head.map((cell, at) => (
                        <th
                          key={at}
                          scope="col"
                          className="border border-line px-s-2 py-s-1 text-start align-top"
                        >
                          <Inline text={cell} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, at) => (
                      <tr key={at}>
                        {row.map((cell, c) => (
                          <td key={c} className="border border-line px-s-2 py-s-1 align-top">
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
