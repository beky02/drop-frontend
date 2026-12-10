// The practice boards' own drawings (F110; row 13 and Desktop row 7), kept in this feature (F77: not the shared kit):
// line icons on the kit's grid and stroke, and the practice round's phone illustration. All decorative.
import { lineIcon } from "@drop/ui/kit";

/** The boards' back arrow (← in the step bar and the room's header). */
export const ArrowLeftIcon = /*#__PURE__*/ lineIcon(
  "ArrowLeftIcon",
  <path d="M19 12H5M11 6l-6 6 6 6" />,
);

/** The scripted rounds' "3 people bid". */
export const PeopleIcon = /*#__PURE__*/ lineIcon(
  "PeopleIcon",
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5.5 5.5 0 0 1 3.5 6" />
  </>,
);

/** The winner's crown on the watch step's last line. */
export const CrownIcon = /*#__PURE__*/ lineIcon(
  "CrownIcon",
  <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />,
);

/** The hand on the practice bid button. */
export const HandIcon = /*#__PURE__*/ lineIcon(
  "HandIcon",
  <>
    <path d="M9 11V5a2 2 0 0 1 4 0v6" />
    <path d="M13 9a2 2 0 0 1 4 0v3" />
    <path d="M17 11a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2" />
  </>,
);

/** The practice round's thumbnail: the boards' phone (their `art('phone')`), on the stage tile around it. */
export function PhoneArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" focusable="false" className={className}>
      <rect x="104" y="18" width="62" height="126" rx="12" fill="#B9CCDA" />
      <rect x="112" y="28" width="22" height="34" rx="8" fill="#1B1A3A" />
      <circle cx="123" cy="38" r="5" fill="#4A4970" />
      <circle cx="123" cy="53" r="5" fill="#4A4970" />
      <rect x="44" y="10" width="64" height="134" rx="12" fill="#1B1A3A" />
      <rect x="48" y="14" width="56" height="126" rx="9" fill="#4C6FFF" />
      <path
        d="M48 96 C 66 76, 86 116, 104 90 V131 a9 9 0 0 1 -9 9 H57 a9 9 0 0 1 -9 -9z"
        fill="#9DB4FF"
      />
      <path
        d="M48 112 C 70 98, 84 128, 104 110 V131 a9 9 0 0 1 -9 9 H57 a9 9 0 0 1 -9 -9z"
        fill="#C7D3FF"
      />
      <circle cx="76" cy="20" r="2" fill="#1B1A3A" />
    </svg>
  );
}
