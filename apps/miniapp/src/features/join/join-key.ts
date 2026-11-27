import { isIdempotencyKey, type IdempotencyKey } from "@drop/api";
import { createTabStore, tabStorage } from "../../lib/tab-store";

const PREFIX = "drop.join.";
const SENT = "drop.join.sent.";
const ACK = "drop.join.ack.";

/**
 * One owner's join keys. A join's Idempotency-Key is kept by drop id so it outlives the sheet, the page and a reload
 * on the way back from telebirr (CLAUDE.md rule 5): the re-join after a top-up, "Try again" and every resend use it.
 * Next to it, the open sends: each one that left and hasn't been answered "nothing was charged", so it may have
 * charged (F04c K5). Only those are kept — UUIDs, never a token or an amount. What storage refuses lasts until a
 * reload (F04d, R13), and nothing here throws. A value storage can't read is never written over (F04e A1): until
 * {@link JoinKeyStore.readable} says so, nothing may be minted or sent for that drop.
 */
export interface JoinKeyStore {
  /**
   * While storage can't say this is null, or a value only this page wrote: ask {@link JoinKeyStore.readable} before
   * minting a key in its place.
   */
  get(dropId: string): IdempotencyKey | null;
  set(dropId: string, key: IdempotencyKey): void;
  /** The open sends' ids: while there is one, the join may have charged. Ask `readable()` first, as for `get`. */
  openSends(dropId: string): string[];
  /** A send is leaving with this key: it is open from here. */
  markSent(dropId: string, key: IdempotencyKey, send: string): void;
  /** This send was answered. The others stay open. */
  unmarkSent(dropId: string, send: string): void;
  /** The join is over: the key, the mark and the tick. */
  clear(dropId: string): void;
  /**
   * The kept key was sent with the one-time tick's body (F27a, review M2): every later send with that key carries it
   * too, so a replay is the same request and the re-join after a top-up keeps the tick. Ask `readable()` first.
   */
  acknowledged(dropId: string): boolean;
  /** This drop's key goes with the tick from now on (until `clear`). */
  markAcknowledged(dropId: string): void;
  /**
   * Whether the key and the open sends can be read, or are known in this page. False only when storage is there and
   * its read failed: a kept key or an open send may be there, so none may be minted over it (F04e A1).
   */
  readable(dropId: string): boolean;
  /**
   * This key's join was answered 200/201. In this page it is never set or marked open again: a send that leaves with
   * it later only replays that answer, so it can't have charged (F04e A7).
   */
  joined(dropId: string, key: IdempotencyKey): void;
  /** A send is on its way, its token wait included: until the release, a refusal mustn't clear the key (F04e A7). */
  hold(dropId: string): () => void;
  /** Whether a send holds the key or is open. Ask `readable()` first, as for `get`. */
  inUse(dropId: string): boolean;
}

/** Each owner's (`Me.userId`, F04d D5): the next user neither sends, reads nor clears the previous one's. */
export interface JoinKeys {
  of(owner: string): JoinKeyStore;
}

export function createJoinKeys(storage: () => Storage | undefined): JoinKeys {
  const tab = createTabStore(storage);
  /** The last value read or written: a read that fails is "can't say", and mustn't forget an open send or a key. */
  const known = new Map<string, string | null>();
  /** Known only from this page's own writes while storage couldn't say: what storage holds may differ (A1). */
  const blind = new Set<string>();
  /** By key name, this page only: the keys a 200/201 ended, and how many sends are on their way. */
  const ended = new Map<string, Set<string>>();
  const holds = new Map<string, number>();
  /** No storage at all (prerendering, a WebView without it, a getter that throws) can't have kept anything. */
  const absent = () => {
    try {
      return !storage();
    } catch {
      return true;
    }
  };
  /** `undefined`: storage is there and can't say, and this page knows no value. */
  const read = (name: string): string | null | undefined => {
    const value = tab.get(name);
    if (value !== undefined) {
      known.set(name, value);
      blind.delete(name);
      return value;
    }
    if (known.has(name)) return known.get(name);
    return absent() ? null : undefined;
  };
  /** Whether storage's value has been read in this page, so a write can't be over one it couldn't read (A1). */
  const readable = (name: string) => read(name) !== undefined && !blind.has(name);
  const write = (name: string, value: string | null) => {
    const over = readable(name);
    known.set(name, value);
    if (over) tab.set(name, value);
    else blind.add(name); // this page goes by it, and what storage holds stays
  };
  function of(owner: string): JoinKeyStore {
    const keyName = (dropId: string) => `${PREFIX}${owner}.${dropId}`;
    const sentName = (dropId: string) => `${SENT}${owner}.${dropId}`;
    const ackName = (dropId: string) => `${ACK}${owner}.${dropId}`;
    const openSends = (dropId: string) => (read(sentName(dropId)) ?? "").split(",").filter(Boolean);
    const over = (dropId: string, key: IdempotencyKey) => !!ended.get(keyName(dropId))?.has(key);
    const set = (dropId: string, key: IdempotencyKey) => {
      if (over(dropId, key)) return;
      write(keyName(dropId), key);
    };
    return {
      get(dropId) {
        const value = read(keyName(dropId));
        if (value === null || value === undefined) return null; // can't say: see readable()
        if (isIdempotencyKey(value)) return value;
        known.delete(keyName(dropId));
        tab.discard(keyName(dropId)); // never send what isn't one of our keys
        return null;
      },
      set,
      openSends,
      markSent(dropId, key, send) {
        if (over(dropId, key)) return; // it replays a 201: it can't charge
        set(dropId, key); // an older send's refusal may have cleared it between this send's attempts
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
        write(ackName(dropId), null);
      },
      acknowledged: (dropId) => read(ackName(dropId)) === "1",
      markAcknowledged(dropId) {
        write(ackName(dropId), "1");
      },
      readable: (dropId) => readable(keyName(dropId)) && readable(sentName(dropId)),
      joined(dropId, key) {
        const name = keyName(dropId);
        ended.set(name, (ended.get(name) ?? new Set()).add(key));
      },
      hold(dropId) {
        const name = keyName(dropId);
        holds.set(name, (holds.get(name) ?? 0) + 1);
        let held = true;
        return () => {
          if (!held) return;
          held = false;
          const left = (holds.get(name) ?? 1) - 1;
          if (left > 0) holds.set(name, left);
          else holds.delete(name);
        };
      },
      inUse: (dropId) => holds.has(keyName(dropId)) || openSends(dropId).length > 0,
    };
  }
  return { of };
}

/** The app's store. */
export const joinKeys = createJoinKeys(tabStorage);
