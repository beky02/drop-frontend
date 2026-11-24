// @drop/ui — the design system (design-spec §2–§3): tokens (tokens.css via styles.css) and presentational
// components. Props in, no data: amounts arrive in santim and are formatted at render. See README.md.
export { ACTION_BAR_SPACE, ActionBar } from "./action-bar/ActionBar";
export { Banner, PHASE_BANNER_MS } from "./banner/Banner";
export { BidButton, type BidButtonProps } from "./bid-button/BidButton";
export {
  BOTTOM_NAV_SPACE,
  BottomNav,
  type NavItem,
  type NavLinkProps,
} from "./bottom-nav/BottomNav";
export { Button, TAP_LATCH_MS, buttonClass, type ButtonProps } from "./button/Button";
export { Checkbox } from "./checkbox/Checkbox";
export { AmountChips, BalanceChip, FreeBidsChip, TagChip } from "./chip/Chip";
export { ClockCapsule, FINAL_MS, type ClockCapsuleProps } from "./clock-capsule/ClockCapsule";
export { Confetti } from "./confetti/Confetti";
export { DropCard, type CardLinkProps } from "./drop-card/DropCard";
export { FeeTable } from "./fee-table/FeeTable";
export { FeedRow, type FeedRowProps } from "./feed-row/FeedRow";
export { LeaderRow, type LeaderRowProps } from "./feed-row/LeaderRow";
export { haptic, type Haptic } from "./haptics";
export { NO_TIME, useNow } from "./hooks/use-now";
export { REDUCED_MOTION, useReducedMotion } from "./hooks/use-reduced-motion";
export {
  AlertIcon,
  ArrowUpIcon,
  BellIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  DropsIcon,
  InfoIcon,
  LockIcon,
  PauseIcon,
  PhoneMissedIcon,
  PlusIcon,
  RefreshIcon,
  SettingsIcon,
  ShareIcon,
  Spinner,
  TicketIcon,
  WalletIcon,
  WifiOffIcon,
} from "./icons";
export { LedgerRow } from "./ledger-row/LedgerRow";
export { LimitBar } from "./limit-bar/LimitBar";
export { PhaseBadge, type PhaseBadgeProps } from "./phase/PhaseBadge";
export { PhaseBar, type PhaseBarProps } from "./phase/PhaseBar";
export { ProductPhoto } from "./product-photo/ProductPhoto";
export { ProductRow } from "./product-row/ProductRow";
export { noBreak } from "./no-break";
export { shownMask } from "./phone-mask";
export { Sheet, SheetRows } from "./sheet/Sheet";
export { SettingsRow, type RowLinkProps } from "./settings-row/SettingsRow";
export { SpendBar, type SpendBarProps } from "./spend-bar/SpendBar";
export { StartCountdown, type StartCountdownProps } from "./start-countdown/StartCountdown";
export { States, type StatesProps } from "./states/States";
export { ANNOUNCE_MS, StatusLine, type StatusLineProps } from "./status-line/StatusLine";
export { Stepper } from "./stepper/Stepper";
export { Switch } from "./switch/Switch";
export { Tabs, type TabItem } from "./tabs/Tabs";
export { Toast, ToastSlot } from "./toast/Toast";
export { ToggleGroup, type ToggleOption } from "./toggle-group/ToggleGroup";
export { WinnerRow } from "./winner-row/WinnerRow";
