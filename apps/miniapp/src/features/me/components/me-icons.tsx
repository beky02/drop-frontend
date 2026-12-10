// The Me board's line icons (24 grid, stroke 2, round caps; boards.md §1.3): the kit has none of these. Decorative:
// every icon sits beside its row's or button's own text.
import type { ReactNode } from "react";

function Line({ size = 18, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

type IconProps = { size?: number };

export const TicketIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
    <path d="M14 7v10" strokeDasharray="2 2.5" />
  </Line>
);
export const TrophyIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
    <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
    <path d="M12 13v4M8 21h8M9 17h6" />
  </Line>
);
export const BellIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </Line>
);
export const WalletIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M3 7a2 2 0 0 1 2-2h13v4" />
    <path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z" />
    <circle cx="16" cy="14.5" r="1.2" />
  </Line>
);
export const ReceiptIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6" />
  </Line>
);
export const ShieldIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </Line>
);
export const ClockIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Line>
);
/** Take a break (the Play safe board's pause). */
export const PauseIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M9 5v14M15 5v14" />
  </Line>
);
/** Prize delivery (the Account board's van). */
export const TruckIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M3 7h11v9H3z" />
    <path d="M14 10h4l3 3v3h-7" />
    <circle cx="7" cy="17.5" r="1.6" />
    <circle cx="17" cy="17.5" r="1.6" />
  </Line>
);
export const GlobeIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" />
  </Line>
);
export const PeopleIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5.5 5.5 0 0 1 3.5 6" />
  </Line>
);
export const SpeakerIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M4 9h4l5-4v14l-5-4H4z" />
    <path d="M17 9a4 4 0 0 1 0 6" />
  </Line>
);
export const PlayIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M8 5.5v13l11-6.5z" />
  </Line>
);
export const DropIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
  </Line>
);
export const ChatIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M4 5h16v11H9l-5 4z" />
  </Line>
);
export const CheckIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M5 12l5 5 9-10" />
  </Line>
);
export const ArrowUpIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Line>
);
export const ChevronIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M9 6l6 6-6 6" />
  </Line>
);
/** The profile card's ✎ (V2Me's edit button) and the rename sheet's thumbnail (F30c). */
export const PencilIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
  </Line>
);

export const LogOutIcon = ({ size }: IconProps) => (
  <Line size={size}>
    <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
  </Line>
);
