// Whether the simulated drop owns the fake live server's Galaxy A17 in this tab (F06h plan D1): the mock's start
// (src/lib/mocks.ts) asks on every load and runs ./boot only when on; "Run a drop" (./panel) turns it on.

/** `sessionStorage["drop.mocks.sim"] = "on"`: set by "Run a drop"; until then, on only under `next dev`. */
export const SIM_FLAG_KEY = "drop.mocks.sim";

const session = (): Storage | undefined => {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
};

/** On once a simulated drop ran in this tab, or by default under `next dev` (`pnpm dev`); never throws. */
export function simFlagOn(
  storage: Storage | undefined = session(),
  dev = process.env.NODE_ENV === "development",
): boolean {
  try {
    if (storage?.getItem(SIM_FLAG_KEY) === "on") return true;
  } catch {
    // Blocked site data: the default below.
  }
  return dev;
}

/** "Run a drop" turns it on for the tab's next loads. */
export function setSimFlag(storage: Storage | undefined = session()): void {
  try {
    storage?.setItem(SIM_FLAG_KEY, "on");
  } catch {
    // Blocked site data: a reload then keeps the fake server's last reply (F06g's behaviour).
  }
}

/**
 * e2e only: `sessionStorage["drop.mocks.sim.random"] = "0.1"` fixes the bots' randomness (0 ≤ r < 1), so a test can
 * know who bids last (F06h review Q1: the user wins by bidding in the final phase, where the bots give up).
 */
export const SIM_RANDOM_KEY = "drop.mocks.sim.random";

/** The bots' randomness for this tab: fixed by SIM_RANDOM_KEY, else Math.random; never throws. */
export function simRandom(storage: Storage | undefined = session()): () => number {
  try {
    const raw = storage?.getItem(SIM_RANDOM_KEY);
    const fixed = raw == null || raw === "" ? NaN : Number(raw);
    if (fixed >= 0 && fixed < 1) return () => fixed;
  } catch {
    // Blocked site data: random bots.
  }
  return Math.random;
}

/**
 * e2e only: `sessionStorage["drop.mocks.sim.short"] = "on"` runs the fast drop as `SIM_SHORT` (F66b item 8: the
 * acceptance journey walks every phase in about 70 s instead of 140 s of a loaded Mac's real time).
 */
export const SIM_SHORT_KEY = "drop.mocks.sim.short";

/** Whether this tab's fast drop is e2e's short one; never throws. */
export function simShort(storage: Storage | undefined = session()): boolean {
  try {
    return storage?.getItem(SIM_SHORT_KEY) === "on";
  } catch {
    return false; // blocked site data: the fast drop as users see it
  }
}
