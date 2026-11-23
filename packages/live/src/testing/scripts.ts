// Scripted live sequences: plain data, so the in-memory fake (fake-live.ts) and F05b's real `ws` server replay the
// same story. Each `sub` gets the next reply (the last one repeats); the steps run after the first reply, each
// `afterMs` after the one before.
import type { DropMessage } from "../drop-state";
import type { Error as ChannelError, ServerMessage } from "../ws-types";
import type { LiveStory } from "./samples";

export interface SubReply {
  /** How long the server takes to answer this `sub` (default 0). */
  readonly delayMs?: number;
  /** The drop's messages, or the channel's `error` (0.6.0: a `sub` it can't serve). */
  readonly messages: readonly (DropMessage | ChannelError)[];
}

export type ScriptStep =
  | { readonly afterMs: number; readonly do: "send"; readonly messages: readonly ServerMessage[] }
  /** Close every socket: a lost connection (1006), or the server's close `code` (4409, 1013…). */
  | { readonly afterMs: number; readonly do: "drop"; readonly code?: number }
  /** New connections fail (before they open) for `ms`. */
  | { readonly afterMs: number; readonly do: "refuse"; readonly ms: number }
  /** The open sockets go quiet: nothing reaches the client any more, pongs included (a half-open connection). */
  | { readonly afterMs: number; readonly do: "silence" };

export interface LiveScript {
  readonly name: string;
  readonly dropId: string;
  readonly subReplies: readonly SubReply[];
  readonly steps: readonly ScriptStep[];
}

const send = (afterMs: number, ...messages: ServerMessage[]): ScriptStep => ({
  afterMs,
  do: "send",
  messages,
});

/**
 * AC 1: bids 3411 and 3412 (3412 twice; the user, Selam_42, leads), then 3415 — two missing, a gap. The client
 * resubscribes; bid 3416 arrives before the server's answer (300 ms later): the fresh snapshot at 3416 and the user's
 * `you`. Then Meron_19's 3417 (twice) outbids them.
 */
export function gapScript(story: LiveStory): LiveScript {
  return {
    name: "gap",
    dropId: story.dropId,
    subReplies: [
      { messages: [story.snapshot(3410, 2200)] },
      {
        delayMs: 300,
        messages: [
          story.snapshot(3416, 2216),
          story.you(3416, 2216, { isLeader: true, bidsUsed: 5, nextBidNumber: 6 }),
        ],
      },
    ],
    steps: [
      send(100, story.bid(3411, 2201)),
      send(100, story.bid(3412, 2202), story.you(3412, 2202, { isLeader: true })),
      send(100, story.bid(3412, 2202)),
      send(100, story.bid(3415, 2215)),
      send(100, story.bid(3416, 2216)),
      send(
        300,
        story.bid(3417, 2217),
        story.you(3417, 2217, { isLeader: false, bidsUsed: 5, nextBidNumber: 6 }),
      ),
      send(100, story.bid(3417, 2217)),
    ],
  };
}

/** Repeats and an older bid: applied once each, no resubscribe. */
export function duplicateScript(story: LiveStory): LiveScript {
  return {
    name: "duplicate",
    dropId: story.dropId,
    subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
    steps: [
      send(100, story.bid(3411, 2201)),
      send(100, story.bid(3411, 2201)),
      send(100, story.bid(3412, 2202)),
      send(100, story.bid(3410, 2200)),
      send(100, story.bid(3412, 2202)),
    ],
  };
}

/**
 * AC 3: a bid, then the connection is lost and the server refuses new ones for 5 s; the first connection after that
 * gets a fresh snapshot (bids went on meanwhile: 3420).
 */
export function disconnectScript(story: LiveStory): LiveScript {
  return {
    name: "disconnect",
    dropId: story.dropId,
    subReplies: [
      { messages: [story.snapshot(3410, 2200)] },
      { messages: [story.snapshot(3420, 2230)] },
    ],
    steps: [
      send(100, story.bid(3411, 2201)),
      { afterMs: 400, do: "refuse", ms: 5000 },
      { afterMs: 0, do: "drop" },
    ],
  };
}

/** AC 3: a bid, then the socket goes quiet without closing; the next connection gets a fresh snapshot. */
export function silentScript(story: LiveStory): LiveScript {
  return {
    name: "silent",
    dropId: story.dropId,
    subReplies: [
      { messages: [story.snapshot(3410, 2200)] },
      { messages: [story.snapshot(3420, 2230)] },
    ],
    steps: [send(100, story.bid(3411, 2201)), { afterMs: 400, do: "silence" }],
  };
}
