import { describe, expect, it } from "vitest";
import { memoryStorage } from "../../test/app";
import { bidStep, createBidPrompts } from "./bid-prompts";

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
    // Only the flag: no amount.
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

describe("bidStep: what a tap on the bid button opens (F06b B13; F13: no free-bid ask)", () => {
  const setup = () => {
    const storage = memoryStorage();
    return createBidPrompts(() => storage);
  };
  const tap = (over: Partial<Parameters<typeof bidStep>[1]> = {}) => ({
    owner: "u-selam",
    dropId: DROP,
    first: false,
    ...over,
  });

  it("C1 on a first bid until it is confirmed, otherwise the bid goes", () => {
    const prompts = setup();
    expect(bidStep(prompts, tap({ first: true }))).toBe("c1");
    expect(bidStep(prompts, tap())).toBe("send");
    prompts.confirm("u-selam", DROP);
    expect(bidStep(prompts, tap({ first: true }))).toBe("send");
    // Another user on the phone, or another drop: their own C1.
    expect(bidStep(prompts, tap({ owner: "u-meron", first: true }))).toBe("c1");
    expect(bidStep(prompts, tap({ dropId: OTHER, first: true }))).toBe("c1");
  });

  it("no user id yet: C1 still shows on a first bid, a later bid goes", () => {
    const prompts = setup();
    expect(bidStep(prompts, tap({ owner: null }))).toBe("send");
    expect(bidStep(prompts, tap({ owner: null, first: true }))).toBe("c1");
  });
});
