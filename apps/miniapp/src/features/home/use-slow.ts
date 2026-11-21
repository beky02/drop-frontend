"use client";

import { useEffect, useState } from "react";

/** G1's slow-network note after this long without the first page. */
export const SLOW_MS = 3000;

/** True once `active` has lasted {@link SLOW_MS} (G1's slow-network note). One timer, cleared when it ends. */
export function useSlow(active: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active]);
  return slow;
}
