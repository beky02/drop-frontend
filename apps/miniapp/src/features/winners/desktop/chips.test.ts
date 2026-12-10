// F100b: the desktop Winners' chips (0.13.46 `filters`), as pure rules: the URL's `?type=` ↔ the chip, and the row the
// page draws (All first, then the server's entries in its order with their counts; the URL's chip kept when not listed;
// no row for null or absent filters unless the URL names a chip; never All alone).
import { describe, expect, it } from "vitest";
import { CHIP_KEY, chipFromParam, chipRow, paramOf } from "./chips";

describe("chipFromParam / paramOf", () => {
  it("?type= is the chip in lower case; kit is the Kits chip; anything else is All", () => {
    expect(chipFromParam("phone")).toBe("PHONE");
    expect(chipFromParam("appliance")).toBe("APPLIANCE");
    expect(chipFromParam("kit")).toBe("kit");
    for (const param of [null, "", "PHONE", "Phone", "shoes", "all", "product", "kits"]) {
      expect([param, chipFromParam(param)]).toEqual([param, null]);
    }
    expect([paramOf("TV"), paramOf("kit"), paramOf(null)]).toEqual(["tv", "kit", null]);
  });

  it("every chip has its label key, All included", () => {
    expect(Object.keys(CHIP_KEY).sort()).toEqual(
      [
        "all",
        "kit",
        "PHONE",
        "TV",
        "APPLIANCE",
        "AIRTIME",
        "OTHER",
        "GAMING",
        "BARBER",
        "CAFE",
        "JUICE",
        "TAILORING",
      ].sort(),
    );
  });
});

describe("chipRow", () => {
  const filters = [
    { category: "PHONE" as const, count: 58 },
    { category: "TV" as const, count: 31 },
    { kind: "kit" as const, count: 12 },
  ];

  it("All first (no count: the server sends none), then each entry in the server's order with its count", () => {
    expect(chipRow(filters, null)).toEqual([
      { chip: null },
      { chip: "PHONE", count: 58 },
      { chip: "TV", count: 31 },
      { chip: "kit", count: 12 },
    ]);
  });

  it("the URL's chip stays when filters doesn't list it yet (up to 10 s behind), at the end and without a count", () => {
    expect(chipRow(filters, "APPLIANCE")).toEqual([
      { chip: null },
      { chip: "PHONE", count: 58 },
      { chip: "TV", count: 31 },
      { chip: "kit", count: 12 },
      { chip: "APPLIANCE" },
    ]);
    expect(chipRow(filters, "TV")).toHaveLength(4);
  });

  it("null filters: no row; but a chip in the URL keeps All and itself, so the filter can be undone", () => {
    expect(chipRow(null, null)).toBeNull();
    expect(chipRow(null, "TV")).toEqual([{ chip: null }, { chip: "TV" }]);
  });

  it("absent filters (a server before 0.13.46, which ignores the chip too): no row, whatever the URL (review S2)", () => {
    expect(chipRow(undefined, null)).toBeNull();
    expect(chipRow(undefined, "kit")).toBeNull();
    expect(chipRow(undefined, "TV")).toBeNull();
  });

  it("no winners ([]): no row (All alone is no choice); an entry with neither member or an unknown category is left out", () => {
    expect(chipRow([], null)).toBeNull();
    expect(
      chipRow(
        [
          { count: 4 } as never,
          { category: "SHOES", count: 2 } as never,
          { category: "TV", count: 1 },
        ],
        null,
      ),
    ).toEqual([{ chip: null }, { chip: "TV", count: 1 }]);
    expect(chipRow([{ category: "SHOES", count: 2 } as never], null)).toBeNull();
  });
});
