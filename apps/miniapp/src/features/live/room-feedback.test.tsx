// F28 AC8 (F28b): the room's feedback — a vibration and a tone when the user is outbid and when the drop enters its
// Final or Last call phase, only while the device prefs' sound is on; opening the room already there says nothing.
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRoomFeedback, type RoomFeedbackInput } from "./room-feedback";

const sound = vi.hoisted(() => ({ playTone: vi.fn() }));
vi.mock("./room-sound", () => ({ playTone: sound.playTone }));

const vibrate = vi.fn();
beforeEach(() => {
  vibrate.mockReset();
  sound.playTone.mockReset();
  Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
});
afterEach(() => vi.restoreAllMocks());

const base: RoomFeedbackInput = {
  phaseKind: "HOT",
  leading: false,
  otherLeads: true,
  sound: true,
  who: "Selam_42",
};
const room = (input: Partial<RoomFeedbackInput> = {}) =>
  renderHook((props: RoomFeedbackInput) => useRoomFeedback(props), {
    initialProps: { ...base, ...input },
  });

describe("useRoomFeedback (F28 AC8)", () => {
  it("outbid: the user led and someone else leads now — a vibration and the outbid tone, once", () => {
    const hook = room({ leading: true, otherLeads: false });
    expect(vibrate).not.toHaveBeenCalled();
    hook.rerender({ ...base, leading: false, otherLeads: true });
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(sound.playTone).toHaveBeenCalledWith("outbid");
    hook.rerender({ ...base, leading: false, otherLeads: true }); // the same state again: nothing more
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(sound.playTone).toHaveBeenCalledTimes(1);
  });

  it("with sound off: no vibration and no tone, outbid or a new phase", () => {
    const hook = room({ leading: true, otherLeads: false, sound: false });
    hook.rerender({ ...base, leading: false, otherLeads: true, sound: false });
    hook.rerender({ ...base, phaseKind: "FINAL", sound: false });
    expect(vibrate).not.toHaveBeenCalled();
    expect(sound.playTone).not.toHaveBeenCalled();
  });

  it.each(["FINAL", "LAST"] as const)("entering %s: a vibration and the phase tone", (kind) => {
    const hook = room({ phaseKind: kind === "LAST" ? "FINAL" : "HOT" });
    hook.rerender({ ...base, phaseKind: kind });
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(sound.playTone).toHaveBeenCalledWith("phase");
  });

  it("opening the room already in FINAL, or already outbid, says nothing", () => {
    room({ phaseKind: "FINAL", leading: false, otherLeads: true });
    expect(vibrate).not.toHaveBeenCalled();
    expect(sound.playTone).not.toHaveBeenCalled();
  });

  it("no kind known yet (B26 not served) and then HOT: nothing; a kind lost and back to FINAL isn't a new phase", () => {
    const hook = room({ phaseKind: null });
    hook.rerender({ ...base, phaseKind: "HOT" });
    expect(vibrate).not.toHaveBeenCalled();
    const final = room({ phaseKind: "FINAL" });
    final.rerender({ ...base, phaseKind: null }); // a resubscribe: no snapshot kind for a moment
    final.rerender({ ...base, phaseKind: "FINAL" });
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("HOT, the kind lost for a moment (a resubscribe), then FINAL: that is entering FINAL", () => {
    const hook = room({ phaseKind: "HOT" });
    hook.rerender({ ...base, phaseKind: null });
    hook.rerender({ ...base, phaseKind: "FINAL" });
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(sound.playTone).toHaveBeenCalledWith("phase");
  });

  it("the user led, the two answers disagree for a moment, then another leads: still outbid", () => {
    const hook = room({ leading: true, otherLeads: false });
    hook.rerender({ ...base, leading: false, otherLeads: false });
    hook.rerender({ ...base, leading: false, otherLeads: true });
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(sound.playTone).toHaveBeenCalledWith("outbid");
  });

  it("a hand-over to another user: their room starts fresh, never 'outbid' for the last user's lead", () => {
    const hook = room({ leading: true, otherLeads: false, who: "Selam_42" });
    hook.rerender({ ...base, leading: false, otherLeads: true, who: "Abel_77" });
    expect(vibrate).not.toHaveBeenCalled();
    expect(sound.playTone).not.toHaveBeenCalled();
  });

  it("the lead moving between two other bidders isn't the user being outbid", () => {
    const hook = room({ leading: false, otherLeads: true });
    hook.rerender({ ...base, leading: false, otherLeads: true });
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("not leading and no other leader yet (the two answers disagree, F28a L1): never outbid", () => {
    const hook = room({ leading: true, otherLeads: false });
    hook.rerender({ ...base, leading: false, otherLeads: false });
    expect(vibrate).not.toHaveBeenCalled();
    hook.rerender({ ...base, leading: true, otherLeads: false }); // the user's own bid lands
    expect(vibrate).not.toHaveBeenCalled();
  });
});
