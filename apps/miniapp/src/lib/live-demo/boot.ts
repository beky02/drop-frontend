// The reload alignment (F06h plan D1): after a reload the browser mock is back to its fixtures and the simulated
// drop's timers are gone, but the fake live server still holds its last reply (a closed drop, a scheduled one…). On
// the page's load, before the mock answers any request (so before the socket's ticket), the fake server is told the
// drop as the fresh mock holds it: `reset`, then the reply every `sub` gets. So the room never meets a state the mock
// disagrees with (no bounce between the room and the result), and a fresh fake server never leaves it on a skeleton.
// Run by src/lib/mocks.ts (itself mock-only, loaded lazily by src/lib/api.ts) when ./flag says so; never in a live
// build (DEMO_MARKER via ./demo).
import type { MockDb } from "@drop/api/mocks";
import type { MockControls } from "@drop/api/mocks/browser";
import { fakeLiveControl, type FakeLiveControl } from "./demo";
import { SIM_DROP, mockView, replyOf } from "./sim";

/** How long the page waits for the fake live server before it goes on without it. */
export const BOOT_TIMEOUT_MS = 2_000;

/** Tells the fake live server the drop as `db` holds it; true when it took it. Never throws, never waits long. */
export async function bootFakeLive({
  db,
  control,
  dropId = SIM_DROP,
  now = () => Date.now(),
}: {
  db: MockDb;
  control: FakeLiveControl;
  dropId?: string;
  now?: () => number;
}): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`no answer in ${BOOT_TIMEOUT_MS} ms`)),
      BOOT_TIMEOUT_MS,
    );
  });
  try {
    await Promise.race([
      (async () => {
        // Built in here: a mock it can't describe fails like a refused call, never the mock's start (review Q3).
        const messages = replyOf(db, dropId, mockView(db, dropId), now());
        await control({ do: "reset" });
        await control({ do: "reply", dropId, messages });
      })(),
      timeout,
    ]);
    return true;
  } catch (error) {
    console.warn(
      "[demo] The fake live server wasn't told the mock's drop; the live room may show its last reply:",
      error instanceof Error ? error.message : error,
    );
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** The page's mock and its fake live server scope (src/lib/mocks.ts, on load). */
export const bootPage = (mocks: MockControls) =>
  bootFakeLive({ db: mocks.db, control: fakeLiveControl(mocks.liveScope) });
