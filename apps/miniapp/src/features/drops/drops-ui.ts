"use client";

// The Drops tab's UI memory (ADR-F11: client-owned, not persisted): the chip chosen on this visit.
import { create } from "zustand";
import type { DropsFilter } from "./drops-filter";

type DropsUi = {
  filter: DropsFilter;
  setFilter: (filter: DropsFilter) => void;
};

export const useDropsUi = create<DropsUi>()((set) => ({
  filter: "all",
  setFilter: (filter) => set({ filter }),
}));
