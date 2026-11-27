"use client";

// Home's UI memory (ADR-F11: client-owned, not persisted): whether Get started is folded on this visit.
import { create } from "zustand";

type HomeUi = {
  checklistFolded: boolean;
  setChecklistFolded: (folded: boolean) => void;
};

export const useHomeUi = create<HomeUi>()((set) => ({
  checklistFolded: false,
  setChecklistFolded: (checklistFolded) => set({ checklistFolded }),
}));
