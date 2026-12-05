// The hero's tests' rows (F78): contract-shaped drops and winners, each test overriding what it checks. Tests only.
import type { Schemas } from "@drop/api";

type Drop = Schemas["DropSummary"];
type Winner = Schemas["Winner"];

/** 5 Dec 2026, 18:00 in Addis Ababa (UTC+3). */
export const NOW = Date.UTC(2026, 11, 5, 15, 0);
export const DAY = 86_400_000;

let n = 0;
export const drop = (
  over: Partial<Drop> & {
    name?: string;
    category?: Schemas["ProductCategory"];
    worth?: number;
  } = {},
): Drop => {
  const { name, category = "PHONE", worth = 3_500_000, ...rest } = over;
  n += 1;
  const id = `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  return {
    id,
    code: `DR-7K${String(n % 1000).padStart(3, "0")}`,
    status: "SCHEDULED",
    startAt: new Date(NOW + 3 * 3_600_000).toISOString(),
    postponedFromStartAt: null,
    registrationOpensAt: new Date(NOW - DAY).toISOString(),
    joinOpen: true,
    product: {
      name: name ?? `Drop ${n}`,
      image: "https://cdn.drop.test/x.svg",
      category,
      referencePriceSantim: worth,
      kind: "PRODUCT",
      items: [],
    },
    entryFeeSantim: 1000,
    maxSpendSantim: 16_800,
    registeredCount: 100,
    ...rest,
  } as Drop;
};

export const winner = (over: Partial<Winner> = {}): Winner => {
  n += 1;
  return {
    dropId: `w0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    code: "DR-3M8XA",
    productName: "Tecno Spark 30",
    image: "https://cdn.drop.test/products/tecno.svg",
    imageSmall: null,
    imageMedium: null,
    referencePriceSantim: 1_650_000,
    category: "PHONE",
    kind: "PRODUCT",
    registeredCount: 980,
    entryFeeSantim: 1000,
    winnerHandle: "Hana_08",
    winnerPhoneMask: null,
    winnerBidsUsed: 5,
    winnerSpentSantim: 3800,
    closedAt: new Date(NOW - DAY).toISOString(),
    deliveryPhotoUrl: null,
    deliveryStatus: null,
    ...over,
  };
};
