// The mock's bid rows in the 0.12.0 shape (`PublicBid`: `bidNumber`, `prevHash`, `hash`). The hashes are
// placeholders in the contract's format (64 lowercase hex), a function of `seq` alone so `prevHash` always links to
// the row before: a chain that looks right, not one anyone can verify (TDD §8.1 is the backend's job).
import type { components } from "../schema";

type PublicBid = components["schemas"]["PublicBid"];

/** The placeholder hash after bid `seq` (0 = the genesis). */
export const mockHash = (seq: number) => seq.toString(16).padStart(64, "0");

/** A day's or a drop's placeholder hash from a short hex tag (`mockTagHash("d1")`). */
export const mockTagHash = (tag: string) => tag.padStart(64, "0");

/**
 * A bid's clock (0.13.47), as the engine records it: `clockLeftMs`, the deadline in force when it was accepted minus its
 * time (null when not known: the first bid of a drop the engine didn't start, as the seed's), and `resetS`, the clock
 * right after it in whole seconds rounded up (the deadline it left minus its time). Times in ms.
 */
export function bidClockMembers({
  deadlineBeforeMs,
  acceptedMs,
  deadlineAfterMs,
}: {
  deadlineBeforeMs: number | null;
  acceptedMs: number;
  deadlineAfterMs: number;
}): { clockLeftMs: number | null; resetS: number } {
  return {
    clockLeftMs: deadlineBeforeMs === null ? null : Math.max(0, deadlineBeforeMs - acceptedMs),
    resetS: Math.max(1, Math.ceil((deadlineAfterMs - acceptedMs) / 1000)),
  };
}

/** A row for `seq`; `bidNumber` defaults to the bidder's rows already in `feed` + 1 (at most 10). */
export function publicBid(
  feed: readonly PublicBid[],
  row: {
    seq: number;
    handle: string;
    acceptedAt: string;
    phoneMask: string | null;
    bidNumber?: number;
    /** 0.13.47: the clock right after the bid (whole seconds) and the time left when it was accepted (ms). */
    resetS?: number | null;
    clockLeftMs?: number | null;
  },
): PublicBid {
  const bidNumber =
    row.bidNumber ?? Math.min(10, feed.filter((bid) => bid.handle === row.handle).length + 1);
  return {
    seq: row.seq,
    handle: row.handle,
    bidNumber,
    acceptedAt: row.acceptedAt,
    resetS: row.resetS ?? null,
    clockLeftMs: row.clockLeftMs ?? null,
    prevHash: mockHash(row.seq - 1),
    hash: mockHash(row.seq),
    phoneMask: row.phoneMask,
  };
}
