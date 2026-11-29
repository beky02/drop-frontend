"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { cx } from "../cx";

// design-spec §3 Chip: tag (yellow) · amount chips (selected = indigo 2 px border);
// no free-bids chip (paid bids only, §8.7). Amounts arrive in santim and are formatted here, at render (rule 3).

const CHIP = "inline-flex items-center gap-1.5 rounded-md font-bold";

/** The one yellow tag, "Winner takes it home" (design-spec §2: `--c-tag` is for this tag only). */
export function TagChip() {
  const t = useT("detail");
  return (
    <span className={cx(CHIP, "bg-yellow-strong px-2.5 py-1 text-caption text-indigo")}>
      {t("tag")}
    </span>
  );
}

type AmountChipsProps = {
  /** What the amounts are for — names the group ("Top up with telebirr"). */
  label: string;
  /** The amounts offered, in santim (the caller's; nothing in packages/ui holds an amount). */
  amountsSantim: readonly number[];
  /** The chosen amount, or `null`. */
  value: number | null;
  onChange: (amountSantim: number) => void;
  /** While a top-up is in flight: the chosen amount stays (it is what the busy button charges); taps do nothing. */
  disabled?: boolean;
};

/** One chip per amount; the chosen one is pressed and has the indigo 2 px border. */
export function AmountChips({
  label,
  amountsSantim,
  value,
  onChange,
  disabled = false,
}: AmountChipsProps) {
  const etb = useFormatEtb();
  // Four chips share one row only while it has room for them (18 rem, so it follows the phone's font scale) and sit
  // 2 × 2 otherwise: at 1.3× four would overflow 360 px (F03a design D5). Three always fit.
  const layout =
    amountsSantim.length > 3 ? "grid grid-cols-2 gap-2 @min-[18rem]:grid-cols-4" : "flex gap-2";
  return (
    <div className="@container">
      <div role="group" aria-label={label} className={layout}>
        {amountsSantim.map((amount) => {
          const chosen = amount === value;
          return (
            <button
              key={amount}
              type="button"
              aria-pressed={chosen}
              aria-disabled={disabled || undefined}
              onClick={() => {
                if (!disabled) onChange(amount);
              }}
              className={cx(
                "min-h-12 flex-1 rounded-md border-2 bg-white px-1 text-v2-para font-bold whitespace-nowrap text-indigo",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
                chosen ? "border-indigo" : "border-line",
                disabled && !chosen && "text-text-3",
              )}
            >
              {etb(amount)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
