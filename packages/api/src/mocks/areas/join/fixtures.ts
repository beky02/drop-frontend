// The drops the sample user joined, and what she did in each.
import { DAY, ETB, FIXTURE_IDS, HOUR, LADDER, sum, type Sample } from "../sample";

/** What the user did in a drop; MyDropState is derived from it and the drop's ladder. */
export interface MyDrop {
  registeredAt: string;
  entryPaidSantim: number;
  bidsUsed: number;
  spentSantim: number;
}

export function createFixtures({ at }: Sample) {
  // Selam_42's bids 1–4 in the live drop, the last one (#4) at seq 309, before Meron_19 took the lead.
  const myDrops: Record<string, MyDrop> = {
    [FIXTURE_IDS.galaxy]: {
      registeredAt: at(-2 * HOUR),
      entryPaidSantim: ETB(10),
      bidsUsed: 4,
      spentSantim: ETB(10) + sum(LADDER.slice(0, 4)),
    },
    [FIXTURE_IDS.won]: {
      registeredAt: at(-3 * DAY - 3 * HOUR),
      entryPaidSantim: ETB(10),
      bidsUsed: 2,
      spentSantim: ETB(10) + sum(LADDER.slice(0, 2)),
    },
    [FIXTURE_IDS.lost]: {
      registeredAt: at(-2 * DAY - 5 * HOUR),
      entryPaidSantim: ETB(20),
      bidsUsed: 1,
      spentSantim: ETB(20) + LADDER[0]!,
    },
  };
  return { myDrops };
}
