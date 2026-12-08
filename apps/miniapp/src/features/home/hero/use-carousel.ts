"use client";

// The hero's motion (docs/drop-handoff-v3/FRONTEND.md §3.3–3.4; F78 plan D11–D16): 6 s a slide (a 5.04 s hold, a 0.96 s
// eased move), always forward through a copy of slide 1 and back to it with no rewind, paused while a finger, a mouse or
// keyboard focus is in it or while it can't be seen, restarting 3 s after the last pause ends, from the slide shown.
// Swipe (40 px or a flick, the track following the finger) and the arrow keys move it; the dots only show (F86).
// Reduced motion: no autoplay, and every change is instant. Its own timers, one at a time: not a clock (nothing here is
// server time).
import {
  useCallback,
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
/**
 * Focus this soon after a finger or a mouse is tap focus, not keyboard focus. Android focuses the tapped region (or a
 * slide's link) on the mouse-down it makes up after the finger lifts (review L2): counted as keyboard focus, it would
 * never let go.
 */
const TAP_FOCUS_MS = 1000;

/** The dot row's sizes: a dot's, and the shown slide's longer one (the phone's board 6/18; the desktop's 8/22, F93). */
export type DotSizes = { size: number; active: number };
export const PHONE_DOTS: DotSizes = { size: 6, active: 18 };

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
  dots = PHONE_DOTS,
}: {
  count: number;
  reduced: boolean;
  /** Off screen, a hidden page or the sign-in sheet open (use-pauses.ts). */
  outsidePaused: boolean;
  dots?: DotSizes;
}): Carousel {
  const withCopy = count > 1 && !reduced;
  // `step` counts the moves, so each one (a spring-back during a move too) gets its own 0.96 s before the slides left
  // behind are hidden (review L3).
  const [{ position, animated, moving, step }, setState] = useState({
    position: 0,
    animated: false,
    moving: false,
    step: 0,
  });
  const go = useCallback(
    (to: number, animate: boolean) =>
      setState((state) => ({
        position: to,
        animated: animate,
        moving: animate,
        step: state.step + 1,
      })),
    [],
  );
  const [touch, setTouch] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const drag = useRef<Drag | null>(null);
  /** A press that turned into a drag: its click is swallowed. */
  const dragged = useRef(false);
  /** When a finger or a mouse last went down or up (tap focus, TAP_FOCUS_MS). */
  const lastPointer = useRef(Number.NEGATIVE_INFINITY);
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
  // Fewer slides than before (a read changed them: the live drop ended, the winner aged out): back to slide 1, so the
  // timers count from a slide that exists (review L1).
  const last = withCopy ? count : count - 1;
  if (position > last && count > 0) go(0, false);
  const current = position > last ? 0 : position;
  const shown = count === 0 ? 0 : current % count;

  useEffect(() => {
    if (withCopy && position === count) {
      // On the copy of slide 1: back to the real one, with no transition, once the move has ended.
      if (dragging) return;
      const id = setTimeout(() => {
        // The rest of the 6 s (or a restart's 3 s, when a pause ended during the move).
        delay.current = Math.min(delay.current, HOLD_MS);
        go(0, false);
      }, MOVE_MS);
      return () => clearTimeout(id);
    }
    // Playing implies the copy (more than one slide, motion on): always one step forward.
    if (!playing || dragging || position > last) return;
    const id = setTimeout(() => {
      delay.current = MOVE_MS + HOLD_MS;
      go(position + 1, true);
    }, delay.current);
    return () => clearTimeout(id);
  }, [position, playing, dragging, withCopy, count, last, go]);

  // A move has ended: the slides left behind can be hidden.
  useEffect(() => {
    if (!moving) return;
    const id = setTimeout(() => setState((state) => ({ ...state, moving: false })), MOVE_MS);
    return () => clearTimeout(id);
  }, [moving, step]);

  const jump = (to: number) => go(to, false);
  const move = (to: number) => go(to, !reduced);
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
    lastPointer.current = Date.now();
    setTouch(false);
    if (press === null || press.id !== event.pointerId) return;
    drag.current = null;
    if (!press.horizontal) return;
    setDragX(null);
    const dx = press.dx;
    const speed = Math.abs(dx) / Math.max(1, Date.now() - press.at);
    const far = Math.abs(dx) >= SWIPE_PX || (Math.abs(dx) > SLOP_PX && speed >= FLICK_SPEED);
    if (cancelled || !far) {
      // Springs back to the slide it left, a move of its own.
      setState((state) => ({
        ...state,
        animated: !reduced,
        moving: !reduced,
        step: state.step + 1,
      }));
    } else if (dx < 0) next();
    else prev();
  };

  const handlers: Carousel["handlers"] = {
    onPointerDown: (event) => {
      // Any button: a right or middle press focuses the region too, and that's no keyboard focus (review Q2).
      lastPointer.current = Date.now();
      if (event.pointerType === "mouse" && event.button !== 0) return;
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
      if (event.pointerType !== "mouse") return;
      setHover(false);
      // A mouse press let go outside the hero (no pointerup here): no longer pressing (review Q4).
      if (event.buttons === 0) setTouch(false);
    },
    onFocus: () => {
      // Keyboard focus only: a tap's focus comes with (or, on Android, just after) its pointer events.
      if (Date.now() - lastPointer.current > TAP_FOCUS_MS) setFocus(true);
    },
    onBlur: (event) => {
      // Still inside (the region to a link in the slide): still focused.
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocus(false);
    },
    onKeyDown: (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      // From a slide's link: focus back on the region first, or the link's slide turns inert under it and focus falls
      // to the page (review Q3).
      if (event.target !== event.currentTarget) event.currentTarget.focus();
      if (event.key === "ArrowRight") next();
      else prev();
    },
    onClickCapture: (event) => {
      // A click from a key or a screen reader (`detail` 0) is never a drag's.
      if (!dragged.current || event.detail === 0) {
        dragged.current = false;
        return;
      }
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
    height: dots.size,
    width: index === shown ? dots.active : dots.size,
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
    handlers,
  };
}
