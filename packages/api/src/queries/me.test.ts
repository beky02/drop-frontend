// The me area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { queryKeys } from "./keys";
import * as me from "./me";
import { writeSavedPreferences } from "./me";
import { describeQueries } from "./test-kit";

describeQueries("me", me, {
  meQuery: (api) => me.meQuery(api),
  myDropsQuery: (api) => me.myDropsQuery(api, "active"),
  myDropsPagesQuery: (api) => me.myDropsPagesQuery(api, "finished"),
});

describe("writeSavedPreferences (F57b): a preferences PATCH's answer written into /me", () => {
  const meBefore = {
    handle: "Selam_42",
    preferences: { locale: "en", homeChecklistHidden: false, smsReminders: false },
    onboarding: { checklistHidden: false, dropJoined: true },
    limits: { todaySpentSantim: 23_500 },
  };
  const saved = { locale: "en", homeChecklistHidden: true, smsReminders: false };
  const write = (client: QueryClient) => writeSavedPreferences(client, saved as never);

  it("writes the saved preferences and onboarding.checklistHidden with them (the contract's rule, review C1); nothing else", async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.me, meBefore, { updatedAt: 1_000 });
    await write(client);
    expect(client.getQueryData(queryKeys.me)).toEqual({
      ...meBefore,
      preferences: saved,
      onboarding: { checklistHidden: true, dropJoined: true },
    });
    expect(client.getQueryState(queryKeys.me)?.dataUpdatedAt).toBe(1_000); // the rest keeps its age
  });

  it("keeps another write's stale mark (a join's, a close's) for /me's next reader (review M2/Q1)", async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.me, meBefore);
    await client.invalidateQueries({ queryKey: queryKeys.me, refetchType: "none" });
    await write(client);
    expect(client.getQueryState(queryKeys.me)?.isInvalidated).toBe(true);
  });

  it("a /me read another write started is cancelled for the answer, then read again (review Q1)", async () => {
    const client = new QueryClient();
    let reads = 0;
    let release!: () => void;
    const observer = new QueryObserver<typeof meBefore>(client, {
      queryKey: queryKeys.me,
      queryFn: () => {
        reads += 1;
        return reads === 1
          ? Promise.resolve(meBefore)
          : new Promise((resolve) => (release = () => resolve({ ...meBefore, handle: "Renamed" })));
      },
      staleTime: Infinity,
    });
    const stop = observer.subscribe(() => {});
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toEqual(meBefore));
    void client.invalidateQueries({ queryKey: queryKeys.me }); // a rename's re-read, on its way
    await write(client);
    expect(reads).toBe(3); // the read in flight cancelled, then started again
    release();
    await vi.waitFor(() => expect(observer.getCurrentResult().data?.handle).toBe("Renamed"));
    stop();
  });
});
