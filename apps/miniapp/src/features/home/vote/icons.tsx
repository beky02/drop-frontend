// The vote's own icons (F81): the ballot box in the section's tile, the tick before "You voted for" and the row's
// spinner. Plain SVGs, the feature's own: importing the kit's or V1's icon modules into this lazy chunk regrouped the
// chunks every route loads first (about +0.4 kB on each, over the 290 kB gate; F77's lesson), so they are drawn here.
const LINE = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

export function BallotIcon() {
  return (
    <svg {...LINE} className="size-5 shrink-0">
      <path d="M9 11V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6" />
      <path d="M5 13a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
      <path d="M5 15h14" />
    </svg>
  );
}

export function TickIcon() {
  return (
    <svg {...LINE} className="size-4 shrink-0">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

/** Turns while the vote waits for the server; still (but shown) under reduced motion (as V1's Spinner). */
export function VoteSpinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="relative size-5 shrink-0 text-indigo motion-safe:animate-spin"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity={0.25} strokeWidth={3} />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
