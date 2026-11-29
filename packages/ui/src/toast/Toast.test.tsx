import { useFormatEtb, useT } from "@drop/i18n";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { itRendersEachState } from "../test/states";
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
    expect(info).toHaveClass("text-yellow-strong");
    expect(success).toHaveClass("text-green-text");
  });
});

function InfoToast() {
  const t = useT("live");
  return (
    <ToastSlot>
      <Toast tone="info" title={t("toastTitle")} body={t("toastBody", { seconds: "0.4" })} />
    </ToastSlot>
  );
}

function SuccessToast() {
  const t = useT("live");
  const etb = useFormatEtb();
  return (
    <ToastSlot>
      <Toast
        tone="success"
        title={t("placedTitle", { n: 5 })}
        body={t("next", { fee: etb(1000), then: etb(1200) })}
      />
    </ToastSlot>
  );
}

describe("Toast's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Info",
      render: () => <InfoToast />,
      check: (page) => expect(page.querySelector('[role="status"] svg')).not.toBeNull(),
    },
    {
      name: "Success",
      render: () => <SuccessToast />,
      check: (page) => expect(page.querySelector('[role="status"] svg')).not.toBeNull(),
    },
  ]);
});
