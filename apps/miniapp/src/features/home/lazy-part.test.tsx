// F77 review Q1: a lazy part whose chunk fails renders nothing; the rest of the page stays.
import { render, screen } from "@testing-library/react";
import { lazy } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LazyPart } from "./lazy-part";

afterEach(() => vi.restoreAllMocks());

describe("LazyPart (F77)", () => {
  it("a chunk that fails to load: nothing in its place, the page beside it stays", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {}); // React reports the caught error
    const Broken = lazy(() => Promise.reject(new Error("ChunkLoadError")));
    render(
      <main>
        <p>the cards</p>
        <LazyPart>
          <Broken />
        </LazyPart>
      </main>,
    );
    expect(await screen.findByText("the cards")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByText("the cards")).toBeInTheDocument();
    expect(screen.getByRole("main").childElementCount).toBe(1);
  });

  it("a chunk that loads: its part shows", async () => {
    const Part = lazy(() => Promise.resolve({ default: () => <p>the footer</p> }));
    render(
      <LazyPart>
        <Part />
      </LazyPart>,
    );
    expect(await screen.findByText("the footer")).toBeInTheDocument();
  });
});
