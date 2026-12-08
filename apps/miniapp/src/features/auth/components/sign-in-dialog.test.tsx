import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MODAL, MODAL_PANEL, SignInDialog } from "./sign-in-dialog";

// F93 AC5: the class contract. Chromium proves the modal's place, its trap and Escape at 1440 and the sheet at 768
// (e2e/desktop-home.spec.ts).
describe("SignInDialog (F79; F93's modal from 1024 px)", () => {
  const open = (onClose = vi.fn()) => {
    render(
      <SignInDialog onClose={onClose} labelledBy="title">
        <h2 id="title" tabIndex={-1}>
          Sign in
        </h2>
        <button type="button">Send code</button>
      </SignInDialog>,
    );
    return { dialog: screen.getByRole("dialog", { name: "Sign in" }), onClose };
  };

  it("below 1024 px the bottom sheet (bottom-anchored, 420 px); from 1024 px centred, 480 px, rounded all round, no grabber", () => {
    const { dialog } = open();
    expect(dialog).toHaveClass("fixed", "bottom-0", "top-auto", "my-0", "max-w-[420px]");
    expect(dialog).toHaveClass(...MODAL.split(" "));
    expect(MODAL.split(" ")).toEqual(["lg:top-0", "lg:my-auto", "lg:h-fit", "lg:max-w-[480px]"]);
    const panel = dialog.firstElementChild!;
    expect(panel).toHaveClass("rounded-t-sheet", "motion-safe:starting:translate-y-full");
    expect(panel).toHaveClass(...MODAL_PANEL.split(" "));
    expect(panel.querySelector('[aria-hidden="true"]')).toHaveClass("lg:hidden");
  });

  it("Escape still asks to close it, at any width", () => {
    const { dialog, onClose } = open();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
