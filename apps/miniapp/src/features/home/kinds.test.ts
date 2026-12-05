// F83 AC 2 (plan D1): kits and products split on the client from the same list read, a missing kind read as a product.
import { describe, expect, it } from "vitest";
import { drop } from "./hero/test-data";
import { isKit, kitItems, onlyKits, onlyProducts } from "./kinds";

const kit = (name: string) =>
  drop({
    name,
    product: {
      name,
      image: "https://cdn.drop.test/kit.svg",
      category: "GAMING",
      referencePriceSantim: 23_000_000,
      kind: "KIT",
      items: [
        { qty: 2, name: "Smart TV" },
        { qty: 2, name: "PS5" },
      ],
    },
  });

describe("kinds on Home (F83 plan D1)", () => {
  it("a KIT goes to the kits, a PRODUCT and a missing kind (a 0.13.40 answer) to the products", () => {
    const phone = drop({ name: "Phone" });
    const game = kit("Game zone kit");
    const old = drop({ name: "Old server" });
    // A 0.13.40 server leaves out `kind` and `items`.
    delete (old.product as Partial<typeof old.product>).kind;
    delete (old.product as Partial<typeof old.product>).items;
    const page = { items: [phone, game, old], nextCursor: null };
    expect(onlyKits(page).items).toEqual([game]);
    expect(onlyProducts(page).items).toEqual([phone, old]);
    expect(onlyProducts(page).nextCursor).toBeNull();
    expect(isKit(old)).toBe(false);
    expect(kitItems(old)).toEqual([]);
    expect(kitItems(game)).toHaveLength(2);
  });
});
