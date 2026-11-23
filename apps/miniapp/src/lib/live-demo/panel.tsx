"use client";

// The live room's demo panel (F06e): on `/drop/live` in mock mode, a "Demo" pill that opens a panel to put the room
// into any state, push live events and choose the next bid's answer, with the browser mock kept in step (./demo.ts).
// Only src/lib/api.ts loads it, with import() behind the mode (loadLiveDemo), so it never reaches a live build
// (scripts/api-mode.mjs looks for DEMO_MARKER). English only: dev tooling, not user copy (plan).
import { DEMO_EVENTS, DEMO_ROOMS, type DemoEventName } from "@drop/live/testing";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { apiReady } from "../api";
import {
  BID_ANSWERS,
  createLiveDemo,
  fakeLiveControl,
  type BidAnswer,
  type LiveDemo,
  type LiveDemoState,
} from "./demo";

/** In the panel's chunk of every mock build; a live build containing it fails (scripts/api-mode.mjs). */
export const DEMO_MARKER = "__dropLiveDemo__";

const EVENT_LABELS: Record<DemoEventName, string> = {
  bid: "Someone bids",
  accepted: "Accepted (your bid 5)",
  "accepted-first": "Accepted (your first bid)",
  phase: "Final phase in 1:00",
  silence: "Silence (C10)",
  closed: "Closed",
  cancelled: "Cancelled",
};

const answerLabel = (answer: BidAnswer) =>
  ({
    placed: "Placed (default)",
    "no-answer": "No answer (twice)",
    lost: "Lost answer",
    slow: "Slow (429, 3 s)",
  })[answer as string] ?? answer;

const INITIAL: LiveDemoState = { room: null, seq: null, answer: "placed", answerUsed: false };

export function LiveDemoPanel() {
  const queryClient = useQueryClient();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [state, setState] = useState<LiveDemoState>(INITIAL);
  const demos = useRef(new Map<string, LiveDemo>());
  const pill = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // The page's drop (its `?id=`, read at each use: the panel outlives a navigation between drops).
  const demoFor = async (): Promise<LiveDemo> => {
    await apiReady();
    const mocks = window.__dropMocks;
    if (!mocks) throw new Error("The browser mock isn't running.");
    const dropId = new URLSearchParams(window.location.search).get("id") ?? "";
    if (!mocks.db.drops[dropId]) throw new Error("No drop in the mock for this ?id=.");
    let demo = demos.current.get(dropId);
    if (!demo) {
      demo = createLiveDemo({ mocks, control: fakeLiveControl(mocks.liveScope), dropId });
      demos.current.set(dropId, demo);
    }
    return demo;
  };

  const run = async (done: string, action: (demo: LiveDemo) => Promise<void> | void) => {
    setBusy(true);
    setNote(null);
    let demo: LiveDemo | undefined;
    try {
      demo = await demoFor();
      await action(demo);
      // The room's REST reads (/me, /wallet, /drops/{id}/me) again, from the mock as it is now.
      void queryClient.invalidateQueries();
      setNote(done);
      setOpen(false);
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    } finally {
      if (demo) setState(demo.state);
      setBusy(false);
    }
  };

  const toggle = (next: boolean) => {
    if (next)
      void demoFor().then(
        (demo) => setState(demo.state),
        () => {},
      );
    setOpen(next);
  };

  // Focus into the panel when it opens, back to the pill when it closes; Escape closes it.
  useEffect(() => {
    if (open) close.current?.focus();
    else if (wasOpen.current) pill.current?.focus();
    wasOpen.current = open;
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div data-drop-demo={DEMO_MARKER}>
      {!open && (
        <button
          ref={pill}
          type="button"
          aria-expanded={false}
          aria-label="Live room demo (mock mode)"
          onClick={() => toggle(true)}
          className="fixed top-54 right-3 z-50 min-h-12 min-w-12 rounded-full bg-indigo px-4 text-small font-bold text-surface opacity-90 shadow-lg"
        >
          Demo
        </button>
      )}
      {open && (
        <section
          role="dialog"
          aria-labelledby={titleId}
          className="fixed inset-2 z-50 mx-auto max-w-[480px] overflow-y-auto rounded-card border border-line bg-surface p-4 text-indigo shadow-xl"
        >
          <div className="flex items-center gap-2">
            <h2 id={titleId} className="flex-1 text-title">
              Live room demo
            </h2>
            <button
              ref={close}
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-12 min-w-12 rounded-btn border border-line px-3 text-small"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-small text-text-2">
            Mock mode only. Room: <b>{state.room ?? "as it opened"}</b>
            {state.seq !== null && ` · seq ${state.seq}`} · next bid:{" "}
            <b>
              {state.answerUsed ? "placed" : answerLabel(state.answer)}
              {state.answerUsed && ` (${answerLabel(state.answer)} used)`}
            </b>
          </p>
          {note && (
            <p role="status" className="mt-2 text-small">
              {note}
            </p>
          )}

          <Section
            title="Room state"
            hint="Resets the mock to this room. The page reconnects (slower if you switch quickly)."
          >
            {DEMO_ROOMS.map((name) => (
              <Choice
                key={name}
                pressed={state.room === name}
                disabled={busy}
                onClick={() => run(`Room → ${name}`, (demo) => demo.chooseRoom(name))}
              >
                {name}
              </Choice>
            ))}
          </Section>

          <Section
            title="Events"
            hint={
              state.room === null
                ? "Choose a room first: events continue its story."
                : "After a bid placed from outbid, push Accepted (your bid 5); from not-yet, Accepted (your first bid)."
            }
          >
            {DEMO_EVENTS.map((name) => (
              <Choice
                key={name}
                disabled={busy || state.room === null}
                onClick={() => run(`Pushed: ${EVENT_LABELS[name]}`, (demo) => demo.pushEvent(name))}
              >
                {EVENT_LABELS[name]}
              </Choice>
            ))}
          </Section>

          <Section
            title="Next bid's answer"
            hint="One bid only, then placed again; choosing a room clears it. TOO_LATE ends the room and ON_BREAK / EXCLUDED show G6 (for a minute) for this page, as after a real one: reload to start again."
          >
            {BID_ANSWERS.map((answer) => (
              <Choice
                key={answer}
                pressed={state.answer === answer && !state.answerUsed}
                disabled={busy}
                onClick={() =>
                  run(`Next bid: ${answerLabel(answer)}`, (demo) => demo.armAnswer(answer))
                }
              >
                {answerLabel(answer)}
              </Choice>
            ))}
          </Section>
        </section>
      )}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="text-body font-bold">{title}</h3>
      <p className="text-small text-text-2">{hint}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">{children}</div>
    </div>
  );
}

function Choice({
  pressed,
  disabled,
  onClick,
  children,
}: {
  pressed?: boolean;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className="min-h-12 rounded-btn border border-line px-3 text-left text-small break-words disabled:opacity-50 aria-pressed:border-indigo aria-pressed:bg-tag"
    >
      {children}
    </button>
  );
}
