"use client";

// The Drops tab's UI memory (ADR-F11: client-owned, not persisted): the chip chosen on this visit, and by whom (the
// session's `identity`), so a hand-over to another identity starts on All (review Q7).
import { create } from "zustand";
import type { DropsFilter } from "./drops-filter";

type DropsUi = {
  filter: DropsFilter;
  identity: number | null;
  setFilter: (filter: DropsFilter, identity: number) => void;
};

export const useDropsUi = create<DropsUi>()((set) => ({
  filter: "all",
  identity: null,
  setFilter: (filter, identity) => set({ filter, identity }),
}));
