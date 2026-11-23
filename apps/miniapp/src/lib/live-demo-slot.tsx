"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { loadLiveDemo } from "./api";

/** `sessionStorage["drop.mocks.demo"] = "off"` hides the panel: the room's own screenshots and axe runs set it. */
const DEMO_OFF_KEY = "drop.mocks.demo";

/**
 * `/drop/live` in mock mode (F06e): the live room's demo panel, loaded after mount (never prerendered). Nothing in a
 * live build: `loadLiveDemo` is null there, and the panel's module with it.
 */
export const LiveDemoSlot: () => ReactNode =
  // Inlined at build time (next.config.ts), so a live build keeps only `() => null` here (review P2).
  process.env.NEXT_PUBLIC_API_MODE === "mock" ? MockDemoSlot : () => null;

function MockDemoSlot() {
  const [Panel, setPanel] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (!loadLiveDemo || demoOff()) return;
    let gone = false;
    loadLiveDemo().then(
      (m) => {
        if (!gone) setPanel(() => m.LiveDemoPanel);
      },
      (error: unknown) => console.error("The live room's demo panel didn't load:", error),
    );
    return () => {
      gone = true;
    };
  }, []);
  return Panel ? <Panel /> : null;
}

function demoOff(): boolean {
  try {
    return window.sessionStorage.getItem(DEMO_OFF_KEY) === "off";
  } catch {
    return false;
  }
}
