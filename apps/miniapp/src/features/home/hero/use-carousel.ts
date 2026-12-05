"use client";

// The hero's motion (docs/drop-handoff-v3/FRONTEND.md §3.3–3.4; F78 plan D11–D16): 6 s a slide (a 5.04 s hold, a 0.96 s
// eased move), always forward through a copy of slide 1 and back to it with no rewind, paused while a finger, a mouse or
// keyboard focus is in it or while it can't be seen, restarting 3 s after the last pause ends, from the slide shown.
// Swipe (40 px or a flick, the track following the finger), dots and arrow keys move it. Reduced motion: no autoplay,
// and every change is instant. Its own timers, one at a time: not a clock (nothing here is server time).
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";

export const HOLD_MS = 5040;
export const MOVE_MS = 960;
/** Autoplay starts again this long after the last pause ends (a finger lifted, the mouse gone…). */
export const RESTART_MS = 3000;
export const EASE = "cubic-bezier(0.7, 0, 0.3, 1)";
/** A swipe this long moves one slide… */
export const SWIPE_PX = 40;
/** …or a quicker flick (px per ms) past the slop. */
export const FLICK_SPEED = 0.4;
/** Movement before a press counts as a drag (and its click is swallowed). */
const SLOP_PX = 8;

type Drag = { id: number; x: number; y: number; at: number; dx: number; horizontal: boolean };

export type Carousel = {
  /** The real slide shown (the copy counts as slide 1). */
  shown: number;
  /** Whether the copy of slide 1 is drawn after the last (a loop to go through). */
  withCopy: boolean;
  /** Slides as drawn: the real ones, then the copy (its index is `count`). */
  position: number;
  /** No move and no drag under way: only the slide at `position` can be seen (the others are hidden). */
  still: boolean;
  trackStyle: CSSProperties;
  dotStyle: (index: number) => CSSProperties;
  goTo: (index: number) => void;
  /** Spread on the region: the pauses it owns (touch, hover, focus), the arrows, the swipe. */
  handlers: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
    onPointerEnter: (event: PointerEvent<HTMLElement>) => void;
    onPointerLeave: (event: PointerEvent<HTMLElement>) => void;
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onBlur: (event: FocusEvent<HTMLElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
    onClickCapture: (event: MouseEvent<HTMLElement>) => void;
  };
};

export function useCarousel({
  count,
  reduced,
  outsidePaused,
}: {
  count: number;
  reduced: boolean;
  /** Off screen, a hidden page or the sign-in sheet open (use-pauses.ts). */
  outsidePaused: boolean;
}): Carousel {
  const withCopy = count > 1 && !reduced;
  const [{ position, animated, moving }, setState] = useState({
    position: 0,
    animated: false,
    moving: false,
  });
  const [touch, setTouch] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const drag = useRef<Drag | null>(null);
  /** A press that turned into a drag: its click is swallowed. */
  const dragged = useRef(false);
  /** A press in progress: the focus it gives a dot isn't keyboard focus (it would never let go on a phone). */
  const pressing = useRef(false);
  const paused = touch || hover || focus || outsidePaused;
  const playing = count > 1 && !reduced && !paused;
  /** How long until the next autoplay move, set by whatever happened last. */
  const delay = useRef(HOLD_MS);

  // A pause ending: the next move comes 3 s later, from the slide shown.
  const wasPaused = useRef(paused);
  useEffect(() => {
    if (wasPaused.current && !paused) delay.current = RESTART_MS;
    wasPaused.current = paused;
  }, [paused]);

  const dragging = dragX !== null;
  useEffect(() => {
    if (withCopy && position === count) {
      // On the copy of slide 1: back to the real one, with no transition, once the move has ended.
      if (dragging) return;
      const id = setTimeout(() => {
        // The rest of the 6 s (or a restart's 3 s, when a pause ended during the move).
        delay.current = Math.min(delay.current, HOLD_MS);
        setState({ position: 0, animated: false, moving: false });
      }, MOVE_MS);
      return () => clearTimeout(id);
    }
    if (!playing || dragging) return;
    const id = setTimeout(() => {
      delay.current = MOVE_MS + HOLD_MS;
      setState({
        position: withCopy ? position + 1 : (position + 1) % count,
        animated: true,
        moving: true,
      });
    }, delay.current);
    return () => clearTimeout(id);
  }, [position, playing, dragging, withCopy, count]);

  // A move has ended: the slides left behind can be hidden.
  useEffect(() => {
    if (!moving) return;
    const id = setTimeout(() => setState((state) => ({ ...state, moving: false })), MOVE_MS);
    return () => clearTimeout(id);
  }, [moving, position]);

  // Fewer slides than before (a read changed them): back inside the new range.
  const last = withCopy ? count : count - 1;
  const current = position > last ? 0 : position;
  const shown = count === 0 ? 0 : current % count;

  const jump = (to: number) => setState({ position: to, animated: false, moving: false });
  const move = (to: number) =>
    reduced ? jump(to) : setState({ position: to, animated: true, moving: true });
  const goTo = (index: number) =>
    // From the copy, a jump (a move would rewind across every slide).
    current === count ? jump(index) : move(index);
  const next = () => {
    if (count < 2) return;
    if (current === count) jump(1);
    else move(withCopy ? current + 1 : (current + 1) % count);
  };
  const prev = () => {
    if (count < 2) return;
    if (current === 0) jump(count - 1);
    else move(current - 1);
  };

  const endDrag = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const press = drag.current;
    pressing.current = false;
    setTouch(false);
    if (press === null || press.id !== event.pointerId) return;
    drag.current = null;
    if (!press.horizontal) return;
    setDragX(null);
    const dx = press.dx;
    const speed = Math.abs(dx) / Math.max(1, Date.now() - press.at);
    const far = Math.abs(dx) >= SWIPE_PX || (Math.abs(dx) > SLOP_PX && speed >= FLICK_SPEED);
    if (cancelled || !far) {
      // Springs back to the slide it left.
      setState((state) => ({ ...state, animated: !reduced, moving: !reduced }));
    } else if (dx < 0) next();
    else prev();
  };

  const handlers: Carousel["handlers"] = {
    onPointerDown: (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      pressing.current = true;
      dragged.current = false;
      setTouch(true);
      drag.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        at: Date.now(),
        dx: 0,
        horizontal: false,
      };
    },
    onPointerMove: (event) => {
      const press = drag.current;
      if (press === null || press.id !== event.pointerId || count < 2) return;
      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;
      if (!press.horizontal) {
        // Up or down first: the page scrolls (touch-action: pan-y), the hero doesn't follow.
        if (Math.abs(dy) > SLOP_PX && Math.abs(dy) >= Math.abs(dx)) {
          drag.current = null;
          return;
        }
        if (Math.abs(dx) <= SLOP_PX) return;
        press.horizontal = true;
        dragged.current = true;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // No capture (the pointer already gone): the drag still follows the moves the hero gets.
        }
      }
      press.dx = dx;
      // Back from slide 1: from its copy, so the last slide comes in from the left; on from the copy: from slide 1.
      if (withCopy && current === 0 && dx > 0) jump(count);
      else if (withCopy && current === count && dx < 0) jump(0);
      setDragX(dx);
    },
    onPointerUp: (event) => endDrag(event, false),
    onPointerCancel: (event) => endDrag(event, true),
    onPointerEnter: (event) => {
      if (event.pointerType === "mouse") setHover(true);
    },
    onPointerLeave: (event) => {
      if (event.pointerType === "mouse") setHover(false);
    },
    onFocus: () => {
      if (!pressing.current) setFocus(true);
    },
    onBlur: (event) => {
      // Still inside (a dot to the next): still focused.
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocus(false);
    },
    onKeyDown: (event) => {
      if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") prev();
      else return;
      event.preventDefault();
    },
    onClickCapture: (event) => {
      if (!dragged.current) return;
      dragged.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };

  const still = dragging || !animated || reduced;
  const trackStyle: CSSProperties = {
    transform: `translateX(calc(${-current * 100}% + ${dragX ?? 0}px))`,
    transition: still ? "none" : `transform ${MOVE_MS}ms ${EASE}`,
  };
  const dotStyle = (index: number): CSSProperties => ({
    height: 6,
    width: index === shown ? 18 : 6,
    backgroundColor: index === shown ? "var(--c-indigo)" : "var(--c-line-strong)",
    transition: still
      ? "none"
      : `width ${MOVE_MS}ms ${EASE}, background-color ${MOVE_MS}ms ${EASE}`,
  });

  return {
    shown,
    withCopy,
    position: current,
    still: !dragging && !moving,
    trackStyle,
    dotStyle,
    goTo,
    handlers,
  };
}
