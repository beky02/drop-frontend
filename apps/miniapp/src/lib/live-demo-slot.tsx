"use client";

import { useEffect, useState, type ComponentType } from "react";
import { loadLiveDemo } from "./api";

/** `sessionStorage["drop.mocks.demo"] = "off"` hides the panel: the room's own screenshots and axe runs set it. */
const DEMO_OFF_KEY = "drop.mocks.demo";

/**
 * `/drop/live` in mock mode (F06e): the live room's demo panel, loaded after mount (never prerendered). Nothing in a
 * live build: `loadLiveDemo` is null there, and the panel's module with it.
 */
export function LiveDemoSlot() {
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
