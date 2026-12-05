// F75b: what a card knows of its drop's end from the drop's own cache (a close's facts, a read): no slot for it.
import { queryKeys } from "@drop/api";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { endedInCache } from "./ended-drop";

const ID = "e0000000-0000-4000-8000-000000000001";

describe("endedInCache (F75b)", () => {
  it("a status past the live phase ends it; LIVE, PAUSED, SCHEDULED or nothing cached doesn't", () => {
    const client = new QueryClient();
    expect(endedInCache(client, ID)).toBe(false);
    for (const status of ["SCHEDULED", "LIVE", "PAUSED"]) {
      client.setQueryData(queryKeys.drop(ID), { id: ID, status });
      expect(endedInCache(client, ID)).toBe(false);
    }
    for (const status of [
      "AWARDED",
      "NO_WINNER",
      "CANCELLED",
      "FULFILLED",
      "FORFEITED",
      "CLOSED",
    ]) {
      client.setQueryData(queryKeys.drop(ID), { id: ID, status });
      expect(endedInCache(client, ID)).toBe(true);
    }
  });
});
