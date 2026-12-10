// The wallet's own line icons (F105; the boards' strokes), kept in the feature: icons added to the kit land on every
// route (the route-gate lessons).
const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** The eye ("Hide balance"); struck through while the balance is hidden. */
export function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" {...STROKE}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="M3 3l18 18" /> : null}
    </svg>
  );
}

/** The History pill's list. */
export function ListIcon() {
  return (
    <svg aria-hidden="true" width={16} height={16} viewBox="0 0 24 24" {...STROKE}>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}
