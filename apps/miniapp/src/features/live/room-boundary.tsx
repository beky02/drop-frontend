"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";

/**
 * One part of the live room (the feed, the bar) that fails alone (F03b note): the kit throws `RangeError` on input the
 * contract doesn't bound (a malformed `at`, a phase count other than 1–4), and one bad row must not take the clock
 * and the button down. "Try again" renders the part again with what the socket has then. A class: React has no hook
 * for this.
 */
export class RoomBoundary extends Component<
  {
    children: ReactNode;
    /** What shows instead (default: the generic error with "Try again"); `null` for a part the room can do without. */
    fallback?: ReactNode;
  },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[live room] a part failed to render", error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return <GenericError busy={false} onRetry={() => this.setState({ failed: false })} />;
  }
}
