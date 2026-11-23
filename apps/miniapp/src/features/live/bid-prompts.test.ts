import { describe, expect, it } from "vitest";
import { memoryStorage } from "../../test/app";
import { createBidPrompts } from "./bid-prompts";

const DROP = "d0000000-0000-4000-8000-000000000001";
const OTHER = "d0000000-0000-4000-8000-000000000002";

describe("bid prompts: C1 once per user and drop (F06b B13)", () => {
  it("confirmed for that user and that drop only, and kept across a reload of the tab", () => {
    const storage = memoryStorage();
    const prompts = createBidPrompts(() => storage);
    expect(prompts.confirmed("u-selam", DROP)).toBe(false);
    prompts.confirm("u-selam", DROP);
    expect(prompts.confirmed("u-selam", DROP)).toBe(true);
    expect(prompts.confirmed("u-meron", DROP)).toBe(false);
    expect(prompts.confirmed("u-selam", OTHER)).toBe(false);
    // A reload: a new store on the same sessionStorage.
    expect(createBidPrompts(() => storage).confirmed("u-selam", DROP)).toBe(true);
    // Only the flag: no amount, no token.
    expect(storage.getItem(`drop.bid.c1.u-selam.${DROP}`)).toBe("1");
  });

  it("without a user id nothing is confirmed or kept: C1 shows again", () => {
    const storage = memoryStorage();
    const prompts = createBidPrompts(() => storage);
    prompts.confirm(null, DROP);
    expect(prompts.confirmed(null, DROP)).toBe(false);
    expect(storage.length).toBe(0);
  });

  it("storage that refuses: confirmed for the rest of this page, never throws", () => {
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    } as unknown as Storage;
    const prompts = createBidPrompts(() => refusing);
    expect(() => prompts.confirm("u-selam", DROP)).not.toThrow();
    expect(prompts.confirmed("u-selam", DROP)).toBe(true);
  });
});
