import { cx } from "../../cx";

type SkeletonProps = {
  /** A drop card (stage + two lines), a list row (icon tile + two lines) or one text line. */
  variant?: "card" | "row" | "line";
  /** How many to stack (a list of rows). */
  count?: number;
  /** Sizing for the block (a line's width, `w-1/2`). */
  className?: string;
};

const BLOCK = "bg-line-soft";

function Shape({ variant, className }: { variant: "card" | "row" | "line"; className?: string }) {
  if (variant === "card")
    return (
      <div className={cx("rounded-v2-card bg-white p-s-5 shadow-card", className)}>
        <div className={cx(BLOCK, "h-40 rounded-md")} />
        <div className={cx(BLOCK, "mt-s-5 h-5 w-2/3 rounded-xs")} />
        <div className={cx(BLOCK, "mt-s-3 h-4 w-1/2 rounded-xs")} />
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
