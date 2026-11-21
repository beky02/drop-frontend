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
