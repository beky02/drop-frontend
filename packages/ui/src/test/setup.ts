// jsdom gaps the components rely on; these stubs only let the component tests run. The real behaviour is checked in
// Chromium on the routes that use it: the sheet's focus trap, Escape and focus return in e2e/detail.spec.ts and
// e2e/share.spec.ts, and every screen's axe, 48 px and Amharic checks by `checkScreen()`.
import { afterEach, vi } from "vitest";

// <dialog>: jsdom has the element but not showModal()/close().
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute("open")) return;
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}

/** The media queries a test has switched on (`setMedia("(prefers-reduced-motion: reduce)")`). */
const matching = new Set<string>();
const listeners = new Set<() => void>();

export function setMedia(query: string, matches = true) {
  if (matches) matching.add(query);
  else matching.delete(query);
  for (const listener of listeners) listener();
}

window.matchMedia = (query: string) =>
  ({
    get matches() {
      return matching.has(query);
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    addListener: (listener: () => void) => listeners.add(listener),
    removeListener: (listener: () => void) => listeners.delete(listener),
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;

afterEach(() => {
  matching.clear();
  vi.useRealTimers();
});
