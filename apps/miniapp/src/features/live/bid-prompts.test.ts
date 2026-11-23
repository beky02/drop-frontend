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

describe('bid prompts: "Use free bids first?" once per user and drop (F06d D3, D7)', () => {
  it("the answer for that user and that drop only, kept across a reload; nothing before an answer", () => {
    const storage = memoryStorage();
    const prompts = createBidPrompts(() => storage);
    expect(prompts.freeFirst("u-selam", DROP)).toBeUndefined();
    prompts.chooseFree("u-selam", DROP, false);
    expect(prompts.freeFirst("u-selam", DROP)).toBe(false);
    expect(prompts.freeFirst("u-meron", DROP)).toBeUndefined();
    expect(prompts.freeFirst("u-selam", OTHER)).toBeUndefined();
    prompts.chooseFree("u-selam", OTHER, true);
    expect(createBidPrompts(() => storage).freeFirst("u-selam", OTHER)).toBe(true);
    expect(createBidPrompts(() => storage).freeFirst("u-selam", DROP)).toBe(false);
    // Only the answer: no amount, no token.
    expect(storage.getItem(`drop.bid.free.u-selam.${DROP}`)).toBe("0");
    expect(storage.getItem(`drop.bid.free.u-selam.${OTHER}`)).toBe("1");
  });

  it("without a user id nothing is read or kept; a value it didn't write reads as no answer", () => {
    const storage = memoryStorage();
    const prompts = createBidPrompts(() => storage);
    prompts.chooseFree(null, DROP, false);
    expect(prompts.freeFirst(null, DROP)).toBeUndefined();
    expect(storage.length).toBe(0);
    storage.setItem(`drop.bid.free.u-selam.${DROP}`, "yes");
    expect(prompts.freeFirst("u-selam", DROP)).toBeUndefined();
  });

  it("storage that refuses: the answer holds for the rest of this page (No can't loop), never throws", () => {
    const refusing = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    } as unknown as Storage;
    const prompts = createBidPrompts(() => refusing);
    expect(() => prompts.chooseFree("u-selam", DROP, false)).not.toThrow();
    expect(prompts.freeFirst("u-selam", DROP)).toBe(false);
  });
});

describe("bidStep: what a tap on the bid button opens (F06d D2, D4; F06b B13)", () => {
  const setup = () => {
    const storage = memoryStorage();
    return createBidPrompts(() => storage);
  };
  const tap = (over: Partial<Parameters<typeof bidStep>[1]> = {}) => ({
    owner: "u-selam",
    dropId: DROP,
    first: false,
    freeTokens: 2,
    ...over,
  });

  it("asks while free bids are held and this user hasn't answered for this drop", () => {
    const prompts = setup();
    expect(bidStep(prompts, tap())).toBe("ask");
    expect(bidStep(prompts, tap({ first: true }))).toBe("ask"); // before C1
    expect(bidStep(prompts, tap({ freeTokens: 0 }))).toBe("send");
    expect(bidStep(prompts, tap({ freeTokens: 0, first: true }))).toBe("c1");
  });

  it("once answered: C1 on a first bid until it is confirmed, otherwise the bid goes", () => {
    const prompts = setup();
    prompts.chooseFree("u-selam", DROP, false);
    expect(bidStep(prompts, tap({ first: true }))).toBe("c1");
    expect(bidStep(prompts, tap())).toBe("send");
    prompts.confirm("u-selam", DROP);
    expect(bidStep(prompts, tap({ first: true }))).toBe("send");
    // Another user on the phone, or another drop: asked for their own.
    expect(bidStep(prompts, tap({ owner: "u-meron" }))).toBe("ask");
    expect(bidStep(prompts, tap({ dropId: OTHER }))).toBe("ask");
  });

  it("no user id yet: no ask, the default (yes) applies; C1 still shows on a first bid", () => {
    const prompts = setup();
    expect(bidStep(prompts, tap({ owner: null }))).toBe("send");
    expect(bidStep(prompts, tap({ owner: null, first: true }))).toBe("c1");
  });
});
