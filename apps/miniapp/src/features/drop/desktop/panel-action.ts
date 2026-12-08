// The desktop panel's one button (F95 plan D3): F27a's `detailBar` (unchanged, the phone bar's) read as the board's
// panel. Every state the phone bar has, in the panel's words; a guest sees the button a member would (Join · ETB 10 with
// "then bids from"), which opens the sign-in sheet and then this drop's join sheet (F79's flow, today's key), or that
// state's line when joining isn't open. Nothing here decides money: the fee is the bar's, which is the drop's.
import type { DetailBar } from "../cta";

export type PanelAction =
  /** The strong mint button "Join · ETB 10" / "Join live · ETB 10" with "then bids from"; a guest's opens sign-in. */
  | { kind: "join"; live: boolean; feeSantim: number; signIn: boolean }
  /** Joined, not started: the soft green "You're in · waiting room", to the waiting room. */
  | { kind: "waiting" }
  /** Joined and running: "Back to the live drop", to the room. */
  | { kind: "room" }
  /** No button: the state's line ("Joining opens …", "Joining has closed", paused, the demo balance's line). */
  | { kind: "line"; line: "low" | "opensAt" | "closed" | "paused"; at: string | null }
  /** Over: the banner and "See the result". */
  | { kind: "ended" }
  /** Signed out and no member's bar to show: today's "Log in or sign up". */
  | { kind: "signIn" };

/**
 * The panel's action from the page's bar. `asMember` is the bar as a signed-in member with no known balance would see
 * it, given only for a guest (`bar.kind === "signIn"`): its Join becomes the guest's sign-in button.
 */
export function panelAction(bar: DetailBar, asMember: DetailBar | null): PanelAction {
  const signIn = bar.kind === "signIn";
  const shown = signIn ? asMember : bar;
  switch (shown?.kind) {
    case "join":
      return { kind: "join", live: false, feeSantim: shown.feeSantim, signIn };
    case "joinLive":
      return { kind: "join", live: true, feeSantim: shown.feeSantim, signIn };
    case "joined":
      return { kind: "waiting" };
    case "enterLive":
      return { kind: "room" };
    case "low":
      return { kind: "line", line: "low", at: null };
    case "opensAt":
      return { kind: "line", line: "opensAt", at: shown.at };
    case "closed":
      return { kind: "line", line: "closed", at: null };
    case "paused":
      return { kind: "line", line: "paused", at: null };
    case "ended":
      return { kind: "ended" };
    case "signIn":
    case undefined:
      return { kind: "signIn" };
  }
}
