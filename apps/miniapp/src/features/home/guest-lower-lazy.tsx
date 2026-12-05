"use client";

// The guest Home's last parts (F77): the final card and the footer, their own chunk, loaded as Home renders. They sit
// under the cards and the winners, past the first screen at 360 × 800, so the route's first load (the 290 kB gate)
// carries only what shows first. Only parts no other page loads go lazy here: a lazy chunk sharing a module with
// another route's first load makes the bundler split that route's chunks (the winners' avatar and mask did, with the
// live room's).
import { lazy } from "react";
import { LazyPart } from "./lazy-part";
import type { FinalCardProps } from "./final-card";

const GuestLowerParts = lazy(() =>
  import("./guest-lower").then((module) => ({ default: module.GuestLower })),
);

/** The guest's final card and footer, once their chunk is in. */
export function LazyGuestLower(props: FinalCardProps) {
  return (
    <LazyPart>
      <GuestLowerParts {...props} />
    </LazyPart>
  );
}
