// The demo panel's actions (F06e plan D1–D4): put the room into a state, push an event, choose the next bid's answer —
// on the fake live server (its control API, in the page's scope) and the browser mock (`window.__dropMocks`) together.
import { LOCAL_LIVE_PORT, OPERATIONS, type ScenarioName } from "@drop/api/mocks";
import type { MockControls } from "@drop/api/mocks/browser";
import type { DropMessage } from "@drop/live";
import {
  demoEvent,
  demoRoom,
  type DemoEventName,
  type DemoRoom,
  type DemoRoomName,
} from "@drop/live/testing";
import { alignMock } from "./align";

/** Every 409 the bid can get, from the mock's copy of the contract (a contract sync updates the list). */
export const BID_CODES = OPERATIONS["POST /drops/{dropId}/bids"].errors[409];
export type BidCode = (typeof BID_CODES)[number];
export type BidAnswer = "placed" | BidCode | "no-answer" | "lost" | "slow";
export const BID_ANSWERS: readonly BidAnswer[] = [
  "placed",
  ...BID_CODES,
  "no-answer",
  "lost",
  "slow",
];

/** G6 after ON_BREAK / EXCLUDED ends after this, so the room comes back without a reload (plan D4). */
export const DEMO_BREAK_MS = 60_000;
/** The slow answer's Retry-After: the bid's one resend goes 3 s later (F06b: a 429 of ≤ 10 s is resent). */
export const DEMO_SLOW_RETRY_S = 3;

export type FakeLiveControl = (operation: {
  do: string;
  [field: string]: unknown;
}) => Promise<void>;

/** POSTs to the local fake live server's control API (CORS: this machine's pages only), in `scope` (null: default). */
export function fakeLiveControl(
  scope: string | null,
  base = `http://127.0.0.1:${LOCAL_LIVE_PORT}`,
): FakeLiveControl {
  return async (operation) => {
    const response = await fetch(`${base}/control`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(scope === null ? operation : { scope, ...operation }),
    });
    if (!response.ok) {
      throw new Error(
        `fake live server: ${operation.do} → ${response.status} ${await response.text()}`,
      );
    }
  };
}

export type DemoMocks = Pick<MockControls, "db" | "log" | "use" | "reset" | "clearScenarios">;

export interface LiveDemoState {
  /** The room chosen last (null: none yet — events need one, they continue its story). */
  room: DemoRoomName | null;
  /** The room's last bid seq: a `bid` is the next one, a lifecycle event carries it (plan D2). */
  seq: number | null;
  answer: BidAnswer;
  /** The armed answer has answered a bid already (it applies to one bid; the next is placed). */
  answerUsed: boolean;
}

export interface LiveDemo {
  readonly state: LiveDemoState;
  chooseRoom(name: DemoRoomName): Promise<void>;
  pushEvent(name: DemoEventName): Promise<void>;
  armAnswer(answer: BidAnswer): void;
}

export function createLiveDemo({
  mocks,
  control,
  dropId,
  now = () => Date.now(),
}: {
  mocks: DemoMocks;
  control: FakeLiveControl;
  dropId: string;
  now?: () => number;
}): LiveDemo {
  let room: (DemoRoom & { name: DemoRoomName }) | null = null;
  let seq: number | null = null;
  /** The highest seq sent to the page: a room starts above it (the client ignores an older `you`). */
  let sentSeq: number | undefined;
  const sent = (messages: readonly DropMessage[]) => {
    sentSeq = Math.max(sentSeq ?? 0, ...messages.map((message) => message.seq));
  };
  let answer: BidAnswer = "placed";
  /** The mock's log length when the answer was armed: a bid after it used the answer. */
  let armedAt = 0;

  /** The mock as the chosen room's server: fixtures again (no armed answer, empty log), then the room's state. */
  const realign = (chosen: DemoRoom) => {
    mocks.reset();
    alignMock(mocks.db, dropId, chosen.messages, new Date(now()));
    seq = chosen.seq;
    answer = "placed";
    armedAt = 0;
  };

  /** The room, above every seq sent so far, and the mock as its server. */
  const place = (name: DemoRoomName) => {
    const chosen = { name, ...demoRoom(name, { dropId, nowMs: now(), after: sentSeq }) };
    room = chosen;
    realign(chosen);
    return chosen;
  };

  return {
    get state() {
      const answerUsed =
        answer !== "placed" &&
        mocks.log.slice(armedAt).some((entry) => entry.op === "POST /drops/{dropId}/bids");
      return { room: room?.name ?? null, seq, answer, answerUsed };
    },

    // Mock first, so the REST reads after the reconnect agree; then the CLI's order: reset (cuts the sockets, the room
    // reconnects and subscribes again), then the reply every `sub` gets.
    async chooseRoom(name) {
      const chosen = place(name);
      await control({ do: "reset" });
      await control({ do: "reply", dropId, messages: chosen.messages });
      sent(chosen.messages);
    },

    async pushEvent(name) {
      if (!room || seq === null) throw new Error("Choose a room first: events continue its story.");
      const event = demoEvent(name, {
        dropId,
        nowMs: now(),
        startedAtMs: room.startedAtMs,
        seq,
        bidder: mocks.db.leaders[dropId] === "Meron_19" ? "Abel_77" : "Meron_19",
      });
      if (event === "silence") {
        // The quiet socket goes stale, the client reconnects, and the reply brings the chosen room back (plan D3):
        // the room again, above what was pushed since.
        const again = place(room.name);
        await control({ do: "reply", dropId, messages: again.messages });
        sent(again.messages);
        await control({ do: "silence" });
        return;
      }
      await control({ do: "push", messages: event });
      sent(event);
      alignMock(mocks.db, dropId, event, new Date(now()));
      seq = Math.max(seq, ...event.filter(isBid).map((message) => message.seq));
    },

    armAnswer(next) {
      mocks.clearScenarios();
      if (answer === "EXCLUDED") mocks.db.me.excludedUntil = null;
      answer = next;
      armedAt = mocks.log.length;
      const once = (name: ScenarioName, options = {}) =>
        mocks.use(name, { once: true, ...options });
      const breakUntil = () => new Date(now() + DEMO_BREAK_MS).toISOString();
      switch (next) {
        case "placed":
          return;
        case "no-answer": // the send and its one resend
          once("bid:NETWORK");
          once("bid:NETWORK");
          return;
        case "lost":
          return once("bid:LOST");
        case "slow":
          return once("bid:RATE_LIMITED", { retryAfterS: DEMO_SLOW_RETRY_S });
        case "ON_BREAK":
          return once("bid:ON_BREAK", { breakUntil: breakUntil() });
        case "EXCLUDED":
          // The server's /me says so too (G6 counts down to it).
          mocks.db.me.excludedUntil = breakUntil();
          return once("bid:EXCLUDED");
        default:
          return once(`bid:${next}`);
      }
    },
  };
}

const isBid = (message: DropMessage) => message.type === "bid";
