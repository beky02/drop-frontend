// The stories `/story` has approved lines for, in the row's order (F35): "how" only. "prices" is about money and waits
// on money-copy.md; "claim" waits on its copy (asked of the PM, 29 Nov). Home's row shows only these.
export const STORIES = ["how"] as const;
export type StoryId = (typeof STORIES)[number];

/** The story for `?id=`: an unknown or pending one opens "how". */
export function storyOf(id: string | null): StoryId {
  return (STORIES as readonly string[]).includes(id ?? "") ? (id as StoryId) : "how";
}
