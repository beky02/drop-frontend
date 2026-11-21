import { cx } from "../cx";

/** A bidder's initial in a circle (feed and leader rows): decorative, the handle next to it is the name. */
export function Avatar({ handle, size = "md" }: { handle: string; size?: "md" | "lg" }) {
  const initial = Array.from(handle.trim())[0]?.toLocaleUpperCase() ?? "";
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid shrink-0 place-items-center rounded-full bg-surface font-bold text-indigo",
        size === "lg" ? "size-10 text-body" : "size-8 text-small",
      )}
    >
      {initial}
    </span>
  );
}
