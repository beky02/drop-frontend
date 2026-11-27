import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { ToastHost, type ToastItem } from "./ToastHost";

const TOASTS: ToastItem[] = [
  { id: "a", title: "You're in.", body: "Entry ETB 10 paid.", tone: "success" },
  { id: "b", title: "Too late.", body: "The clock hit zero first.", tone: "warn" },
];

describe("ToastHost (kit)", () => {
  it("renders the toasts it is given, in order, in one top-anchored, centred strip", () => {
    renderIntl(<ToastHost toasts={TOASTS} onDismiss={() => {}} />);
    const host = screen.getByRole("status");
    expect(host).toHaveClass("fixed", "inset-x-0", "top-0", "mx-auto", "max-w-[420px]");
    expect(host.className).toMatch(/safe-area-inset-top/);
    expect(host).toHaveTextContent(/You're in\. Entry ETB 10 paid\..*Too late\./);
    expect(within(host).getAllByRole("button", { name: "Close" })).toHaveLength(2);
  });

  it("is the one live region: polite, not atomic, and its toasts carry no role of their own", () => {
    renderIntl(<ToastHost toasts={TOASTS} onDismiss={() => {}} />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    const host = screen.getByRole("status");
    expect(host).toHaveAttribute("aria-live", "polite");
    expect(host).toHaveAttribute("aria-atomic", "false");
    expect(host.querySelectorAll("[role], [aria-live]")).toHaveLength(0);
  });

  it("a toast's close × calls onDismiss with its id", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    renderIntl(<ToastHost toasts={TOASTS} onDismiss={onDismiss} />);
    const [, second] = screen.getAllByRole("button", { name: "Close" });
    await user.click(second!);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith("b");
  });

  it("with no toasts the region is still there (so the next one is read), empty and untappable", () => {
    renderIntl(<ToastHost toasts={[]} onDismiss={() => {}} />);
    const host = screen.getByRole("status");
    expect(host).toBeEmptyDOMElement();
    expect(host).toHaveClass("pointer-events-none");
  });

  it("a toast added later lands in the same, already-mounted region", () => {
    const { rerender } = renderIntl(<ToastHost toasts={[]} onDismiss={() => {}} />);
    const host = screen.getByRole("status");
    rerender(<ToastHost toasts={TOASTS.slice(0, 1)} onDismiss={() => {}} />);
    expect(screen.getByRole("status")).toBe(host);
    expect(host).toHaveTextContent("You're in.");
  });

  it("in Amharic each close × is named ዝጋ", () => {
    renderIntl(
      <ToastHost toasts={[{ id: "a", title: "ገብተዋል።", tone: "success" }]} onDismiss={() => {}} />,
      "am",
    );
    expect(screen.getByRole("button", { name: "ዝጋ" })).toBeInTheDocument();
  });
});
