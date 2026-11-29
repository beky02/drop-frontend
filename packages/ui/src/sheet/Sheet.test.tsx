import { useFormatEtb, useT } from "@drop/i18n";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../button/Button";
import { itRendersEachState } from "../test/states";
import { Sheet, SheetRows } from "./Sheet";

function PaySheet({
  busy = false,
  onClose = vi.fn(),
  onPay = vi.fn(),
}: {
  busy?: boolean;
  onClose?: () => void;
  onPay?: () => void;
}) {
  return (
    <Sheet
      open
      onClose={onClose}
      title="Pay the entry fee to join"
      primary={{ label: busy ? "Placing bid…" : "Pay ETB 10 & join", onClick: onPay, busy }}
      secondary={{ label: "Not now", onClick: onClose }}
    >
      <SheetRows
        rows={[
          { label: "Entry fee", value: "ETB 10" },
          { label: "From your balance", value: "ETB 85 → ETB 75", tone: "strong" },
        ]}
      />
    </Sheet>
  );
}

const dialog = () => screen.getByRole("dialog", { hidden: true }) as HTMLDialogElement;
const cancel = () => fireEvent(dialog(), new Event("cancel", { cancelable: true }));

describe("Sheet", () => {
  it("opens as a modal dialog named by its title, with its rows and actions", () => {
    render(<PaySheet />);
    expect(dialog()).toHaveAttribute("open");
    expect(dialog()).toHaveAccessibleName("Pay the entry fee to join");
    expect(screen.getByText("Entry fee").closest("dl")).toBeInTheDocument();
    expect(screen.getByText("ETB 85 → ETB 75")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Pay ETB 10 & join", hidden: true }),
    ).toBeInTheDocument();
  });

  it("opens with focus on its title, not on the paid action (one Enter must not charge)", () => {
    render(<PaySheet />);
    expect(
      screen.getByRole("heading", { name: "Pay the entry fee to join", hidden: true }),
    ).toHaveFocus();
  });

  it("Escape and the scrim close it", () => {
    const onClose = vi.fn();
    render(<PaySheet onClose={onClose} />);
    cancel();
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(dialog()); // a tap on the scrim lands on the <dialog> itself
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByText("Entry fee")); // a tap inside the sheet doesn't
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("a disabled primary says so and ignores taps (nothing to act on yet, F07b)", () => {
    const onPay = vi.fn();
    render(
      <Sheet
        open
        onClose={vi.fn()}
        title="Top up with telebirr"
        primary={{ label: "Choose an amount", onClick: onPay, disabled: true }}
      />,
    );
    const button = screen.getByRole("button", { name: "Choose an amount" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(button);
    expect(onPay).not.toHaveBeenCalled();
  });

  it("it can't be dismissed while the primary is busy", () => {
    const onClose = vi.fn();
    const onPay = vi.fn();
    render(<PaySheet busy onClose={onClose} onPay={onPay} />);
    const event = new Event("cancel", { cancelable: true });
    fireEvent(dialog(), event);
    expect(event.defaultPrevented).toBe(true);
    fireEvent.click(dialog());
    fireEvent.click(screen.getByRole("button", { name: "Not now", hidden: true }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Placing bid…", hidden: true }));
    expect(onPay).not.toHaveBeenCalled();
  });

  it("a busy primary reads its busyLabel next to the price (TalkBack ignores aria-busy)", () => {
    render(
      <Sheet
        open
        onClose={() => {}}
        title="Payment didn't go through"
        primary={{
          label: "Try again · ETB 100",
          onClick: () => {},
          busy: true,
          busyLabel: "Please wait…",
        }}
      />,
    );
    const button = screen.getByRole("button", {
      name: "Try again · ETB 100 Please wait…",
      hidden: true,
    });
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("follows `open`: closing it closes the dialog and gives focus back to the opener", () => {
    function Page() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Join drop · ETB 10
          </button>
          <Sheet
            open={open}
            onClose={() => setOpen(false)}
            title="Pay the entry fee to join"
            secondary={{ label: "Not now", onClick: () => setOpen(false) }}
          >
            <p>rows</p>
          </Sheet>
        </>
      );
    }
    render(<Page />);
    const opener = screen.getByRole("button", { name: "Join drop · ETB 10" });
    expect(dialog()).not.toHaveAttribute("open");
    opener.focus();
    fireEvent.click(opener);
    expect(dialog()).toHaveAttribute("open");
    // A tap focuses the button it lands on (fireEvent alone wouldn't move focus).
    const notNow = screen.getByRole("button", { name: "Not now", hidden: true });
    notNow.focus();
    expect(opener).not.toHaveFocus();
    fireEvent.click(notNow);
    expect(dialog()).not.toHaveAttribute("open");
    expect(opener).toHaveFocus();
  });

  it("a browser close while busy (a forced Escape) reopens it; otherwise it reports onClose", () => {
    const onClose = vi.fn();
    const { rerender } = render(<PaySheet busy onClose={onClose} />);
    dialog().close();
    expect(dialog()).toHaveAttribute("open");
    expect(onClose).not.toHaveBeenCalled();
    rerender(<PaySheet onClose={onClose} />);
    dialog().close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("unmounting an open sheet still gives focus back to the opener", () => {
    function Page({ show }: { show: boolean }) {
      return (
        <>
          <button type="button">Join drop · ETB 10</button>
          {show ? <PaySheet /> : null}
        </>
      );
    }
    const { rerender } = render(<Page show={false} />);
    const opener = screen.getByRole("button", { name: "Join drop · ETB 10" });
    opener.focus();
    rerender(<Page show />);
    expect(opener).not.toHaveFocus(); // the sheet took it (its title)
    rerender(<Page show={false} />);
    expect(opener).toHaveFocus();
  });

  it("reopened after a forced close while busy, it starts on its title again", () => {
    render(<PaySheet busy />);
    screen.getByRole("button", { name: "Not now", hidden: true }).focus();
    dialog().close();
    expect(dialog()).toHaveAttribute("open");
    expect(screen.getByRole("heading", { hidden: true })).toHaveFocus();
  });

  it("if the parent keeps it open after a forced close, it shows again", () => {
    const onClose = vi.fn(); // declines: `open` stays true
    render(<PaySheet onClose={onClose} />);
    act(() => dialog().close());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog()).toHaveAttribute("open");
  });

  it("a new step in the same open sheet (A4 → A4b → Joined) moves focus to its title; the same step leaves focus be", () => {
    function Steps() {
      const [step, setStep] = useState<"pay" | "low">("pay");
      const [count, setCount] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setStep("low")}>
            next
          </button>
          <button type="button" onClick={() => setCount((n) => n + 1)}>
            rerender {count}
          </button>
          <Sheet
            open
            step={step}
            onClose={() => {}}
            title={step === "pay" ? "Pay the entry fee to join" : "Top up to join"}
            primary={{
              label: step === "pay" ? "Pay ETB 10 & join" : "Top up ETB 50 & join",
              onClick: () => {},
            }}
          />
        </>
      );
    }
    render(<Steps />);
    const pay = screen.getByRole("button", { name: "Pay ETB 10 & join", hidden: true });
    pay.focus();
    fireEvent.click(screen.getByRole("button", { name: /rerender/, hidden: true }));
    pay.focus();
    expect(document.activeElement).toBe(pay); // a re-render of the same step doesn't move focus
    act(() => screen.getByRole("button", { name: "next", hidden: true }).click());
    expect(document.activeElement).toHaveTextContent("Top up to join");
    expect(dialog()).toHaveAccessibleName("Top up to join");
  });

  it("focuses its title without scrolling: while it slides in, a scroll would hide the title above (F04b)", () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    render(<PaySheet />);
    const title = screen.getByRole("heading", { name: "Pay the entry fee to join", hidden: true });
    const calls = focus.mock.contexts
      .map((element, i) => [element, focus.mock.calls[i]?.[0]] as const)
      .filter(([element]) => element === title);
    expect(calls.length).toBeGreaterThan(0);
    for (const [, options] of calls) expect(options).toEqual({ preventScroll: true });
  });

  it("when its opener is gone by the time it closes, focus goes to returnFocus() — never to the page (review A2, A3)", () => {
    function Flow() {
      const [open, setOpen] = useState(false);
      const [joined, setJoined] = useState(false);
      return (
        <>
          {/* The opener is replaced while the sheet is open (Join → "Go to waiting room"). */}
          {joined ? (
            <a href="/drop/wait/" data-bar>
              Go to waiting room
            </a>
          ) : (
            <button type="button" data-bar onClick={() => setOpen(true)}>
              Join
            </button>
          )}
          <Sheet
            open={open}
            onClose={() => setOpen(false)}
            title="You're in!"
            returnFocus={() => document.querySelector<HTMLElement>("[data-bar]")}
            primary={{ label: "joined", onClick: () => setJoined(true) }}
          />
        </>
      );
    }
    render(<Flow />);
    const join = screen.getByRole("button", { name: "Join" });
    join.focus();
    fireEvent.click(join);
    act(() => screen.getByRole("button", { name: "joined", hidden: true }).click());
    cancel(); // Escape
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Go to waiting room" }));
  });

  it("focusOnClose wins over an opener still on the page: what replaced the sheet's content takes focus (F10a A1)", () => {
    function Flow() {
      const [open, setOpen] = useState(false);
      const [done, setDone] = useState(false);
      return (
        <>
          {done ? (
            <h2 tabIndex={-1} data-result>
              {"You're on a break"}
            </h2>
          ) : null}
          <button type="button" onClick={() => setOpen(true)}>
            7 days
          </button>
          <Sheet
            open={open}
            onClose={() => setOpen(false)}
            title="Take a 7-day break?"
            focusOnClose={() => document.querySelector<HTMLElement>("[data-result]")}
            primary={{
              label: "Start my break",
              onClick: () => {
                setDone(true);
                setOpen(false);
              },
            }}
          />
        </>
      );
    }
    render(<Flow />);
    const opener = screen.getByRole("button", { name: "7 days" });
    opener.focus();
    fireEvent.click(opener);
    act(() => screen.getByRole("button", { name: "Start my break", hidden: true }).click());
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "You're on a break" }));
  });

  it("focusOnClose answering nothing leaves focus to the opener", () => {
    function Flow() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            7 days
          </button>
          <Sheet
            open={open}
            onClose={() => setOpen(false)}
            title="Take a 7-day break?"
            focusOnClose={() => null}
            secondary={{ label: "Not now", onClick: () => setOpen(false) }}
          />
        </>
      );
    }
    render(<Flow />);
    const opener = screen.getByRole("button", { name: "7 days" });
    opener.focus();
    fireEvent.click(opener);
    act(() => screen.getByRole("button", { name: "Not now", hidden: true }).click());
    expect(document.activeElement).toBe(opener);
  });

  it("opened while focus was on the page itself, it closes back to returnFocus()", () => {
    function Late() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button type="button" data-bar>
            Join
          </button>
          <Sheet
            open={open}
            onClose={() => setOpen(false)}
            title="Payment didn't go through"
            returnFocus={() => document.querySelector<HTMLElement>("[data-bar]")}
          />
        </>
      );
    }
    (document.activeElement as HTMLElement | null)?.blur();
    render(<Late />);
    cancel();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Join" }));
  });

  it("a closed sheet renders no content (nothing in it runs in the background)", () => {
    render(
      <Sheet open={false} onClose={() => {}} title="Pay the entry fee to join">
        <p>rows</p>
      </Sheet>,
    );
    expect(screen.queryByText("rows")).toBeNull();
    expect(screen.queryByText("Pay the entry fee to join")).toBeNull();
  });
});

/** Sample santim amounts: entry ETB 10, balance ETB 85, max ETB 168 (the API sends these in a screen). */
const ENTRY = 1000;
const BALANCE = 8500;
const MAX = 16800;

/** A4 "Pay entry" as an example of the summary card: open at first, reopened from the page's button. */
function PayEntry({ busy = false }: { busy?: boolean }) {
  const t = useT();
  const etb = useFormatEtb();
  const [open, setOpen] = useState(true);
  const fee = etb(ENTRY);
  return (
    <div className="flex min-h-dvh flex-col justify-end p-4">
      <Button data-testid="sheet-opener" onClick={() => setOpen(true)}>
        {t("detail.cta", { fee })}
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t("join.payTitle")}
        primary={{ label: t("join.payBtn", { fee }), onClick: () => {}, busy }}
        secondary={{ label: t("common.notNow"), onClick: () => setOpen(false) }}
      >
        <SheetRows
          rows={[
            { label: t("join.entry"), value: fee },
            { label: t("join.from"), value: `${etb(BALANCE)} → ${etb(BALANCE - ENTRY)}` },
            // The row the user decides on is `strong` (C1's "Most this drop can cost").
            { label: t("live.sheetMax"), value: etb(MAX), tone: "strong" },
          ]}
        />
        <p className="mt-3 text-small text-v1-secondary">
          {t("join.note", { fee, max: etb(MAX) })}
        </p>
      </Sheet>
    </div>
  );
}

describe("Sheet's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Summary",
      render: () => <PayEntry />,
      check: (page) => {
        expect(page.querySelector("dialog[open]")).not.toBeNull();
        expect(page.querySelector("dialog [aria-busy]")).toBeNull();
      },
    },
    {
      name: "Busy",
      render: () => <PayEntry busy />,
      check: (page) =>
        expect(page.querySelector('dialog[open] button[aria-busy="true"]')).not.toBeNull(),
    },
  ]);
});
