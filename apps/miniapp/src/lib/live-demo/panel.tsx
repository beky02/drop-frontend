"use client";

// The live room's demo panel (F06e): on `/drop/live` in mock mode, a "Demo" tab that opens a panel to put the room
// into any state, push live events and choose the next bid's answer, with the browser mock kept in step (./demo.ts).
// On Home (F06h) it has only "Run a drop": the simulated drop (./sim.ts) of the Galaxy A17, from Upcoming to Results.
// Only src/lib/api.ts loads it, with import() behind the mode (loadLiveDemo), so it never reaches a live build
// (scripts/api-mode.mjs looks for DEMO_MARKER). English only: dev tooling, not user copy (plan).
// Styled inline with the theme's variables, never with Tailwind classes: app/globals.css keeps this folder out of
// Tailwind's scan, so the live build's stylesheet has nothing of it (review P1).
import { normalizeDropCode } from "@drop/api";
import type { MockControls } from "@drop/api/mocks/browser";
import { DEMO_EVENTS, type DemoEventName } from "@drop/live/testing";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { apiReady } from "../api";
import {
  BID_ANSWERS,
  PANEL_ROOMS,
  DEMO_MARKER,
  DemoError,
  createLiveDemo,
  fakeLiveControl,
  type BidAnswer,
  type LiveDemo,
  type LiveDemoState,
} from "./demo";
import { setSimFlag, simRandom, simShort } from "./flag";
import {
  SIM_DROP,
  createSimulatedDrop,
  type SimStage,
  type SimState,
  type SimulatedDrop,
} from "./sim";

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
    checking: "Still checking (429, 6 s)",
  })[answer as string] ?? answer;

const INITIAL: LiveDemoState = { room: null, seq: null, answer: "placed", answerUsed: false };

/**
 * Per mock (the page's) and drop: what the page was sent outlives the panel's mount, as the app's live client does
 * (review L2), until a reload brings a new mock.
 */
const demosByMock = new WeakMap<MockControls, Map<string, LiveDemo>>();
/**
 * The simulated drop (F06g, F06h), one per page mock and always the Galaxy A17 (F06h plan G2), kept the same way: it
 * goes on while the panel is closed or the user is on another screen (Home → Detail → waiting room → live → result,
 * all in-app), as a server's would, until Stop, a demo room, or a reload.
 */
const simsByMock = new WeakMap<MockControls, SimulatedDrop>();
/** The mounted panels, told when a simulated drop changes (it outlives each panel's mount). */
const simListeners = new Set<() => void>();
/**
 * The app's query client, from the last panel mounted (one app, one client): when the simulated drop changes stage
 * (scheduled, live, closed) the app's REST reads go stale, as a server's push would make them — Home's tabs and
 * balance follow without a reload, on whichever screen the user is (F06h plan D7).
 */
let appQueries: QueryClient | null = null;
const PHASE_LABELS = ["Warm-up", "Heating", "Hot", "Final"];

/** The panel's line about the simulated drop, if one ran on this page. */
function simLine(sim: SimState): string | null {
  if (sim.error) return `Simulated drop: ${sim.error}`;
  if (sim.running && sim.stage === "scheduled") {
    const at = sim.startAt ? new Date(sim.startAt).toLocaleTimeString("en-GB") : "";
    return `Simulated drop scheduled (${sim.speed}) · Galaxy A17 under Upcoming · starts at ${at}`;
  }
  if (sim.running) {
    const phase = sim.phaseIndex === null ? "" : ` · ${PHASE_LABELS[sim.phaseIndex] ?? ""}`;
    return `Simulated drop live (${sim.speed})${phase} · ${sim.bids} bids · leader ${sim.leader ?? "none yet"}`;
  }
  if (sim.winner !== undefined) {
    return `Simulated drop closed · ${sim.winner === null ? "no winner" : `${sim.winner} won`}`;
  }
  return null;
}

const SMALL: CSSProperties = { fontSize: 13, lineHeight: "var(--lh-caption, 1.5)" };
const MUTED: CSSProperties = { ...SMALL, color: "var(--c-text-3)" };
const STYLES = {
  // Collapsed: a thin tab on the right edge, in the screens' 16 px side gutter, where Home and the room draw nothing
  // (F06h plan G3). Its height keeps a 64 px target; it is narrower than the 48 px rule (dev tooling, the user's call).
  pill: {
    position: "fixed",
    top: 96,
    right: 0,
    zIndex: 50,
    width: 16,
    height: 64,
    padding: 0,
    border: 0,
    borderRadius: "8px 0 0 8px",
    background: "var(--c-indigo)",
    color: "var(--c-stage)",
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: 1,
    opacity: 0.85,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: { writingMode: "vertical-rl", transform: "rotate(180deg)", lineHeight: 1 },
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
    background: "var(--c-stage)",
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
  background: pressed ? "var(--c-yellow-strong)" : "transparent",
  color: "inherit",
  textAlign: "left",
  overflowWrap: "anywhere",
  opacity: disabled ? 0.5 : 1,
  ...SMALL,
});

// The page's mock and drop (its `?code=`, F41; read at each use: the panel outlives a navigation between drops).
const pageDrop = async () => {
  await apiReady();
  const mocks = window.__dropMocks;
  if (!mocks) throw new DemoError("The browser mock isn't running.");
  const code = normalizeDropCode(new URLSearchParams(window.location.search).get("code") ?? "");
  const dropId =
    Object.entries(mocks.db.drops).find(
      ([, drop]) => code !== null && drop.code && normalizeDropCode(drop.code) === code,
    )?.[0] ?? "";
  if (!Object.hasOwn(mocks.db.drops, dropId)) {
    throw new DemoError("No drop in the mock for this ?code=.");
  }
  return { mocks, dropId };
};

// The page's mock, on any screen (the simulated drop needs no `?id=`).
const pageMocks = async () => {
  await apiReady();
  const mocks = window.__dropMocks;
  if (!mocks) throw new DemoError("The browser mock isn't running.");
  return mocks;
};

const simFor = async (): Promise<SimulatedDrop> => {
  const mocks = await pageMocks();
  let drop = simsByMock.get(mocks);
  if (!drop) {
    let stage: SimStage | null = null;
    const created: SimulatedDrop = createSimulatedDrop({
      mocks,
      control: fakeLiveControl(mocks.liveScope),
      dropId: SIM_DROP,
      random: simRandom(),
      short: simShort(),
      onChange: () => {
        const next = created.state.stage;
        if (next !== stage) {
          stage = next;
          void appQueries?.invalidateQueries();
        }
        simListeners.forEach((listener) => listener());
      },
    });
    simsByMock.set(mocks, (drop = created));
  }
  return drop;
};
/** A demo room or event takes over the room: the simulated drop stops (one server at a time). */
const stopSim = async () => (await simFor()).stop();

/** `room`: in the live room (every section); otherwise Home's "Run a drop" only (F06h plan D7). */
export function LiveDemoPanel({ room = false }: { room?: boolean }) {
  const queryClient = useQueryClient();
  useEffect(() => {
    appQueries = queryClient;
  }, [queryClient]);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [state, setState] = useState<LiveDemoState>(INITIAL);
  const [sim, setSim] = useState<SimState | null>(null);
  const simText = sim ? simLine(sim) : null;
  const pill = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  const demoFor = async (): Promise<LiveDemo> => {
    const { mocks, dropId } = await pageDrop();
    let demos = demosByMock.get(mocks);
    if (!demos) demosByMock.set(mocks, (demos = new Map()));
    let demo = demos.get(dropId);
    if (!demo) {
      demo = createLiveDemo({
        mocks,
        control: fakeLiveControl(mocks.liveScope),
        dropId,
        // Above the simulated drop's seqs, or the room ignores the room's `you` (F06g review L1).
        seqFloor: () => simsByMock.get(mocks)?.highestSeq ?? 0,
      });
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
    if (next) {
      if (room) {
        void demoFor().then(
          (demo) => setState(demo.state),
          () => {},
        );
      }
      void simFor().then(
        (drop) => setSim(drop.state),
        () => {},
      );
    }
    setOpen(next);
  };

  /** Start or stop the simulated drop; the panel closes on a start so the room can be played. */
  const runSim = async (done: string, action: (drop: SimulatedDrop) => Promise<void> | void) => {
    setBusy(true);
    setNote(null);
    try {
      const drop = await simFor();
      await action(drop);
      void queryClient.invalidateQueries();
      setSim(drop.state);
      setNote(done);
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  // Each change of a running drop (a bid, a phase, the close) re-reads its line while the panel is mounted.
  useEffect(() => {
    const listener = () =>
      void simFor().then(
        (drop) => setSim(drop.state),
        () => {},
      );
    simListeners.add(listener);
    return () => {
      simListeners.delete(listener);
    };
  }, []);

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
          <span aria-hidden style={STYLES.pillText}>
            DEMO
          </span>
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
          {room ? (
            <p style={{ ...MUTED, margin: "4px 0 0" }}>
              Mock mode only. Room: <b>{state.room ?? "as it opened"}</b>
              {state.seq !== null && ` · seq ${state.seq}`} · next bid:{" "}
              <b>
                {state.answerUsed ? "placed" : answerLabel(state.answer)}
                {state.answerUsed && ` (${answerLabel(state.answer)} used)`}
              </b>
            </p>
          ) : (
            <p style={{ ...MUTED, margin: "4px 0 0" }}>
              Mock mode only. Room states, events and answers are in the live room&apos;s panel.
            </p>
          )}
          {note && (
            <p role="status" style={{ ...SMALL, margin: "8px 0 0" }}>
              {note}
            </p>
          )}

          <Section
            title="Run a drop"
            hint="The Galaxy A17, scheduled to start in 45 s (fast) or 2 min (real time): find it under Upcoming on Home, join it, wait in the waiting room, and play it to the result. Bots bid, the phases come, it closes at 0:00; your taps are answered by the mock, which keeps the balance. Postpone (before the start) moves the start on by the same lead: the drop stays upcoming, entries carry over, and the waiting room counts to the new start. Stop freezes the drop where it is (no start or close comes): run a new one. A demo room or event stops it; a reload ends it (the mock and the fake live server both back to the fixture). Keep the tab in front: a hidden tab slows its timers."
          >
            <Choice
              disabled={busy}
              onClick={() => {
                setOpen(false);
                void runSim("Simulated drop scheduled (fast)", startSim("fast"));
              }}
            >
              Fast drop (~2 min)
            </Choice>
            <Choice
              disabled={busy}
              onClick={() => {
                setOpen(false);
                void runSim("Simulated drop scheduled (real time)", startSim("real"));
              }}
            >
              Real-time drop
            </Choice>
            <Choice
              disabled={busy || sim?.stage !== "scheduled" || !sim.running}
              onClick={() =>
                void runSim("Simulated drop postponed", (drop) => {
                  // It may have started since the panel last looked (review L4): say so, not "postponed".
                  if (!drop.postpone())
                    throw new Error("The drop has already started: nothing to postpone.");
                })
              }
            >
              Postpone
            </Choice>
            <Choice
              disabled={busy || !sim?.running}
              onClick={() => void runSim("Simulated drop stopped", (drop) => drop.stop())}
            >
              Stop
            </Choice>
          </Section>
          {simText && (
            <p style={{ ...MUTED, margin: "8px 0 0" }} data-sim-status>
              {simText}
            </p>
          )}

          {room && <RoomSections busy={busy} state={state} run={run} />}
        </section>
      )}
    </div>
  );
}

/** The live room's own sections (F06e): its states, events and the next bid's answer. */
function RoomSections({
  busy,
  state,
  run,
}: {
  busy: boolean;
  state: LiveDemoState;
  run: (done: string, action: (demo: LiveDemo) => Promise<void> | void) => Promise<void>;
}) {
  return (
    <>
      <Section
        title="Room state"
        hint="Resets the mock to this room. The page reconnects (slower if you switch quickly). A reconnect the panel didn't cause (the tab hidden, the network) brings back the room as chosen: choose it again. Phase 1 (top-ups off): topup is the demo-low room. last-call: Last call, 0:10."
      >
        {PANEL_ROOMS.map((name) => (
          <Choice
            key={name}
            pressed={state.room === name}
            disabled={busy}
            onClick={() =>
              run(`Room → ${name}`, async (demo) => {
                await stopSim();
                await demo.chooseRoom(name);
              })
            }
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
            onClick={() =>
              run(`Pushed: ${EVENT_LABELS[name]}`, async (demo) => {
                await stopSim();
                await demo.pushEvent(name);
              })
            }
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
    </>
  );
}

/** "Run a drop": the tab's next loads keep the mock and the fake live server agreeing (F06h plan D1). */
const startSim = (speed: "fast" | "real") => (drop: SimulatedDrop) => {
  setSimFlag();
  return drop.start(speed);
};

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
