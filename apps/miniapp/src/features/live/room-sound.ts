"use client";

// The room's tones (F28b plan D2): the design has no sound asset, so a short one is synthesised with Web Audio — two
// quick falling notes when outbid, one rising for a Final or Last call phase. Nothing to load. A WebView starts audio
// only after a user gesture, so the room calls `unlockSound()` on its first tap; until then, and wherever audio can't
// start, `playTone()` plays nothing and never throws. One context for the page. A designed sound replaces this file.

export type Tone = "outbid" | "phase";

/** Each tone's notes: frequency in Hz, start and length in seconds from now. */
const NOTES: Record<Tone, readonly { hz: number; at: number; s: number }[]> = {
  outbid: [
    { hz: 880, at: 0, s: 0.09 },
    { hz: 660, at: 0.12, s: 0.12 },
  ],
  phase: [{ hz: 660, at: 0, s: 0.16 }],
};
/** Quiet: a cue, not an alarm. */
const VOLUME = 0.08;

type Ctx = AudioContext;
let context: Ctx | null = null;

function audioContext(): Ctx | null {
  if (context) return context;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    context = Ctor ? new Ctor() : null;
  } catch {
    context = null;
  }
  return context;
}

/** On a user gesture (the room's first tap): creates or resumes the page's audio, so later tones can play. */
export function unlockSound(): void {
  try {
    const ctx = audioContext();
    if (ctx && ctx.state === "suspended") void ctx.resume().catch(() => {});
  } catch {
    // Sound is a nicety: nothing to recover.
  }
}

/** Plays `tone` now, if the page's audio is running (unlocked); otherwise nothing. */
export function playTone(tone: Tone): void {
  try {
    const ctx = context;
    if (!ctx || ctx.state !== "running") return;
    const start = ctx.currentTime;
    for (const note of NOTES[tone]) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = note.hz;
      gain.gain.setValueAtTime(VOLUME, start + note.at);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.at + note.s);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start + note.at);
      oscillator.stop(start + note.at + note.s);
    }
  } catch {
    // Sound is a nicety: nothing to recover.
  }
}

/** Tests only: forget the page's context. */
export function resetSoundForTests(): void {
  context = null;
}
