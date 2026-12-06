// The live store's refetch vocabulary, shared by the store (lib/live.tsx) and the writer's chunk (lib/user-numbers.ts,
// which holds `refetchUserState` since F76): a leaf module, so the lazy writer doesn't import the store that loads it.

/** Per drop, at most one refetch of the user's state this often (D8): a hot final phase can resync ~5 times a second. */
export const REFETCH_EVERY_MS = 2500;

/**
 * Why the user's state in a drop is refetched (F57):
 * - `snapshot`: the throttle's first call after a snapshot: a read already on its way or answered within the window
 *   is this moment's answer, so it is skipped (the `you` that follows the snapshot carries the server's state);
 * - `latest`: the throttle's trailing call (another snapshot came within the window): always read, the state after it,
 *   cancelling an older read as before;
 * - `ended`: a cancel, or an old POSTPONED snapshot (the money moved): always read, cancelling an older read;
 * - `closed`: a drop the user is in closed: no money moved, but My drops' tab and `Me.pendingClaim` (a win) did;
 * - `you`: the `you` after a snapshot or the user's bid came: its numbers were written into the cache (`write`, F75 R1),
 *   so nothing is read or marked;
 * - `noYou`: the `you` after the user's bid didn't come within `YOU_WAIT_MS`: read REST, cancelling an older read.
 */
export type RefetchWhy = "snapshot" | "latest" | "ended" | "closed" | "you" | "noYou";
