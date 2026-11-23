"use client";

// The live room's demo panel (F06e): on `/drop/live` in mock mode, a "Demo" pill that opens a panel to put the room
// into any state, push live events and choose the next bid's answer, with the browser mock kept in step (./demo.ts).
// Only src/lib/api.ts loads it, with import() behind the mode (loadLiveDemo), so it never reaches a live build
// (scripts/api-mode.mjs looks for DEMO_MARKER). English only: dev tooling, not user copy (plan).
// Styled inline with the theme's variables, never with Tailwind classes: app/globals.css keeps this folder out of
// Tailwind's scan, so the live build's stylesheet has nothing of it (review P1).
import type { MockControls } from "@drop/api/mocks/browser";
import { DEMO_EVENTS, DEMO_ROOMS, type DemoEventName } from "@drop/live/testing";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { apiReady } from "../api";
import {
  BID_ANSWERS,
  DEMO_MARKER,
  DemoError,
  createLiveDemo,
  fakeLiveControl,
  type BidAnswer,
  type LiveDemo,
  type LiveDemoState,
} from "./demo";

export { DEMO_MARKER };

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

/**
 * Per mock (the page's) and drop: what the page was sent outlives the panel's mount, as the app's live client does
 * (review L2), until a reload brings a new mock.
 */
const demosByMock = new WeakMap<MockControls, Map<string, LiveDemo>>();

const SMALL: CSSProperties = { fontSize: 13, lineHeight: "var(--lh-small, 1.5)" };
const MUTED: CSSProperties = { ...SMALL, color: "var(--c-text-2)" };
const STYLES = {
  pill: {
    position: "fixed",
    top: 208,
    right: 12,
    zIndex: 50,
    minHeight: 48,
    minWidth: 48,
    padding: "0 16px",
    border: 0,
    borderRadius: 9999,
    background: "var(--c-indigo)",
    color: "var(--c-surface)",
    fontSize: 13,
    fontWeight: 700,
    opacity: 0.9,
    boxShadow: "0 4px 12px rgb(0 0 0 / 0.25)",
  },
  dialog: {
    position: "fixed",
    inset: 8,
    zIndex: 50,
    margin: "0 auto",
    maxWidth: 480,
    overflowY: "auto",
    padding: 16,
    border: "1px solid var(--c-line)",
    borderRadius: 20,
    background: "var(--c-surface)",
    color: "var(--c-indigo)",
    boxShadow: "0 12px 32px rgb(0 0 0 / 0.3)",
  },
  header: { display: "flex", alignItems: "center", gap: 8 },
  title: { flex: 1, margin: 0, fontSize: 18, lineHeight: "24px", fontWeight: 700 },
  close: {
    minHeight: 48,
    minWidth: 48,
    padding: "0 12px",
    border: "1px solid var(--c-line)",
    borderRadius: 16,
    background: "transparent",
    color: "inherit",
    ...SMALL,
  },
  section: { marginTop: 16 },
  sectionTitle: { margin: 0, fontSize: 15, lineHeight: "24px", fontWeight: 700 },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 8 },
} satisfies Record<string, CSSProperties>;

const choiceStyle = (pressed: boolean, disabled: boolean): CSSProperties => ({
  minHeight: 48,
  padding: "0 12px",
  border: `1px solid ${pressed ? "var(--c-indigo)" : "var(--c-line)"}`,
  borderRadius: 16,
  background: pressed ? "var(--c-tag)" : "transparent",
  color: "inherit",
  textAlign: "left",
  overflowWrap: "anywhere",
  opacity: disabled ? 0.5 : 1,
  ...SMALL,
});

export function LiveDemoPanel() {
  const queryClient = useQueryClient();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [state, setState] = useState<LiveDemoState>(INITIAL);
  const pill = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // The page's drop (its `?id=`, read at each use: the panel outlives a navigation between drops).
  const demoFor = async (): Promise<LiveDemo> => {
    await apiReady();
    const mocks = window.__dropMocks;
    if (!mocks) throw new DemoError("The browser mock isn't running.");
    const dropId = new URLSearchParams(window.location.search).get("id") ?? "";
    if (!Object.hasOwn(mocks.db.drops, dropId)) {
      throw new DemoError("No drop in the mock for this ?id=.");
    }
    let demos = demosByMock.get(mocks);
    if (!demos) demosByMock.set(mocks, (demos = new Map()));
    let demo = demos.get(dropId);
    if (!demo) {
      demo = createLiveDemo({ mocks, control: fakeLiveControl(mocks.liveScope), dropId });
      demos.set(dropId, demo);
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
      // The room's REST reads again (/me, /wallet, /drops/{id}/me, the drop), from the mock as it is now.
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
          style={STYLES.pill}
        >
          Demo
        </button>
      )}
      {open && (
        <section role="dialog" aria-labelledby={titleId} style={STYLES.dialog}>
          <div style={STYLES.header}>
            <h2 id={titleId} style={STYLES.title}>
              Live room demo
            </h2>
            <button ref={close} type="button" onClick={() => setOpen(false)} style={STYLES.close}>
              Close
            </button>
          </div>
          <p style={{ ...MUTED, margin: "4px 0 0" }}>
            Mock mode only. Room: <b>{state.room ?? "as it opened"}</b>
            {state.seq !== null && ` · seq ${state.seq}`} · next bid:{" "}
            <b>
              {state.answerUsed ? "placed" : answerLabel(state.answer)}
              {state.answerUsed && ` (${answerLabel(state.answer)} used)`}
            </b>
          </p>
          {note && (
            <p role="status" style={{ ...SMALL, margin: "8px 0 0" }}>
              {note}
            </p>
          )}

          <Section
            title="Room state"
            hint="Resets the mock to this room. The page reconnects (slower if you switch quickly). A reconnect the panel didn't cause (the tab hidden, the network) brings back the room as chosen: choose it again."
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
                : "After a bid placed from outbid, push Accepted (your bid 5); from not-yet, Accepted (your first bid). Cancelled doesn't refund the mock's balance."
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
    <div style={STYLES.section}>
      <h3 style={STYLES.sectionTitle}>{title}</h3>
      <p style={{ ...MUTED, margin: 0 }}>{hint}</p>
      <div style={STYLES.grid}>{children}</div>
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
      style={choiceStyle(pressed ?? false, disabled)}
    >
      {children}
    </button>
  );
}
