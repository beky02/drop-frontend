import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { dropFromParams, useDropId, useV1DropId } from "./use-drop-id";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({ useSearchParams: () => search }));

const ID = "0b7a1c2e-4d5f-4a6b-8c9d-0e1f2a3b4c5d";
const at = (query: string) => {
  search = new URLSearchParams(query);
};

describe("useDropId (F21c; F25 resolves ?code= in it)", () => {
  it("?id= resolves to the drop", () => {
    at(`id=${ID}`);
    expect(renderHook(() => useDropId()).result.current).toEqual({ kind: "id", id: ID });
  });

  it("no ?id= and no ?code= is no drop", () => {
    at("sheet=join");
    expect(renderHook(() => useDropId()).result.current).toEqual({ kind: "none" });
  });

  it("an ?id= that isn't a drop id is not available", () => {
    for (const id of ["demo-drop", "", `${ID}x`]) {
      expect(dropFromParams(new URLSearchParams({ id }))).toEqual({ kind: "unavailable" });
    }
  });

  it("a ?code= is not available for now", () => {
    at("code=DR-7KQ2M");
    expect(renderHook(() => useDropId()).result.current).toEqual({ kind: "unavailable" });
  });

  it("a valid ?id= wins over a ?code=", () => {
    expect(dropFromParams(new URLSearchParams(`code=DR-7KQ2M&id=${ID}`))).toEqual({
      kind: "id",
      id: ID,
    });
  });
});

describe("useV1DropId (the V1 screens' string, until they're deleted)", () => {
  it("the id; null for no drop; '' for one that isn't available (every V1 screen reads it as not available)", () => {
    const v1 = (query: string) => {
      at(query);
      return renderHook(() => useV1DropId()).result.current;
    };
    expect(v1(`id=${ID}`)).toBe(ID);
    expect(v1("")).toBeNull();
    expect(v1("id=demo-drop")).toBe("");
    expect(v1("code=DR-7KQ2M")).toBe("");
  });
});
