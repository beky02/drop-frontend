/**
 * `placed`: the server accepted your bid · `outbid`: someone bid above you (design-spec §3, TDD §9) · `phase`: the drop
 * entered its Final or Last call phase (03-flows §6, F28b).
 */
export type Haptic = "placed" | "outbid" | "phase";

/** One short pulse, or two (the design gives no durations: report.md › Deviations). */
const PATTERN: Record<Haptic, number | number[]> = {
  placed: 30,
  outbid: [30, 80, 30],
  phase: 60,
};

/**
 * A haptic for a live-room event, only where the phone can vibrate (`navigator.vibrate`; iOS and desktops have
 * none). Call it on the server's answer — the `201`, the `you` event that says you were outbid — never on the tap.
 * Never throws: a WebView that refuses (no user gesture yet) leaves the bid as it was.
 */
export function haptic(kind: Haptic): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(PATTERN[kind]);
  } catch {
    // Haptics are a nicety: nothing to recover.
  }
}
