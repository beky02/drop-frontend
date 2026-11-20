import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Toast, ToastSlot } from "./Toast";

describe("Toast", () => {
  it("toasts render inside a polite live region that is always mounted", () => {
    const { rerender } = render(<ToastSlot>{null}</ToastSlot>);
    const region = screen.getByRole("status");
    expect(region).toBeEmptyDOMElement();
    rerender(
      <ToastSlot>
        <Toast tone="success" title="Bid #5 placed." body="ETB 10 · you're leading" />
      </ToastSlot>,
    );
    expect(screen.getByRole("status")).toBe(region); // the same region: its new text is announced
    expect(region).toHaveAttribute("aria-live", "polite");
    // Only the toast that was added is read, not every toast still in the slot.
    expect(region).toHaveAttribute("aria-atomic", "false");
    expect(region).toHaveTextContent("Bid #5 placed.ETB 10 · you're leading");
  });

  it("info and success carry their own icon colour", () => {
    const { container } = render(
      <>
        <Toast tone="info" title="Too late." />
        <Toast tone="success" title="Bid #5 placed." />
      </>,
    );
    const [info, success] = [...container.querySelectorAll("svg")];
    expect(info).toHaveClass("text-phase-2");
    expect(success).toHaveClass("text-phase-1");
  });
});
