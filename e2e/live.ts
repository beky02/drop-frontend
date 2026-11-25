// Playwright helpers for the live socket (F05b): a scope of its own on the fake live server (e2e/fake-live-server.ts)
// for each test, its control API, and the mock build's handle on the app's live client (`window.__dropLive`).
// F06 and F07 drive their screens the same way, minus `followDrop` (their screens follow the drop).
import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import { portsFor } from "../scripts/ports.mjs";
// Types only: the window handle's declaration and the server's control shapes; nothing runs from them here.
import type {} from "../apps/miniapp/src/lib/mocks";
import type { ControlRequest, ScopeState, ScriptName } from "./fake-live-server";
import type { DropMessage } from "../packages/live/src/drop-state";
import type { Error as ChannelError, ServerMessage } from "../packages/live/src/ws-types";

/** This checkout's fake live server (scripts/ports.mjs, F20a): the one the mock build's tickets point at. */
export const FAKE_LIVE_CONTROL = `http://127.0.0.1:${portsFor().fakeLive}`;

/**
 * This run's id (one per worker process). The fake live server beside `pnpm dev` outlives a run, so a scope named only
 * by the test would read an earlier run's connections there (F05f, F08a's flaky `live-socket` test). With it a run never
 * reads a scope of another run or of the dev session (which uses the default scope): F09, tested in live.test.ts.
 */
const RUN = Math.random().toString(36).slice(2, 8);

/** A scope name for this test in this run (the server's rule: 1–64 letters, digits, - or _). */
export const scopeFor = (testInfo: TestInfo) =>
  `r${RUN}-t${testInfo.workerIndex}-${testInfo.testId}-${testInfo.retry}`
    .replace(/[^\w-]/g, "_")
    .slice(0, 64);

/** The page's mock tickets point at this scope: call before `page.goto`. */
export async function useLiveScope(page: Page, scope: string) {
  await page.addInitScript((name) => window.sessionStorage.setItem("drop.mocks.live", name), scope);
}

type Operation = ControlRequest extends infer R ? (R extends { do: string } ? R : never) : never;
type Without<T> = T extends unknown ? Omit<T, "scope"> : never;

/** The fake live server's control API, in one scope. */
export function fakeLive(request: APIRequestContext, scope: string) {
  const control = async (operation: Without<Operation>) => {
    const response = await request.post(`${FAKE_LIVE_CONTROL}/control`, {
      data: { scope, ...operation },
    });
    if (!response.ok()) {
      throw new Error(
        `fake live server: ${operation.do} → ${response.status()} ${await response.text()}`,
      );
    }
  };
  return {
    play: (script: ScriptName, dropId: string, startedAtMs?: number) =>
      control({ do: "play", script, dropId, startedAtMs }),
    push: (...messages: ServerMessage[]) => control({ do: "push", messages }),
    /** Every `sub` of `dropId` gets these messages: the room's starting point (F06a). */
    reply: (dropId: string, messages: (DropMessage | ChannelError)[]) =>
      control({ do: "reply", dropId, messages }),
    pushRaw: (data: string) => control({ do: "pushRaw", data }),
    /** Cut every socket (1006), or close it with an application `code` (4409). */
    drop: (code?: number) => control({ do: "drop", code }),
    refuse: (ms: number) => control({ do: "refuse", ms }),
    silence: () => control({ do: "silence" }),
    reset: () => control({ do: "reset" }),
    state: async (): Promise<ScopeState> =>
      (await request.get(`${FAKE_LIVE_CONTROL}/state?scope=${scope}`)).json(),
  };
}

/** Follow a drop with the app's live client, as a mounted `useLiveDrop` would (mock builds only). */
export async function followDrop(page: Page, dropId: string) {
  await page.waitForFunction(() => window.__dropLive !== undefined);
  await page.evaluate((id) => window.__dropLive!.follow(id), dropId);
}

/** The drop's live view as plain data. */
export const liveView = (page: Page, dropId: string) =>
  page.evaluate((id) => window.__dropLive!.view(id), dropId);

/**
 * The page's clock (Date.now(), the same machine as the fake server) when the view first reads `connection`; throws
 * after `timeoutMs` with the last one it read.
 */
export const whenConnection = (
  page: Page,
  dropId: string,
  connection: string,
  timeoutMs = 10_000,
) =>
  page.evaluate(
    async ({ id, wanted, timeoutMs }) => {
      const end = Date.now() + timeoutMs;
      for (;;) {
        const now = window.__dropLive!.view(id).connection;
        if (now === wanted) return Date.now();
        if (Date.now() > end) throw new Error(`never reached ${wanted}; last connection: ${now}`);
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
    },
    { id: dropId, wanted: connection, timeoutMs },
  );
