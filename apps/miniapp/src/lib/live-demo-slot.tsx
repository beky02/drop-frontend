"use client";

import { useEffect, useState, type ComponentType } from "react";
import { loadLiveDemo } from "./api";

/**
 * `/drop/live` in mock mode (F06e): the live room's demo panel, loaded after mount (never prerendered). Nothing in a
 * live build: `loadLiveDemo` is null there, and the panel's module with it.
 */
export function LiveDemoSlot() {
  const [Panel, setPanel] = useState<ComponentType | null>(null);
  useEffect(() => {
    if (!loadLiveDemo) return;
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
