// The sheets' chunk and the buttons that open them (F90, review Q1): Share and See prices show only once the chunk is
// in, so a chunk that never comes leaves no button that does nothing; one failed load is asked for again.
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const SHEETS = { PricesSheetPart: () => null, ShareSheetPart: () => null };

async function probe() {
  const { useSheetsReady, LazyPricesSheet } = await import("./detail-sheets-lazy");
  function Probe() {
    return <p>{useSheetsReady() ? "ready" : "waiting"}</p>;
  }
  render(
    <>
      <Probe />
      <LazyPricesSheet open={false} drop={{} as never} onClose={() => {}} />
    </>,
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
}

afterEach(() => {
  vi.doUnmock("./detail-sheets");
  vi.resetModules();
});

describe("the sheets' chunk (review Q1)", () => {
  it("ready once the chunk is in", async () => {
    vi.resetModules();
    vi.doMock("./detail-sheets", () => SHEETS);
    await probe();
    expect(screen.getByText("ready")).toBeInTheDocument();
  });

  it("never ready when the chunk doesn't come: nothing offers to open the sheets, and the page stays", async () => {
    vi.resetModules();
    vi.doMock("./detail-sheets", () => {
      throw new Error("chunk gone");
    });
    await probe();
    expect(screen.getByText("waiting")).toBeInTheDocument();
  });
});
