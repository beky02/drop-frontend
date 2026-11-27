"use client";

// The app's toasts (ADR-F11, F24b): what to show and for how long, nothing else — never a copy of a server answer
// (a screen pushes the words it shows). The shell's ToastHost reads it (top, `role="status"`). Not persisted.
import type { ToastTone } from "@drop/ui/kit";
import { create } from "zustand";

/** Each toast hides this long after it was pushed (05-design-system §4: "auto-hide 4 s"). */
export const TOAST_MS = 4000;

export type ToastMessage = { title: string; body?: string; tone?: ToastTone };
export type Toast = ToastMessage & { id: string };

type ToastsState = {
  toasts: Toast[];
  /** Shows a toast and hides it after {@link TOAST_MS}; returns its id. */
  push: (toast: ToastMessage) => string;
  dismiss: (id: string) => void;
};

let lastId = 0;

export const useToasts = create<ToastsState>()((set, get) => ({
  toasts: [],
  push(toast) {
    const id = `toast-${++lastId}`;
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    setTimeout(() => get().dismiss(id), TOAST_MS);
    return id;
  },
  dismiss(id) {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
}));
