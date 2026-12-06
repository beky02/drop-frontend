// `queryKeys` and what a hand-over removes from the cache (F02d), composed from the 14 areas' parts (F22b). Keys hold
// every input; after a write, invalidate the key (F57b: a preferences PATCH's answer and the socket's `you` are the
// server's numbers and stand in for a re-read). A key is added in its area's file
// (`queries/<area>.ts`), never here.
import { authPart } from "./auth";
import { awardsPart } from "./awards";
import { bidsPart } from "./bids";
import { configPart } from "./config";
import { dropsPart } from "./drops";
import { joinPart } from "./join";
import { livePart } from "./live";
import { mePart } from "./me";
import { notificationsPart } from "./notifications";
import { pollsPart } from "./polls";
import { publicPart } from "./public";
import { supportPart } from "./support";
import { walletPart } from "./wallet";
import { winnersPart } from "./winners";

/**
 * An area's part of {@link queryKeys}: its keys (a tuple, or a function of every input that makes one) and the roots
 * of them a spectator can hold, answered without a token when the key's third item says `signedIn: false`. Each area
 * exports its part for this module only: features read `queryKeys`.
 */
export interface QueryPart {
  readonly keys: Readonly<
    Record<string, readonly unknown[] | ((...inputs: never[]) => readonly unknown[])>
  >;
  readonly spectatorRoots: readonly string[];
}

/** Every area's part, in F22a's order (`mocks/areas/index.ts`). */
const PARTS = [
  authPart,
  mePart,
  dropsPart,
  joinPart,
  bidsPart,
  walletPart,
  awardsPart,
  supportPart,
  livePart,
  publicPart,
  configPart,
  winnersPart,
  notificationsPart,
  pollsPart,
] as const satisfies readonly QueryPart[];

export const queryKeys = {
  ...authPart.keys,
  ...mePart.keys,
  ...dropsPart.keys,
  ...joinPart.keys,
  ...bidsPart.keys,
  ...walletPart.keys,
  ...awardsPart.keys,
  ...supportPart.keys,
  ...livePart.keys,
  ...publicPart.keys,
  ...configPart.keys,
  ...winnersPart.keys,
  ...notificationsPart.keys,
  ...pollsPart.keys,
};

/** The roots of keys a spectator can hold: with `signedIn: false` they are answered without a token. */
const SPECTATOR_ROOTS = new Set<unknown>(PARTS.flatMap((part) => part.spectatorRoots));

/**
 * Whether a query holds one user's data (F02d): every query answered for the user's token. The mini-app removes them
 * all when the session hands over to another identity, so the next user never sees the previous one's. The only
 * public ones have a root some area lists in its `spectatorRoots` and `false` as their third item (a spectator's
 * `signedIn: false`, or a read that never sends a token); any other key, including one this doesn't know, counts as the
 * user's. A new key in `queryKeys` gets a row in queries.test.ts.
 */
export function isUserScopedKey(queryKey: readonly unknown[]): boolean {
  const [root, , signedIn] = queryKey;
  return !(SPECTATOR_ROOTS.has(root) && signedIn === false);
}
