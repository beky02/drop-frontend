// F94 plan D19 (backlog F93 Q2 + F90 Q8): the one lazy boundary — holding while the chunk loads, the chunk once in, and
// the fallback (with one `onFail`) when it can't load.
import { render, screen } from "@testing-library/react";
import { lazy } from "react";
import { describe, expect, it, vi } from "vitest";
import { LazyBoundary } from "./lazy-boundary";

describe("LazyBoundary (F94 plan D19)", () => {
  it("holding while the chunk loads, then the chunk", async () => {
    let done: (module: { default: () => React.ReactNode }) => void = () => {};
    const Part = lazy(() => new Promise<{ default: () => React.ReactNode }>((ok) => (done = ok)));
    render(
      <LazyBoundary holding={<p>holding</p>} fallback={<p>fallback</p>}>
        <Part />
      </LazyBoundary>,
    );
    expect(screen.getByText("holding")).toBeInTheDocument();
    done({ default: () => <p>the chunk</p> });
    expect(await screen.findByText("the chunk")).toBeInTheDocument();
    expect(screen.queryByText("holding")).toBeNull();
  });

  it("a chunk that fails: the fallback in its place, onFail once, no error page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onFail = vi.fn();
    const Part = lazy(() => Promise.reject(new Error("ChunkLoadError")));
    render(
      <div>
        <p>the rest of the page</p>
        <LazyBoundary holding={<p>holding</p>} fallback={<p>fallback</p>} onFail={onFail}>
          <Part />
        </LazyBoundary>
      </div>,
    );
    expect(await screen.findByText("fallback")).toBeInTheDocument();
    expect(screen.getByText("the rest of the page")).toBeInTheDocument();
    expect(onFail).toHaveBeenCalledTimes(1);
  });

  it("no fallback given: nothing in the failed chunk's place", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const Part = lazy(() => Promise.reject(new Error("ChunkLoadError")));
    const { container } = render(
      <LazyBoundary>
        <Part />
      </LazyBoundary>,
    );
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
