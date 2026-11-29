import { describe, expect, it } from "vitest";
import { dropHref, helpHref, readDropRef } from "./links";

const ID = "0b7a1c2e-4d5f-4a6b-8c9d-0e1f2a3b4c5d";
/** What isn't a drop id: never linked, never read (V1's rule, F09 Q8). */
const NOT_IDS = [
  "",
  "demo-drop",
  `${ID}&sheet=join`,
  `${ID} `,
  "../wallet",
  "javascript:alert(1)",
  ID.slice(1),
];

describe("dropHref (F21c, ?id= until F23/F25 add ?code=)", () => {
  it("writes ?id= on the page's path, with the trailing slash the export writes pages with", () => {
    expect(dropHref("/drop", { id: ID })).toBe(`/drop/?id=${ID}`);
    expect(dropHref("/drop/joined", { id: ID })).toBe(`/drop/joined/?id=${ID}`);
    expect(dropHref("/claim/status", { id: ID })).toBe(`/claim/status/?id=${ID}`);
  });

  it("adds the extra query after the id, encoded", () => {
    expect(dropHref("/drop", { id: ID }, { sheet: "join" })).toBe(`/drop/?id=${ID}&sheet=join`);
    expect(dropHref("/drop", { id: ID }, { sheet: "a b&id=x" })).toBe(
      `/drop/?id=${ID}&sheet=a+b%26id%3Dx`,
    );
  });

  it("the extra query can't replace the drop", () => {
    const href = dropHref("/drop", { id: ID }, { id: "other" });
    expect(new URL(href!, "https://app.test").searchParams.getAll("id")).toEqual([ID]);
  });

  it("makes no link for an id that isn't a drop id", () => {
    for (const id of NOT_IDS) expect(dropHref("/drop", { id })).toBeNull();
  });
});

describe("readDropRef", () => {
  it("reads ?id=", () => {
    expect(readDropRef(new URLSearchParams(`id=${ID}`))).toEqual({ id: ID });
    expect(readDropRef(new URLSearchParams(`sheet=join&id=${ID}`))).toEqual({ id: ID });
  });

  it("refuses what isn't a drop id, and a ?code= (until F25 resolves codes)", () => {
    for (const id of NOT_IDS) expect(readDropRef(new URLSearchParams({ id }))).toBeNull();
    expect(readDropRef(new URLSearchParams(""))).toBeNull();
    expect(readDropRef(new URLSearchParams("code=DR-7KQ2M"))).toBeNull();
  });

  it("reads back what dropHref wrote", () => {
    const href = dropHref("/drop/bids", { id: ID }, { sheet: "share" })!;
    expect(readDropRef(new URL(href, "https://app.test").searchParams)).toEqual({ id: ID });
  });
});

describe("helpHref (I5, F34c)", () => {
  it("names the drop by its code; anything else is plain Help", () => {
    expect(helpHref("DR-7K2Q9")).toBe("/help/?code=DR-7K2Q9");
    expect(helpHref("dr-7k2q9")).toBe("/help/?code=DR-7K2Q9");
    expect(helpHref("0b7a1c2e-4d5f-4a6b-8c9d-0e1f2a3b4c5d")).toBe("/help/");
    expect(helpHref(null)).toBe("/help/");
  });
});
