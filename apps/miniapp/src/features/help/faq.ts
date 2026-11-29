// I5's common questions (F6Help, F34c): the board's five and "Lost your phone?", in this order (`help.q.N`, `help.a.N`).

/** The questions' indexes in `help.q` / `help.a`. */
export const FAQ = [0, 1, 2, 3, 4, 5] as const;
export type FaqIndex = (typeof FAQ)[number];

/** The answer with the default drop's amounts (`{entry}`, `{max}` from `/config`). */
export const FEES_ANSWER: FaqIndex = 0;
/** "Lost your phone?": its answer opens the report with "My account". */
export const LOST_PHONE: FaqIndex = 5;

const normal = (text: string) => text.toLocaleLowerCase().replace(/\s+/g, " ").trim();

/** Whether a question shows for the search: every word typed is in its question or answer (any case). */
export function matchesQuery(query: string, ...texts: string[]): boolean {
  const words = normal(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normal(texts.join(" "));
  return words.every((word) => haystack.includes(word));
}
