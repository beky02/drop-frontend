// The "Delivered" pill on a winner's card (F50; contract 0.13.30, request 022's B: "DELIVERED only"): shown when the
// server says the prize was handed over (`deliveryStatus` DELIVERED), nothing otherwise. There is never a "Delivery
// booked": it would tell everyone a valuable prize is about to change hands. An API before 0.13.30 sends no field, so
// no pill. The boards' pill (V2Home, V2Winners): 26 px, a full pill, 12 px bold, green; it never shrinks.
import type { Schemas } from "@drop/api";

export function DeliveredPill({
  winner,
  label,
  className = "",
}: {
  winner: Schemas["Winner"];
  /** The approved word ("Delivered"), from the page's own namespace. */
  label: string;
  className?: string;
}) {
  // Required since 0.13.30, but an API before it answers without it (the deploy order; retires with it).
  if ((winner as Partial<Schemas["Winner"]>).deliveryStatus !== "DELIVERED") return null;
  return (
    <span
      data-delivered
      className={`inline-flex h-6.5 shrink-0 items-center rounded-pill bg-green-tint px-2.5 text-micro font-bold whitespace-nowrap text-green-text ${className}`}
    >
      {label}
    </span>
  );
}
