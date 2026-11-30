import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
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

describe("dropHref: by code only (F41; code required since contract 0.13.23)", () => {
  const CODE = "DR-7K2Q9";
  it("writes ?code= on the page's path, with the trailing slash the export writes pages with", () => {
    expect(dropHref("/drop", { id: ID, code: CODE })).toBe(`/drop/?code=${CODE}`);
    expect(dropHref("/drop/joined", { id: ID, code: CODE })).toBe(`/drop/joined/?code=${CODE}`);
    expect(dropHref("/claim/status", { id: ID, code: "dr7k2q9" })).toBe(
      `/claim/status/?code=${CODE}`,
    );
  });

  it("adds the extra query after the code, encoded", () => {
    expect(dropHref("/drop", { id: ID, code: CODE }, { sheet: "join" })).toBe(
      `/drop/?code=${CODE}&sheet=join`,
    );
    expect(dropHref("/drop", { id: ID, code: CODE }, { sheet: "a b&id=x" })).toBe(
      `/drop/?code=${CODE}&sheet=a+b%26id%3Dx`,
    );
  });

  it("the extra query can't add an id or another code", () => {
    const href = dropHref("/drop", { id: ID, code: CODE }, { id: ID, code: "DR-AAAAA" });
    const params = new URL(href!, "https://app.test").searchParams;
    expect(params.getAll("code")).toEqual([CODE]);
    expect(params.get("id")).toBeNull();
  });

  it("makes no link without a code, never one by id", () => {
    expect(dropHref("/drop", { id: ID })).toBeNull();
    expect(dropHref("/drop", { id: ID, code: null })).toBeNull();
    expect(dropHref("/drop", { id: ID, code: "not-a-code" })).toBeNull();
  });
});

describe("readDropRef (old shared links only, F41)", () => {
  it("reads ?id=", () => {
    expect(readDropRef(new URLSearchParams(`id=${ID}`))).toEqual({ id: ID });
    expect(readDropRef(new URLSearchParams(`sheet=join&id=${ID}`))).toEqual({ id: ID });
  });

  it("refuses what isn't a drop id, and a ?code= (until F25 resolves codes)", () => {
    for (const id of NOT_IDS) expect(readDropRef(new URLSearchParams({ id }))).toBeNull();
    expect(readDropRef(new URLSearchParams(""))).toBeNull();
    expect(readDropRef(new URLSearchParams("code=DR-7KQ2M"))).toBeNull();
  });

  it("an old shared link's ?id= is still read (to send it on to the drop's ?code=, F41)", () => {
    expect(readDropRef(new URLSearchParams(`id=${ID}&sheet=share`))).toEqual({ id: ID });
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

// F41 AC 1: no in-app link or e2e URL builds `?id=` for a drop. Allowed: stories (`/story/?id=`, a story, not a drop),
// the unrouted V1 Detail (it goes with its own backlog row), and the e2e test of an old shared link itself.
describe("no in-app link or e2e URL builds ?id= (F41 AC 1)", () => {
  const APP = join(__dirname, "..");
  const PAGES = join(__dirname, "../../app");
  const E2E = join(__dirname, "../../../../e2e");
  const ALLOWED = ["features/drop/detail-screen.tsx", "old-links.spec.ts"];
  // A template or a literal id, a string joined to one, or the params built or set with one (review Q2).
  const BUILDS_ID =
    /[?&]id=(\$\{|[0-9a-f]{8}-|demo-drop)|[?&]id="\s*\+|URLSearchParams\(\{\s*id\b|\.(set|append)\("id"/;
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return files(path);
      return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
    });

  it("finds none outside the named exceptions", () => {
    const found = [...files(APP), ...files(PAGES), ...files(E2E)].flatMap((path) =>
      ALLOWED.some((allowed) => path.endsWith(allowed))
        ? []
        : readFileSync(path, "utf8")
            .split("\n")
            .map((line, i) => ({ path, line: i + 1, text: line }))
            .filter(({ text }) => BUILDS_ID.test(text) && !text.includes("/story/?id=")),
    );
    expect(found.map(({ path, line, text }) => `${path}:${line}: ${text.trim()}`)).toEqual([]);
  });
});
