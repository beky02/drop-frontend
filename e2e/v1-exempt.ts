// What V1 screens may still break of `checkScreen()`'s rules (the owner, 26 Nov 2026): V1 can't change before F36
// deletes it, and V2 gets every rule in full. Each entry names the V1 utility or element it covers, and matches only
// where that V1 style is what the element shows, so a V2 element inside a V1 screen is still checked. The list is
// pinned in e2e/check-screen.spec.ts: an entry is added on purpose, with its reason, and F36 deletes this file with V1.

/** A rule `checkScreen()` can exempt an element from. */
export type ExemptRule = "amharic-line-height" | "target";

export interface V1Exemption {
  rule: ExemptRule;
  /** The V1 element: `el.closest(selector)` must match. */
  selector: string;
  /** For the Amharic rules: the computed font size and line height, in px, the V1 style gives. */
  fontSize?: number;
  lineHeight?: number;
  /** Why V1 breaks the rule, and where its V2 replacement keeps it. */
  why: string;
}

export const V1_EXEMPT: readonly V1Exemption[] = [
  {
    rule: "amharic-line-height",
    selector: ".text-display",
    fontSize: 26,
    lineHeight: 34,
    why: "V1 Display 26/34 in Amharic too (styles.css, until F36); V2's H1 is 26/39 in Amharic",
  },
  {
    rule: "amharic-line-height",
    selector: ".text-title",
    fontSize: 18,
    lineHeight: 24,
    why: "V1 Title 18/24 in Amharic too (styles.css, until F36); V2's text-v2-title is 18/27 in Amharic",
  },
  {
    rule: "target",
    selector: 'a.text-body.font-bold.text-link.underline[href="/?tab=live"]',
    why: "V1 live room's not-found link, 24 px tall (features/live/live-room-screen.tsx:972; its twin at :760 has min-h-12); F23 or F28 replaces it",
  },
  {
    rule: "target",
    selector: '[data-drop-demo] > button[aria-label="Live room demo (mock mode)"]',
    why: "V1's mock-only demo tab (lib/live-demo/panel.tsx, on Home and in the room): 16 × 64 in the side gutter, the owner's call for dev tooling (F06h plan G3), never in a live build; F23 or F28 rebuilds the panel (F20e)",
  },
];
