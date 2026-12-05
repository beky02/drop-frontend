// @drop/ui/kit — the V2 kit (F24a; docs/handoff/05-design-system.md §4). Its own entry beside `@drop/ui`, which keeps
// only what code behind a flag and the unrouted V1 Detail still use (F36; one entry once those move to the kit). Props
// in, no data: amounts arrive in santim; every string is `common`'s or a prop. One named export per component.

// Chrome
export { AppHeader, type AppHeaderProps, type GuestHeader } from "./app-header/AppHeader";
export { BackBar, type BackBarProps } from "./back-bar/BackBar";
export {
  BOTTOM_NAV_SPACE,
  BottomNav,
  type BottomNavProps,
  type NavTab,
} from "./bottom-nav/BottomNav";
export { WalletChip, type WalletChipProps } from "./wallet-chip/WalletChip";

// Actions
export { Button, type ButtonProps, type ButtonVariant } from "./button/Button";
export {
  STICKY_ACTION_BAR_SPACE,
  StickyActionBar,
  type StickyActionBarProps,
} from "./sticky-action-bar/StickyActionBar";

// Drops (they display the time they're given: the screens pass `remainingMs` from the server-offset clock)
export { ClockPanel } from "./clock-panel/ClockPanel";
export { CountdownBoxes } from "./countdown-boxes/CountdownBoxes";
export { CounterBoxes } from "./counter-boxes/CounterBoxes";
export { DropCard } from "./drop-card/DropCard";
export { MiniDropCard } from "./mini-drop-card/MiniDropCard";
export { PhaseLabel, isFinalPhase, type PhaseKind } from "./phase-label/PhaseLabel";
export { PrizeCard } from "./prize-card/PrizeCard";
export { StatusPill, type StatusKind } from "./status-pill/StatusPill";

// Feedback
export { Banner, type BannerAction, type BannerTone } from "./banner/Banner";
export { EmptyState } from "./empty-state/EmptyState";
export { Sheet } from "./sheet/Sheet";
export { Skeleton } from "./skeleton/Skeleton";
export { Toast, type ToastProps, type ToastTone } from "./toast/Toast";
export { ToastHost, type ToastItem } from "./toast/ToastHost";

// Lists, people, fields
export { AVATAR_PALETTE, Avatar, avatarColour, avatarInitial } from "./avatar/Avatar";
export { ChecklistCard, type ChecklistRow } from "./checklist-card/ChecklistCard";
export { FilterChips, type FilterChipOption } from "./filter-chips/FilterChips";
export { MaskedPhone } from "./masked-phone/MaskedPhone";
export { PhoneField } from "./phone-field/PhoneField";
export { RowGroup } from "./row-link/RowGroup";
export { RowLink } from "./row-link/RowLink";
export { SearchField } from "./search-field/SearchField";
export { SupportRow } from "./support-row/SupportRow";
export { TextField } from "./text-field/TextField";

// Links: the one shape every kit link takes (`next/link` fits)
export { PlainLink, type KitLink, type KitLinkProps } from "./link";

// Icons the V1 set lacks
export {
  ArrowRightIcon,
  CloseIcon,
  CopyIcon,
  GlobeIcon,
  HelpIcon,
  HomeIcon,
  KeyOffIcon,
  ListIcon,
  PlayIcon,
  SearchIcon,
  SparkleIcon,
  TrophyIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
} from "./icons";
export { safePhoto } from "../photo";
export { Photo } from "../product-photo/Photo";
