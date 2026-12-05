// jsdom gaps the mini-app's screens rely on (F04b: the join sheets). The real dialog — focus trap, Escape, the scrim —
// is checked in Chromium by the e2e and story runs; this stub only lets the screen tests open a Sheet.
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
// No matchMedia in jsdom: motion on (prefers-reduced-motion never matches), as most phones run. The guest Home's hero
// (F78) reads it through the kit's useReducedMotion; a test that needs reduced motion sets its own before it renders.
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = ((media: string) => ({
    matches: false,
    media,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}
