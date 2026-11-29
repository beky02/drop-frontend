// The demo panel's actions (F06e plan D1–D4): put the room into a state, push an event, choose the next bid's answer —
// on the fake live server (its control API, in the page's scope) and the browser mock (`window.__dropMocks`) together.
import { LOCAL_LIVE_PORT, OPERATIONS, type ScenarioName } from "@drop/api/mocks";
import type { MockControls } from "@drop/api/mocks/browser";
import type { DropMessage } from "@drop/live";
import {
  DEMO_FINAL_S,
  DEMO_ROOMS,
  SAMPLE_PHASES,
  demoEvent,
  demoRoom,
  type DemoEventName,
  type DemoRoom,
  type DemoRoomName,
} from "@drop/live/testing";
import { alignMock } from "./align";
import { withKinds } from "./phase-kinds";

/** Every 409 the bid can get, from the mock's copy of the contract (a contract sync updates the list). */
export const BID_CODES = OPERATIONS["POST /drops/{dropId}/bids"].errors[409];
export type BidCode = (typeof BID_CODES)[number];
export type BidAnswer = "placed" | BidCode | "no-answer" | "lost" | "slow" | "checking";
export const BID_ANSWERS: readonly BidAnswer[] = [
  "placed",
  ...BID_CODES,
  "no-answer",
  "lost",
  "slow",
  "checking",
];

/** G6 after ON_BREAK / EXCLUDED ends after this, so the room comes back without a reload (plan D4). */
export const DEMO_BREAK_MS = 60_000;
/** The slow answer's Retry-After: the bid's one resend goes 3 s later (F06b: a 429 of ≤ 10 s is resent). */
export const DEMO_SLOW_RETRY_S = 3;
/**
 * "Still checking" (F28b): a Retry-After past the decision ceiling + 1 s (the mock's `/config`: 3 s + 1 s), so the
 * button says "Still checking your bid…" before the one same-key resend gets its 201 (O26).
 */
export const DEMO_CHECKING_RETRY_S = 6;

/**
 * The panel's rooms: the stories' (DEMO_ROOMS, `packages/live`), and the V2 room's Last call (F28b), built here so
 * `packages/live` stays F23's and F37's (plan §3).
 */
export type PanelRoomName = DemoRoomName | "last-call";
export const PANEL_ROOMS: readonly PanelRoomName[] = [...DEMO_ROOMS, "last-call"];

/** Last call's own phase (B26 LAST): from 2,740 s, each bid back to 0:10 — the final room's moment, a fifth phase. */
const LAST_PHASE = { fromS: DEMO_FINAL_S - 10, resetS: 10 };

/** Others' handles for a feed the user isn't leading: the newest row (the last) is the leader's (as `not-yet`). */
const OTHERS = ["Meron_19", "Abel_77", "Hana_8"] as const;

/**
 * The Last call room: the final room with a fifth phase, LAST at 0:10, its full 0:10 on the clock and nothing after
 * it (the kinds come with `withKinds`: the five defaults). The board's outbid Last call: Meron_19 leads, and the
 * snapshot agrees with the user's `you` (not the leader), so the room never shows the two answers disagreeing
 * (review D1).
 */
function lastCallRoom(options: Parameters<typeof demoRoom>[1]): DemoRoom {
  const built = demoRoom("final", options);
  const startedAtMs = built.startedAtMs;
  const at = (s: number) => new Date(startedAtMs + s * 1000).toISOString();
  return {
    ...built,
    messages: built.messages.map((message) =>
      message.type === "snapshot"
        ? {
            ...message,
            // The fake drop's phases up to FINAL, then its own LAST, earlier than the fake drop's (3,600 s, F25b).
            phases: [
              ...SAMPLE_PHASES.filter((phase) => phase.fromS < LAST_PHASE.fromS).map((phase) => ({
                ...phase,
              })),
              LAST_PHASE,
            ],
            phaseIndex: 4,
            resetS: LAST_PHASE.resetS,
            nextPhaseAt: null,
            deadlineAt: at(DEMO_FINAL_S + LAST_PHASE.resetS),
            leaderHandle: OTHERS[0],
            recentBids: message.recentBids.map((row, i, rows) => ({
              ...row,
              handle: OTHERS[(rows.length - 1 - i) % OTHERS.length]!,
            })),
          }
        : message,
    ),
  };
}

/**
 * An event in the Last call room keeps its phase (review C1/L3/Q1): the stories' events know four phases, so a bid
 * would put the room back in FINAL at 0:30. Each bid there stays in LAST and puts the clock back to 0:10.
 */
function inLastCall(messages: DropMessage[], nowMs: number): DropMessage[] {
  return messages.map((message) =>
    message.type === "bid"
      ? {
          ...message,
          phaseIndex: 4,
          resetS: LAST_PHASE.resetS,
          deadlineAt: new Date(nowMs + LAST_PHASE.resetS * 1000).toISOString(),
        }
      : message,
  );
}

/**
 * In every mock build's panel chunk (the panel's `data-drop-demo`, this module's errors); a live build containing it
 * fails (scripts/api-mode.mjs), so this module can't ship without the panel's marker either.
 */
export const DEMO_MARKER = "__dropLiveDemo__";

/** What the panel shows when an action fails. */
export class DemoError extends Error {
  override name = DEMO_MARKER;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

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
    let response: Response;
    try {
      response = await fetch(`${base}/control`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(scope === null ? operation : { scope, ...operation }),
      });
    } catch {
      // Not running, the port taken by something else, or (before F06e) a server without CORS: say what to do.
      throw new DemoError(
        `The fake live server at ${new URL(base).host} didn't answer: is it running? \`pnpm dev\` starts it, or \`pnpm fake-live\` (restart it after pulling F06e).`,
      );
    }
    if (!response.ok) {
      throw new DemoError(
        `fake live server: ${operation.do} → ${response.status} ${await response.text()}`,
      );
    }
  };
}

export type DemoMocks = Pick<MockControls, "db" | "log" | "use" | "reset" | "clearScenarios">;

export interface LiveDemoState {
  /** The room chosen last (null: none yet — events need one, they continue its story). */
  room: PanelRoomName | null;
  /** The room's last bid seq: a `bid` is the next one, a lifecycle event carries it (plan D2). */
  seq: number | null;
  answer: BidAnswer;
  /** The armed answer has answered a bid already (it applies to one bid; the next is placed). */
  answerUsed: boolean;
}

export interface LiveDemo {
  readonly state: LiveDemoState;
  chooseRoom(name: PanelRoomName): Promise<void>;
  pushEvent(name: DemoEventName): Promise<void>;
  armAnswer(answer: BidAnswer): void;
}

export function createLiveDemo({
  mocks,
  control,
  dropId,
  now = () => Date.now(),
  seqFloor = () => 0,
}: {
  mocks: DemoMocks;
  control: FakeLiveControl;
  dropId: string;
  now?: () => number;
  /** The highest seq something else sent the page (F06g's simulated drop): a room starts above it too. */
  seqFloor?: () => number;
}): LiveDemo {
  let room: (DemoRoom & { name: PanelRoomName }) | null = null;
  let seq: number | null = null;
  /** The highest seq sent to the page: a room starts above it (the client ignores an older `you`). */
  let sentSeq: number | undefined;
  const sent = (messages: readonly DropMessage[]) => {
    sentSeq = Math.max(sentSeq ?? 0, ...messages.map((message) => message.seq));
  };
  let answer: BidAnswer = "placed";
  /** The mock's log length when the answer was armed: a bid after it used the answer. */
  let armedAt = 0;
  /** The mock's log length when the room last heard from the panel: a 201 after it hasn't reached the room (D5). */
  let heardAt = 0;
  const bidsSince = (index: number) =>
    mocks.log.slice(index).filter((entry) => entry.op === "POST /drops/{dropId}/bids");

  /** The mock as the chosen room's server: fixtures again (no armed answer, empty log), then the room's state. */
  const realign = (chosen: DemoRoom) => {
    mocks.reset();
    alignMock(mocks.db, dropId, chosen.messages, new Date(now()));
    seq = chosen.seq;
    answer = "placed";
    armedAt = 0;
    heardAt = 0;
  };

  /** The room, above every seq sent so far, and the mock as its server. */
  const place = (name: PanelRoomName) => {
    const options = { dropId, nowMs: now(), after: Math.max(sentSeq ?? 0, seqFloor()) };
    const built = name === "last-call" ? lastCallRoom(options) : demoRoom(name, options);
    const chosen = {
      name,
      ...built,
      // The snapshot's phases with the contract's kinds (B26): the V2 room names phases by kind only (F28a).
      messages: built.messages.map((message) =>
        message.type === "snapshot" ? { ...message, phases: withKinds(message.phases) } : message,
      ),
    };
    room = chosen;
    realign(chosen);
    return chosen;
  };

  const answerUsed = () => answer !== "placed" && bidsSince(armedAt).length > 0;

  const arm = (next: BidAnswer) => {
    mocks.clearScenarios();
    if (answer === "EXCLUDED") mocks.db.me.excludedUntil = null;
    if (answer === "ON_BREAK") mocks.db.me.breakUntil = null;
    answer = next;
    armedAt = mocks.log.length;
    const once = (name: ScenarioName, options = {}) => mocks.use(name, { once: true, ...options });
    // The server's /me says so too while it lasts (contract Me.breakUntil / excludedUntil).
    const until = () => new Date(now() + DEMO_BREAK_MS).toISOString();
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
      case "checking":
        return once("bid:RATE_LIMITED", { retryAfterS: DEMO_CHECKING_RETRY_S });
      case "ON_BREAK": {
        const breakUntil = until();
        mocks.db.me.breakUntil = breakUntil;
        return once("bid:ON_BREAK", { breakUntil });
      }
      case "EXCLUDED":
        mocks.db.me.excludedUntil = until();
        return once("bid:EXCLUDED");
      default:
        return once(`bid:${next}`);
    }
  };

  return {
    get state() {
      return { room: room?.name ?? null, seq, answer, answerUsed: answerUsed() };
    },

    // Mock first, so the REST reads after the reconnect agree; then the CLI's order: reset (cuts the sockets, the room
    // reconnects and subscribes again), then the reply every `sub` gets.
    async chooseRoom(name) {
      const before = room;
      const beforeSeq = seq;
      const chosen = place(name);
      try {
        await control({ do: "reset" });
        await control({ do: "reply", dropId, messages: chosen.messages });
      } catch (error) {
        // The page didn't get it: the panel and the mock go back to the room it has (review Q1, L3).
        room = before;
        if (before) {
          realign(before);
          seq = beforeSeq;
        } else {
          seq = null;
        }
        throw new DemoError(`Room not changed: ${messageOf(error)}`);
      }
      sent(chosen.messages);
    },

    async pushEvent(name) {
      if (!room || seq === null) {
        throw new DemoError("Choose a room first: events continue its story.");
      }
      // A server sends the user's accepted bid before anyone's next one; the panel doesn't echo it (D5).
      if (name === "bid" && bidsSince(heardAt).some((entry) => entry.status === 201)) {
        throw new DemoError(
          "Your placed bid hasn't reached the room yet: push Accepted first (a server sends it before anyone else's bid).",
        );
      }
      if (room.name === "last-call" && name === "phase") {
        throw new DemoError("Last call is the drop's last phase: no phase.soon comes after it.");
      }
      const story = demoEvent(name, {
        dropId,
        nowMs: now(),
        startedAtMs: room.startedAtMs,
        seq,
        bidder: mocks.db.leaders[dropId] === "Meron_19" ? "Abel_77" : "Meron_19",
      });
      const event =
        story !== "silence" && room.name === "last-call" ? inLastCall(story, now()) : story;
      if (event === "silence") {
        // The quiet socket goes stale, the client reconnects, and the reply brings the chosen room back (plan D3):
        // the room again, above what was pushed since, with the answer still armed (review Q3).
        const keep = answerUsed() ? "placed" : answer;
        const again = place(room.name);
        await control({ do: "reply", dropId, messages: again.messages });
        sent(again.messages);
        await control({ do: "silence" });
        if (keep !== "placed") arm(keep);
        return;
      }
      await control({ do: "push", messages: event });
      sent(event);
      alignMock(mocks.db, dropId, event, new Date(now()));
      heardAt = mocks.log.length;
      seq = Math.max(seq, ...event.filter(isBid).map((message) => message.seq));
    },

    armAnswer(next) {
      arm(next);
    },
  };
}

const isBid = (message: DropMessage) => message.type === "bid";
