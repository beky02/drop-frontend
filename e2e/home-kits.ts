import type {} from "../packages/api/src/mocks/browser";

// Business kits in the mock's db for a Home spec (F93; the copy home-hero.spec.ts and home.spec.ts keep is BACKLOG's
// "one shared addKits", left for a task that may touch their screens). Runs in the page (`page.evaluate(addKits, n)`).

/**
 * Business kits (0.13.41, F83) put in the mock's db: copies of the upcoming LG TV drop with a KIT product and items, a
 * day and two days later, each with its own max (`maxSpendSantim`).
 */
export function addKits(count: number) {
  const db = window.__dropMocks!.db;
  const template = Object.values(db.drops).find((drop) => drop.status === "SCHEDULED")!;
  const kits = [
    {
      name: "Game zone kit",
      category: "GAMING",
      items: [
        [2, "Smart TV"],
        [2, "PS5"],
        [4, "Controller"],
      ],
    },
    {
      name: "Barber shop kit",
      category: "BARBER",
      items: [
        [2, "Barber chair"],
        [3, "Clipper set"],
        [1, "Mirror wall"],
      ],
    },
  ] as const;
  kits.slice(0, count).forEach((kit, i) => {
    const id = `00000000-0000-4000-8000-0000000c0de${i + 1}`;
    const slug = kit.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const startAt = new Date(Date.parse(template.startAt) + (i + 1) * 86_400_000).toISOString();
    db.drops[id] = {
      ...structuredClone(template),
      id,
      code: `DR-K1T0${i + 1}`,
      startAt,
      registrationClosesAt: startAt,
      registeredCount: i === 0 ? 3410 : 1980,
      product: {
        ...structuredClone(template.product),
        name: kit.name,
        category: kit.category,
        referencePriceSantim: i === 0 ? 23_000_000 : 12_000_000,
        image: `https://cdn.drop.test/products/${slug}.svg`,
        images: [`https://cdn.drop.test/products/${slug}.svg`],
        imageSmall: `https://cdn.drop.test/products/${slug}-small.svg`,
        imageMedium: `https://cdn.drop.test/products/${slug}-medium.svg`,
        kind: "KIT",
        items: kit.items.map(([qty, name]) => ({ qty, name })),
        // The contract's rules for a kit (0.13.45): `imagesSmall` one per entry in `images` (the first is `imageSmall`), a
        // KIT's highlights always empty; and no prize text (description, key facts, business ideas), as detail-mix.spec.ts.
        imagesSmall: [`https://cdn.drop.test/products/${slug}-small.svg`],
        description: null,
        keyFacts: [],
        highlights: [],
        businessIdeas: [],
      },
    };
  });
}
