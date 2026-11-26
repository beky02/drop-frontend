import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { Toast, type ToastTone } from "./Toast";

describe("Toast (kit)", () => {
  it.each<[ToastTone, string[]]>([
    ["info", ["bg-indigo-tint", "text-indigo"]],
    ["success", ["bg-green-tint", "text-green-text"]],
    ["warn", ["bg-amber-tint", "text-amber-text"]],
    ["error", ["bg-red-tint", "text-red-text"]],
  ])("%s: its tint and text colour, and always a text line", (tone, classes) => {
    renderIntl(<Toast tone={tone} title="You're in." body="Entry ETB 10 paid." />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveClass(...classes, "rounded-box", "shadow-sheet");
    expect(toast).toHaveTextContent("You're in. Entry ETB 10 paid.");
    expect(screen.getByText("You're in.")).toHaveClass("font-bold");
    expect(toast.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("is info without a tone, and a polite status on its own", () => {
    renderIntl(<Toast title="Too late." />);
    const toast = screen.getByRole("status");
    expect(toast).toHaveClass("bg-indigo-tint");
    expect(toast).toHaveTextContent(/^Too late\.$/);
  });

  it("without onDismiss it has no close ×", () => {
    renderIntl(<Toast title="Too late." />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("the close × (48 px, named) calls onDismiss", async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    renderIntl(<Toast title="Too late." onDismiss={onDismiss} />);
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toHaveClass("size-tap-min", "focus-ring");
    await user.click(close);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("text is at least 13 px (Body S), never Micro", () => {
    renderIntl(<Toast title="Too late." body="The clock hit zero." />);
    expect(screen.getByRole("status").querySelector("p")).toHaveClass("text-body-s");
    expect(screen.getByRole("status").innerHTML).not.toMatch(/text-micro/);
  });

  it("in Amharic the close × is named ዝጋ", () => {
    renderIntl(<Toast tone="success" title="ገብተዋል።" onDismiss={() => {}} />, "am");
    expect(screen.getByRole("button", { name: "ዝጋ" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("ገብተዋል።");
  });
});
