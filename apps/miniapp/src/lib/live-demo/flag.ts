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
