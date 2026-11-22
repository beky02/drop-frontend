import { isIdempotencyKey, type IdempotencyKey } from "@drop/api";
import { createTabStore, tabStorage } from "../../lib/tab-store";

const PREFIX = "drop.join.";
const SENT = "drop.join.sent.";

/**
 * One owner's join keys. A join's Idempotency-Key is kept by drop id so it outlives the sheet, the page and a reload
 * on the way back from telebirr (CLAUDE.md rule 5): the re-join after a top-up, "Try again" and every resend use it.
 * Next to it, the open sends: each one that left and hasn't been answered "nothing was charged", so it may have
 * charged (F04c K5). Only those are kept — UUIDs, never a token or an amount. What storage refuses lasts until a
 * reload (F04d, R13), and nothing here throws.
 */
export interface JoinKeyStore {
  get(dropId: string): IdempotencyKey | null;
  set(dropId: string, key: IdempotencyKey): void;
  /** The open sends' ids: while there is one, the join may have charged. */
  openSends(dropId: string): string[];
  /** A send is leaving with this key: it is open from here. */
  markSent(dropId: string, key: IdempotencyKey, send: string): void;
  /** This send was answered. The others stay open. */
  unmarkSent(dropId: string, send: string): void;
  /** The join is over: the key and the mark. */
  clear(dropId: string): void;
}

/** Each owner's (`Me.userId`, F04d D5): the next user neither sends, reads nor clears the previous one's. */
export interface JoinKeys {
  of(owner: string): JoinKeyStore;
}

export function createJoinKeys(storage: () => Storage | undefined): JoinKeys {
  const tab = createTabStore(storage);
  /** The last value read or written: a read that fails is "can't say", and mustn't forget an open send or a key. */
  const known = new Map<string, string | null>();
  const read = (name: string) => {
    const value = tab.get(name);
    if (value === undefined) return known.get(name) ?? null;
    known.set(name, value);
    return value;
  };
  const write = (name: string, value: string | null) => {
    known.set(name, value);
    tab.set(name, value);
  };
  function of(owner: string): JoinKeyStore {
    const keyName = (dropId: string) => `${PREFIX}${owner}.${dropId}`;
    const sentName = (dropId: string) => `${SENT}${owner}.${dropId}`;
    const openSends = (dropId: string) => (read(sentName(dropId)) ?? "").split(",").filter(Boolean);
    const set = (dropId: string, key: IdempotencyKey) => {
      write(keyName(dropId), key);
    };
    return {
      get(dropId) {
        const value = read(keyName(dropId));
        if (value === null) return null;
        if (isIdempotencyKey(value)) return value;
        known.delete(keyName(dropId));
        tab.discard(keyName(dropId)); // never send what isn't one of our keys
        return null;
      },
      set,
      openSends,
      markSent(dropId, key, send) {
        set(dropId, key); // an older send's answer may have cleared it while this one waited for its token
        write(sentName(dropId), [...openSends(dropId), send].join(","));
      },
      unmarkSent(dropId, send) {
        const open = openSends(dropId);
        if (!open.includes(send)) return;
        const others = open.filter((id) => id !== send);
        write(sentName(dropId), others.join(",") || null);
      },
      clear(dropId) {
        write(keyName(dropId), null);
        write(sentName(dropId), null);
      },
    };
  }
  return { of };
}

/** The app's store. */
export const joinKeys = createJoinKeys(tabStorage);
