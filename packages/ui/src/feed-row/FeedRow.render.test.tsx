import { act, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { FeedRow } from "./FeedRow";

// Counts every render of the row's avatar: it belongs to the row's body, so if a tick re-rendered the whole row (the
// ticker read in FeedRow instead of its age), it would render again (quality Q4, perf P2).
const renders = vi.hoisted(() => ({ avatar: 0 }));
vi.mock("./Avatar", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./Avatar")>();
  return {
    Avatar: (props: ComponentProps<typeof actual.Avatar>) => {
      renders.avatar += 1;
      return actual.Avatar(props);
    },
  };
});

const NOW = Date.UTC(2026, 10, 21, 18, 0, 0);
const iso = (ms: number) => new Date(ms).toISOString();

describe("FeedRow render scope", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    renders.avatar = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a tick re-renders only the age, not the row", () => {
    renderIntl(
      <ul>
        <FeedRow
          kind="bidder"
          handle="Meron_19"
          phoneMask={null}
          seq={1}
          at={iso(NOW)}
          serverOffsetMs={0}
        />
      </ul>,
    );
    const afterMount = renders.avatar;
    act(() => vi.advanceTimersByTime(2_000));
    expect(screen.getByText("2 s ago")).toBeInTheDocument();
    expect(renders.avatar).toBe(afterMount);
  });

  it("a new bid above it doesn't re-render a row whose props didn't change", () => {
    const rows = (seqs: number[]) => (
      <ul>
        {seqs.map((seq) => (
          <FeedRow
            key={seq}
            kind="bidder"
            handle={"Bidder_" + seq}
            phoneMask={null}
            seq={seq}
            at={iso(NOW - seq)}
            serverOffsetMs={0}
          />
        ))}
      </ul>
    );
    const { rerender } = renderIntl(rows([2, 1]));
    const afterMount = renders.avatar;
    rerender(rows([3, 2, 1]));
    expect(renders.avatar).toBe(afterMount + 1); // only the new row
  });
});
