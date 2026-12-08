/**
 * How the desktop page lays out its big cards (F94 plan D9, the handover's "uneven counts"): Live now and Tonight side
 * by side while each has at most one card (`paired`: one section empty, the other takes the left column); more cards in
 * either, each section its own row of two columns (`stacked`).
 */
export type BigRows = "paired" | "stacked";

export function bigRows(live: number, today: number): BigRows {
  return live <= 1 && today <= 1 ? "paired" : "stacked";
}
