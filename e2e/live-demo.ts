// Put the live room into a state by hand, for trying the room in `pnpm dev` (mock mode): it drives the local fake live
// server (this checkout's, scripts/ports.mjs: 127.0.0.1:4175 in the main checkout; `pnpm fake-live` or `pnpm dev`) in
// its default scope, for the mock's Galaxy A17. The page's
// own "Demo" panel (F06e, mock mode only) does the same and keeps the browser mock in step; this is the terminal way.
//
//   open http://localhost:3000/drop/live/?id=d0000000-0000-4000-8000-0000000a1700   (a worktree: its miniappDev port)
//   then pnpm exec jiti e2e/live-demo.ts <state>
//
// In that order under `pnpm dev`: each page load tells the fake live server the browser mock's drop (F06h plan D1:
// a reset, then the fixture's reply), which replaces a state set before it. The page reconnects and gets this one.
//
// Room states (the page reconnects and gets them): leading, not-yet, outbid, final, ended, topup, topup-final,
// all-used, daily, monthly, near-limit, spectator, paused. The user pays for every bid (ADR-F09).
// Events on the open room: bid (Meron_19 outbids now), accepted / accepted-first (the server's `you` after the user's
// bid 5 / first bid: C3), phase (final phase in 1:00), silence (C10, back in ~6 s), closed, cancelled. Being
// stateless, it sends each event at a fixed seq (bid 313, accepted* 312, the others 313): the panel follows the room.
// Bids (F06b): the browser mock answers POST /bids from its own fixtures (bids used 4, Meron_19 leading, next seq
// 313), not from the room this sets; reload before each bid you try, or use the panel.
// The definitions are shared with the panel: packages/live/src/testing/demo.ts. Test tooling only: nothing here is
// bundled. FAKE_LIVE_CONTROL overrides the server's address (its test).
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import {
  DEMO_EVENTS,
  DEMO_ROOMS,
  demoEvent,
  demoRoom,
  type DemoEventName,
  type DemoRoomName,
} from "../packages/live/src/testing/index";
import { portsFor } from "../scripts/ports.mjs";

const CONTROL = `${process.env.FAKE_LIVE_CONTROL ?? `http://127.0.0.1:${portsFor().fakeLive}`}/control`;
const DROP = FIXTURE_IDS.galaxy;

async function control(operation: object) {
  const response = await fetch(CONTROL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(operation),
  });
  if (!response.ok)
    throw new Error(`fake live server: ${response.status} ${await response.text()}`);
}

const state = process.argv[2] ?? "";
const isRoom = (name: string): name is DemoRoomName => (DEMO_ROOMS as string[]).includes(name);
const isEvent = (name: string): name is DemoEventName =>
  (DEMO_EVENTS as readonly string[]).includes(name);

if (isRoom(state)) {
  await control({ do: "reset" }); // cuts the open sockets: the room reconnects and subscribes again
  const { messages } = demoRoom(state, { dropId: DROP, nowMs: Date.now() });
  await control({ do: "reply", dropId: DROP, messages });
  console.log(`room → ${state} (the page reconnects in a moment)`);
} else if (isEvent(state)) {
  const event = demoEvent(state, { dropId: DROP, nowMs: Date.now() });
  await control(event === "silence" ? { do: "silence" } : { do: "push", messages: event });
  console.log(`pushed ${state}`);
} else {
  console.log(
    `usage: pnpm exec jiti e2e/live-demo.ts <state>\n  rooms: ${DEMO_ROOMS.join(", ")}\n  events: ${DEMO_EVENTS.join(", ")}`,
  );
  process.exitCode = 1;
}
