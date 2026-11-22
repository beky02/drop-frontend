// What a money action must not forget, kept in this tab's sessionStorage (F04d D1). Ids and amounts only.

export interface TabStore {
  /** `null`: nothing there. `undefined`: storage can't say, which must never be read as "nothing". */
  get(name: string): string | null | undefined;
  /**
   * Whether storage now holds it: written and read back, since a WebView can refuse a write or drop it silently.
   * A write that isn't saved is kept in memory, so this page still goes by it until a reload.
   */
  set(name: string, value: string | null): boolean;
  /** Removes a value that isn't ours. It already read as none, maybe during a render, so nobody is told. */
  discard(name: string): void;
  subscribe(listener: () => void): () => void;
}

/** Never throws, whatever storage does. An empty value reads as none: `removeItem` can be refused alone. */
export function createTabStore(storage: () => Storage | undefined): TabStore {
  /** What storage refused: newer than what it holds. */
  const unsaved = new Map<string, string | null>();
  const listeners = new Set<() => void>();

  const write = (name: string, value: string | null): boolean => {
    try {
      const store = storage();
      if (!store) return false;
      if (value === null) {
        try {
          store.removeItem(name);
        } catch {
          // Refused: the empty value below says the same.
        }
        if (store.getItem(name)) store.setItem(name, "");
      } else {
        store.setItem(name, value);
      }
      return (store.getItem(name) || null) === value;
    } catch {
      return false;
    }
  };

  return {
    get(name) {
      if (unsaved.has(name)) return unsaved.get(name);
      try {
        const store = storage();
        return store ? store.getItem(name) || null : undefined;
      } catch {
        return undefined;
      }
    },
    set(name, value) {
      const saved = write(name, value);
      if (saved) unsaved.delete(name);
      else unsaved.set(name, value);
      for (const listener of listeners) listener();
      return saved;
    },
    discard(name) {
      try {
        storage()?.removeItem(name);
      } catch {
        // It reads as none either way.
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** The app's storage: this tab's sessionStorage (none while prerendering). */
export const tabStorage = () => (typeof window === "undefined" ? undefined : window.sessionStorage);
