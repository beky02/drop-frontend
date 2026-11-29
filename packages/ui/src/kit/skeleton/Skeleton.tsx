import { cx } from "../../cx";

type SkeletonProps = {
  /** A drop card (photo + two lines), a list row (icon tile + two lines) or one text line. */
  variant?: "card" | "row" | "line";
  /** How many to stack (a list of rows). */
  count?: number;
  /** Sizing for the block (a line's width, `w-1/2`). */
  className?: string;
};

const BLOCK = "bg-line-soft";

function Shape({ variant, className }: { variant: "card" | "row" | "line"; className?: string }) {
  // The States board's G1 card (F39; the only skeleton a board draws): a 112 px photo well, then two round bars.
  if (variant === "card")
    return (
      <div className={cx("overflow-hidden rounded-v2-btn bg-white", className)}>
        <div className="h-28 bg-line" />
        <div className="flex flex-col gap-2 p-3">
          <div className="h-3.5 w-3/5 rounded-full bg-line" />
          <div className={cx(BLOCK, "h-3 w-4/5 rounded-full")} />
        </div>
      </div>
    );
  if (variant === "row")
    return (
      <div className={cx("flex min-h-15 items-center gap-s-5", className)}>
        <div className={cx(BLOCK, "size-9 shrink-0 rounded-md")} />
        <div className="min-w-0 flex-1">
          <div className={cx(BLOCK, "h-4 w-2/3 rounded-xs")} />
          <div className={cx(BLOCK, "mt-s-3 h-3 w-1/3 rounded-xs")} />
        </div>
      </div>
    );
  return <div className={cx(BLOCK, "h-4 w-full rounded-xs", className)} />;
}

/**
 * Grey blocks where cards and rows will be while they load (05-design-system §4 Skeleton). Decorative and hidden from
 * screen readers: the screen says it is loading (`aria-busy` on its region, or a status line). It pulses only when
 * motion is allowed (`motion-safe:`); under reduced motion it stands still.
 */
export function Skeleton({ variant = "line", count = 1, className }: SkeletonProps) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-s-5 motion-safe:animate-pulse">
      {Array.from({ length: Math.max(1, count) }, (_, i) => (
        <Shape key={i} variant={variant} className={className} />
      ))}
    </div>
  );
}
