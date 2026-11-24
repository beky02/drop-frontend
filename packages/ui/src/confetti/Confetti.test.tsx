import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { REDUCED_MOTION } from "../hooks/use-reduced-motion";
import { setMedia } from "../test/setup";
import { CONFETTI_PIECES, Confetti } from "./Confetti";

afterEach(() => setMedia(REDUCED_MOTION, false));

const pieces = (container: HTMLElement) => container.querySelectorAll("[data-confetti] > span");

describe("Confetti (D1's restrained celebration)", () => {
  it("is decoration only: hidden from assistive tech, never in the way of a tap, a handful of pieces", () => {
    const { container } = render(<Confetti />);
    const layer = container.querySelector("[data-confetti]");
    expect(layer).toHaveAttribute("aria-hidden", "true");
    expect(layer).toHaveClass("pointer-events-none");
    expect(pieces(container)).toHaveLength(CONFETTI_PIECES);
    expect(CONFETTI_PIECES).toBeLessThanOrEqual(16);
    // Each piece falls once (no `infinite`), and only where motion is allowed.
    for (const piece of pieces(container))
      expect(piece).toHaveClass("motion-safe:animate-confetti");
  });

  it("uses no token kept for one meaning: not the tag's yellow, not the Final phase's red (design-spec §2)", () => {
    const { container } = render(<Confetti />);
    const classes = [...pieces(container)].flatMap((piece) => [...piece.classList]);
    expect(classes.filter((name) => /^bg-(tag|phase-4|final-bg)$/.test(name))).toEqual([]);
    expect(classes.filter((name) => name.includes("["))).toEqual([]);
  });

  it("plays once: gone after every piece has fallen, and a re-render doesn't start it again", () => {
    const { container, rerender } = render(<Confetti />);
    const all = [...pieces(container)];
    for (const piece of all.slice(0, -1)) fireEvent.animationEnd(piece);
    expect(pieces(container)).toHaveLength(CONFETTI_PIECES);
    fireEvent.animationEnd(all.at(-1)!);
    expect(container.querySelector("[data-confetti]")).toBeNull();
    rerender(<Confetti />);
    expect(container.querySelector("[data-confetti]")).toBeNull();
  });

  it("renders nothing under prefers-reduced-motion, also when it is switched on while shown", () => {
    setMedia(REDUCED_MOTION);
    const first = render(<Confetti />);
    expect(first.container.querySelector("[data-confetti]")).toBeNull();
    first.unmount();

    setMedia(REDUCED_MOTION, false);
    const { container } = render(<Confetti />);
    expect(container.querySelector("[data-confetti]")).not.toBeNull();
    act(() => setMedia(REDUCED_MOTION));
    expect(container.querySelector("[data-confetti]")).toBeNull();
  });
});
