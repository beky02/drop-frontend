import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { Sheet } from "./Sheet";

// jsdom has <dialog> but not showModal()/close(): src/test/setup.ts stubs them (open attribute + close event), so the
// page isn't made inert here. The trap and Escape are the sheet's own key handler, which is what these tests drive;
// the browser's own modality is Chromium's.
const dialog = () => screen.getByRole("dialog", { hidden: true }) as HTMLDialogElement;

function JoinSheet({
  open = true,
  onClose = vi.fn(),
  children = <a href="/how">How it works</a>,
}: {
  open?: boolean;
  onClose?: () => void;
  children?: ReactNode;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Join this drop"
      thumbnail={<span data-testid="thumb" />}
      footer={<button type="button">Join · ETB 10</button>}
    >
      {children}
    </Sheet>
  );
}

/** An opener on the page and the sheet it opens; the parent owns `open`. */
function Page({ onClose }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Join · ETB 10
      </button>
      <Sheet
        open={open}
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
        title="Join this drop"
      >
        <p>rows</p>
      </Sheet>
    </>
  );
}

describe("Sheet (kit)", () => {
  it("open: a modal dialog named by its title, with the thumbnail, the content and the footer", () => {
    renderIntl(<JoinSheet />);
    expect(dialog()).toHaveAttribute("open");
    expect(dialog()).toHaveAccessibleName("Join this drop");
    const title = screen.getByRole("heading", { level: 2, name: "Join this drop", hidden: true });
    expect(title).toHaveClass("text-h2");
    expect(screen.getByTestId("thumb").parentElement).toHaveClass("rounded-box", "bg-stage");
    expect(screen.getByRole("link", { name: "How it works", hidden: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join · ETB 10", hidden: true })).toBeInTheDocument();
  });

  it("draws the V2 sheet: overlay, 24 px top corners, the grab handle, a 48 px close ×", () => {
    renderIntl(<JoinSheet />);
    expect(dialog()).toHaveClass("backdrop:bg-overlay");
    const panel = dialog().firstElementChild!;
    expect(panel).toHaveClass("rounded-t-sheet", "bg-white", "shadow-sheet");
    expect(panel.firstElementChild).toHaveClass("bg-handle");
    expect(panel.firstElementChild).toHaveAttribute("aria-hidden", "true");
    const close = screen.getByRole("button", { name: "Close", hidden: true });
    expect(close).toHaveClass("size-tap-min", "focus-ring");
  });

  it("modal (F95): from 1024 px a centred 480 px dialog, rounded all round, no handle; a bottom sheet below", () => {
    const { unmount } = renderIntl(
      <Sheet open onClose={vi.fn()} title="Join this drop" modal>
        <p>rows</p>
      </Sheet>,
    );
    expect(dialog()).toHaveClass("lg:top-0", "lg:my-auto", "lg:h-fit", "lg:max-w-[480px]");
    // Below 1024 px it is still the bottom sheet.
    expect(dialog()).toHaveClass("top-auto", "bottom-0", "max-w-[420px]");
    const panel = dialog().firstElementChild!;
    expect(panel).toHaveClass("rounded-t-sheet", "lg:rounded-sheet");
    expect(panel.firstElementChild).toHaveClass("bg-handle", "lg:hidden");
    unmount();
    // Without it: no desktop classes at all (every other sheet in the app).
    renderIntl(<JoinSheet />);
    expect(dialog().className).not.toMatch(/\blg:/);
    expect(dialog().firstElementChild!.className).not.toMatch(/\blg:/);
  });

  it("slides in only under motion-safe, with a token duration", () => {
    renderIntl(<JoinSheet />);
    const classes = dialog().firstElementChild!.className.split(" ");
    expect(classes.filter((c) => /animate-|transition/.test(c))).toEqual([
      "motion-safe:transition-transform",
    ]);
    expect(classes).toContain("duration-base");
    expect(classes).toContain("motion-safe:starting:translate-y-full");
  });

  it("closed: nothing of it renders", () => {
    renderIntl(<JoinSheet open={false} />);
    expect(dialog()).not.toHaveAttribute("open");
    expect(screen.queryByText("Join this drop")).toBeNull();
    expect(screen.queryByText("How it works")).toBeNull();
    expect(screen.queryByRole("button", { name: "Close", hidden: true })).toBeNull();
  });

  it("opening moves focus into the sheet, onto its title (not the paid button)", () => {
    renderIntl(<JoinSheet />);
    const title = screen.getByRole("heading", { name: "Join this drop", hidden: true });
    expect(title).toHaveFocus();
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
  });

  it("Tab stays inside: past the last control it wraps to the first, Shift+Tab back to the last", async () => {
    const user = userEvent.setup();
    renderIntl(
      <>
        <button type="button">Behind the sheet</button>
        <JoinSheet />
        <a href="/after">After the sheet</a>
      </>,
    );
    const close = screen.getByRole("button", { name: "Close", hidden: true });
    const how = screen.getByRole("link", { name: "How it works", hidden: true });
    const pay = screen.getByRole("button", { name: "Join · ETB 10", hidden: true });

    await user.tab(); // from the title
    expect(close).toHaveFocus();
    await user.tab();
    expect(how).toHaveFocus();
    await user.tab();
    expect(pay).toHaveFocus();
    await user.tab(); // past the last: back to the first, never to the page
    expect(close).toHaveFocus();
    await user.tab({ shift: true }); // before the first: round to the last
    expect(pay).toHaveFocus();
    await user.tab({ shift: true });
    expect(how).toHaveFocus();
  });

  it("Shift+Tab from the title goes to the last control, not out of the sheet", async () => {
    const user = userEvent.setup();
    renderIntl(
      <>
        <button type="button">Behind the sheet</button>
        <JoinSheet />
      </>,
    );
    await user.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Join · ETB 10", hidden: true })).toHaveFocus();
  });

  it("disabled controls are skipped by the trap", async () => {
    const user = userEvent.setup();
    renderIntl(
      <Sheet
        open
        onClose={() => {}}
        title="Join this drop"
        footer={
          <>
            <button type="button">Join · ETB 10</button>
            <button type="button" disabled>
              Not available
            </button>
          </>
        }
      />,
    );
    const close = screen.getByRole("button", { name: "Close", hidden: true });
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "Join · ETB 10", hidden: true })).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
  });

  it("Escape asks to close, once", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderIntl(<JoinSheet onClose={onClose} />);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Escape's keydown and a cancel the browser still sends for it are one request", () => {
    const onClose = vi.fn();
    renderIntl(<JoinSheet onClose={onClose} />);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    fireEvent(dialog(), new Event("cancel", { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("the back gesture (the dialog's cancel) asks to close and leaves the decision to the parent", () => {
    const onClose = vi.fn();
    renderIntl(<JoinSheet onClose={onClose} />);
    const cancel = new Event("cancel", { cancelable: true });
    fireEvent(dialog(), cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog()).toHaveAttribute("open"); // the parent kept `open`
  });

  it("× asks to close", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderIntl(<JoinSheet onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Close", hidden: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a tap on the overlay asks to close; a tap inside the sheet doesn't", () => {
    const onClose = vi.fn();
    renderIntl(<JoinSheet onClose={onClose} />);
    fireEvent.click(screen.getByText("Join this drop"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog()); // the overlay is the dialog's ::backdrop
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closing (open → false) gives focus back to the element that opened it", async () => {
    const user = userEvent.setup();
    renderIntl(<Page />);
    const opener = screen.getByRole("button", { name: "Join · ETB 10" });
    await user.click(opener);
    expect(dialog()).toHaveAttribute("open");
    expect(opener).not.toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Close", hidden: true }));
    expect(dialog()).not.toHaveAttribute("open");
    expect(opener).toHaveFocus();
  });

  it("a rerender with open=false gives focus back too", () => {
    const { rerender } = renderIntl(
      <>
        <button type="button">Opener</button>
        <JoinSheet open={false} />
      </>,
    );
    const opener = screen.getByRole("button", { name: "Opener" });
    opener.focus();
    rerender(
      <>
        <button type="button">Opener</button>
        <JoinSheet open />
      </>,
    );
    expect(opener).not.toHaveFocus();
    rerender(
      <>
        <button type="button">Opener</button>
        <JoinSheet open={false} />
      </>,
    );
    expect(opener).toHaveFocus();
  });

  it("unmounting an open sheet still gives focus back to the opener", () => {
    function Host({ show }: { show: boolean }) {
      return (
        <>
          <button type="button">Opener</button>
          {show ? <JoinSheet /> : null}
        </>
      );
    }
    const { rerender } = renderIntl(<Host show={false} />);
    const opener = screen.getByRole("button", { name: "Opener" });
    opener.focus();
    rerender(<Host show />);
    expect(opener).not.toHaveFocus();
    rerender(<Host show={false} />);
    expect(opener).toHaveFocus();
  });

  it("a forced browser close is reported; if the parent keeps it open, it shows again", () => {
    const onClose = vi.fn(); // declines: `open` stays true
    renderIntl(<JoinSheet onClose={onClose} />);
    act(() => dialog().close());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog()).toHaveAttribute("open");
    expect(screen.getByRole("heading", { name: "Join this drop", hidden: true })).toHaveFocus();
  });

  it("in Amharic the close × is named ዝጋ", () => {
    renderIntl(<JoinSheet />, "am");
    expect(screen.getByRole("button", { name: "ዝጋ", hidden: true })).toBeInTheDocument();
  });

  it("a stale close event, queued before the sheet opened again, doesn't close the open sheet (quality Q3)", () => {
    const onClose = vi.fn();
    renderIntl(
      <Sheet open title="Join this drop" onClose={onClose}>
        <p>body</p>
      </Sheet>,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("open");
    // What a browser can deliver after a close and a quick reopen: the earlier close's event, the dialog open again.
    dialog.dispatchEvent(new Event("close"));
    expect(onClose).not.toHaveBeenCalled();
  });
});
