"use client";

// The parts a business kit shows wherever Home draws one (F83; FRONTEND §5.3, §3.1 slide 4 and the mix's strip): the
// Business kit tag, the item chips ("2 × Smart TV": the contract's own form, an item name has no plural in one
// language), the items in one line, and the icons. Only the kits row's and the hero's chunks load them.
import type { Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { lineIcon } from "@drop/ui/kit";
import { kitItems } from "./kinds";

type Drop = Schemas["DropSummary"];

export const BriefcaseIcon = /*#__PURE__*/ lineIcon(
  "BriefcaseIcon",
  <>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
  </>,
);
export const ShieldIcon = /*#__PURE__*/ lineIcon(
  "ShieldIcon",
  <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5" />,
);
export const CalendarIcon = /*#__PURE__*/ lineIcon(
  "CalendarIcon",
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </>,
);

/** "Business kit" with the briefcase, mint tint (FRONTEND §1's kit green). */
export function KitTag() {
  const t = useT("home");
  return (
    <span className="inline-flex h-6 items-center gap-s-1 rounded-pill bg-mint-soft px-s-3 text-micro font-bold text-link">
      <BriefcaseIcon className="size-3.5" />
      {t("kits.tag")}
    </span>
  );
}

const NAME = "\u0001";

/**
 * One item as a kit lists it: "2 × Smart TV" (plain text, never a link: the contract). One item never splits across
 * lines ("2 × PS5"; design review D6). `wrapName`: on a card too narrow for a long name, the name may wrap between its
 * words, and the count stays with its first word ("1 × Fruit / display fridge").
 */
export function useItemLabel(wrapName = false): (item: Schemas["KitItem"]) => string {
  const t = useT("home");
  return (item) =>
    noBreak(t("kits.item", { qty: item.qty, name: NAME })).replace(
      NAME,
      wrapName ? item.name : noBreak(item.name),
    );
}

/**
 * The kit's items as chips that wrap: grey with a line on the big card, white on the hero's mint card (the board).
 * `narrow`: a Drops tile, half the screen wide, where a long item wraps inside its chip instead of running out.
 */
export function ItemChips({
  drop,
  onMint = false,
  narrow = false,
}: {
  drop: Drop;
  onMint?: boolean;
  narrow?: boolean;
}) {
  const label = useItemLabel(narrow);
  const items = kitItems(drop);
  if (items.length === 0) return null;
  return (
    <ul className={`flex flex-wrap ${narrow ? "mt-s-2 gap-s-1" : "mt-s-3 gap-s-2"}`}>
      {items.map((item, index) => (
        <li
          key={`${index}-${item.name}`}
          className={`inline-flex items-center px-s-3 text-micro font-semibold text-text ${
            narrow ? "min-h-6.5 max-w-full rounded-box py-0.5" : "h-6.5 rounded-pill"
          } ${onMint ? "bg-white" : "bg-paper inset-shadow-ring-1"}`}
        >
          {label(item)}
        </li>
      ))}
    </ul>
  );
}

/** The first `count` items in one line ("2 × Smart TV + 2 × PS5"), for the mix slide's strip. */
export function useItemsLine(drop: Drop, count = 2): string {
  const label = useItemLabel();
  return kitItems(drop).slice(0, count).map(label).join(" + ");
}
