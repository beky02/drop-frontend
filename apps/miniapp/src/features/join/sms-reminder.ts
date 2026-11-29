// The T−15 reminder (contract 0.13.21, B22c): one SMS 15 minutes before a drop's start, to the players registered then
// whose `smsReminders` is on; a later join gets no SMS and no DROP_STARTING notice. So "We'll text you 15 minutes before"
// (You're in) and Detail's "· we'll remind you" show only while the start is more than 15 minutes from the server's now.
/** How long before the start the reminder goes out. */
export const SMS_REMINDER_LEAD_MS = 15 * 60_000;

/**
 * Whether a join now still gets the reminder: alerts on and the start more than 15 minutes from the server's now
 * (`serverNowMs`, core-ts; null while the clock isn't known: no promise yet).
 */
export function remindsBeforeStart(
  smsReminders: boolean,
  startAt: string,
  serverNowMs: number | null,
): boolean {
  if (!smsReminders || serverNowMs === null) return false;
  return Date.parse(startAt) - serverNowMs > SMS_REMINDER_LEAD_MS;
}
