import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { setMedia } from "../test/setup";
import { REDUCED_MOTION, useReducedMotion } from "./use-reduced-motion";

function Probe() {
  return <p>{useReducedMotion() ? "reduce" : "motion"}</p>;
}

describe("useReducedMotion", () => {
  it("follows prefers-reduced-motion, including a change while mounted", () => {
    render(<Probe />);
    expect(screen.getByText("motion")).toBeInTheDocument();
    act(() => setMedia(REDUCED_MOTION));
    expect(screen.getByText("reduce")).toBeInTheDocument();
    act(() => setMedia(REDUCED_MOTION, false));
    expect(screen.getByText("motion")).toBeInTheDocument();
  });
});
