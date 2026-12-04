// @drop/core-ts — the backend's pure rules (drop-backend app/core), proven against contracts/golden (F02a).
// Integer ms and santim only; callers pass `now`. See README.md.
export {
  agoParts,
  countdownParts,
  elapsedMs,
  formatCountdown,
  newDeadline,
  nextPhaseAt,
  phaseIndex,
  remainingMs,
  resetSeconds,
  serverNowMs,
  type Phase,
  type PhaseKind,
  type RunningClock,
} from "./clock";
export {
  LADDER_RULES,
  cumulativeSpend,
  feeFor,
  maxSpend,
  nextFee,
  validateLadder,
  type LadderCheck,
} from "./fees";
export { limitCheck, type LimitCheck, type LimitInput } from "./limits";
export { toEthiopian, type CalendarDate } from "./ethiopian-date";
export { formatEtb, type MoneyLocale } from "./money";
export { maskMsisdn, maskOwnMsisdn, normalizeMsisdn } from "./phone";
