"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { reloadPage } from "./reload";

/**
 * "Try again" on a screen the network keeps (F43, F05g A3; moved here by F43c for the waiting room): online it reloads;
 * offline the tap is heard, the button busy ("Please wait…") until the device is back online. Then `onBack` runs: a
 * 4409 screen (the room's, the waiting room's) reloads, the tap the user already made; the room's offline screen needs
 * nothing, the live client reconnects by itself. `online` may never fire in a WebView
 * whose host doesn't report the network, so while waiting `navigator.onLine` is checked each second too (review Q7).
 */
export function useRetryWhenOnline(onBack?: () => void) {
  const [waiting, setWaiting] = useState(false);
  const backRef = useRef(onBack);
  useEffect(() => {
    backRef.current = onBack;
  });
  useEffect(() => {
    if (!waiting) return;
    let done = false;
    const back = () => {
      if (done || !navigator.onLine) return;
      done = true;
      setWaiting(false);
      backRef.current?.();
    };
    const check = setInterval(back, 1000);
    window.addEventListener("online", back);
    return () => {
      clearInterval(check);
      window.removeEventListener("online", back);
    };
  }, [waiting]);
  const retry = useCallback(() => {
    if (navigator.onLine) reloadPage();
    else setWaiting(true);
  }, []);
  return { waiting, retry };
}
