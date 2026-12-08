import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { fakeLive, scopeFor, useLiveScope } from "./live";

// The Drops tab's week for the e2e specs (F92's setup, shared with the desktop page's since F94): the drops put in the
// mock's db at times worked out from the real clock (the fake live server's pongs are the app's server time), in Addis
// days, and the test's own fake live scope answering as drop-backend does.

const DAY = 86_400_000;
const ADDIS = 3 * 3_600_000;
const { galaxy, lgTv } = FIXTURE_IDS;

/** `day` days from today, `hh:mm` in Addis, as an ISO time. */
export function addisAt(nowMs: number, day: number, hh: number, mm = 0): string {
  const local = new Date(nowMs + ADDIS);
  const midnight =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - ADDIS;
  return new Date(midnight + day * DAY + (hh * 60 + mm) * 60_000).toISOString();
}

/**
 * Today's TV: 20:00 Addis while that is 10 minutes ahead or more, else up to 30 minutes from now, held to today's 23:58
 * and at least a minute ahead: still today (and Tonight) until 23:59 Addis (review Q2).
 */
export function tonightAt(nowMs: number): string {
  const eight = addisAt(nowMs, 0, 20);
  if (Date.parse(eight) - nowMs >= 10 * 60_000) return eight;
  const lastToday = Date.parse(addisAt(nowMs, 0, 23, 58));
  return new Date(Math.max(nowMs + 60_000, Math.min(nowMs + 30 * 60_000, lastToday))).toISOString();
}

export type Extra = {
  id: string;
  code: string;
  name: string;
  startAt: string;
  category: string;
  kit?: [number, string][];
  joined?: boolean;
  price: number;
  players: number;
};

/** The board's week: the TV tonight (joined), then a blender, a phone (joined) and two kits later in the week. */
export function boardWeek(nowMs: number): Extra[] {
  return [
    {
      id: "00000000-0000-4000-8000-0000000f9201",
      code: "DR-F92B1",
      name: "Philips blender, 2 L",
      startAt: addisAt(nowMs, 1, 19, 30),
      category: "APPLIANCE",
      price: 950_000,
      players: 640,
    },
    {
      id: "00000000-0000-4000-8000-0000000f9202",
      code: "DR-F92B2",
      name: "Tecno Spark 40, 128 GB",
      startAt: addisAt(nowMs, 3, 20),
      category: "PHONE",
      joined: true,
      price: 1_800_000,
      players: 1120,
    },
    {
      id: "00000000-0000-4000-8000-0000000f9203",
      code: "DR-F92B3",
      name: "Game zone kit",
      startAt: addisAt(nowMs, 4, 20),
      category: "GAMING",
      kit: [
        [2, "TV"],
        [2, "PS5"],
        [4, "Controller"],
      ],
      price: 23_000_000,
      players: 3410,
    },
    {
      id: "00000000-0000-4000-8000-0000000f9204",
      code: "DR-F92B4",
      name: "Barber shop kit",
      startAt: addisAt(nowMs, 6, 20),
      category: "BARBER",
      kit: [
        [2, "Chair"],
        [2, "Clipper set"],
        [1, "Mirror and hair dryer"], // a name too long for a tile's chip: it wraps inside it
      ],
      price: 12_000_000,
      players: 1980,
    },
    {
      // Day 7: past the week, never shown.
      id: "00000000-0000-4000-8000-0000000f9205",
      code: "DR-F92B5",
      name: "Next week's fridge",
      startAt: addisAt(nowMs, 7, 20),
      category: "APPLIANCE",
      price: 4_000_000,
      players: 90,
    },
  ];
}

/** Six more products across days 1–6: 10 later drops, one section per day (plan D3). */
export function moreWeek(nowMs: number): Extra[] {
  return [1, 2, 2, 3, 5, 6].map((day, i) => ({
    id: `00000000-0000-4000-8000-0000000f93${String(i).padStart(2, "0")}`,
    code: `DR-F93C${i}`,
    name: `Smart TV ${i + 1}`,
    startAt: addisAt(nowMs, day, 18 + (i % 3)),
    category: "TV",
    price: 6_000_000,
    players: 300 + i * 50,
  }));
}

/**
 * A drop whose start passed but the server hasn't said LIVE: Today, "Starting…", and the heading Today, not Tonight. Its
 * start is today, already passed and before 17:00 Addis at any hour: five minutes ago, held to today's 00:00 and 16:59
 * (review Q1).
 */
export function startingWeek(nowMs: number): Extra[] {
  const passed = Math.min(nowMs - 5 * 60_000, Date.parse(addisAt(nowMs, 0, 16, 59)));
  return [
    {
      id: "00000000-0000-4000-8000-0000000f9401",
      code: "DR-F94S1",
      name: "Hisense fridge, 300 L",
      startAt: new Date(Math.max(Date.parse(addisAt(nowMs, 0, 0)), passed)).toISOString(),
      category: "APPLIANCE",
      price: 3_500_000,
      players: 410,
    },
  ];
}

export type Setup = {
  extras: Extra[];
  tvAt: string | null;
  tvJoined: boolean;
  galaxyJoined: boolean;
  noDrops: boolean;
  /** No drop live (the desktop's uneven rows, F94). */
  noLive?: boolean;
};

/** Puts the week in the mock's db (in the page, before the held lists answer). */
export function setWeek([{ extras, tvAt, tvJoined, galaxyJoined, noDrops, noLive }, ids]: readonly [
  Setup,
  typeof FIXTURE_IDS,
]) {
  const db = window.__dropMocks!.db;
  const tv = db.drops[ids.lgTv]!;
  const template = structuredClone(tv);
  if (tvAt) Object.assign(tv, { startAt: tvAt, registrationClosesAt: tvAt });
  const join = (id: string) => {
    db.myDrops[id] = {
      registeredAt: new Date().toISOString(),
      entryPaidSantim: db.drops[id]!.entryFeeSantim,
      bidsUsed: 0,
      spentSantim: db.drops[id]!.entryFeeSantim,
    };
  };
  if (!galaxyJoined) delete db.myDrops[ids.galaxy];
  if (tvJoined) join(ids.lgTv);
  for (const extra of extras) {
    const slug = extra.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const image = `https://cdn.drop.test/products/${slug}.svg`;
    db.drops[extra.id] = {
      ...structuredClone(template),
      id: extra.id,
      code: extra.code,
      startAt: extra.startAt,
      registrationClosesAt: extra.startAt,
      registrationOpensAt: new Date(Date.now() - 86_400_000).toISOString(),
      registeredCount: extra.players,
      product: {
        ...structuredClone(template.product),
        name: extra.name,
        category: extra.category as typeof template.product.category,
        referencePriceSantim: extra.price,
        image,
        images: [image],
        imagesSmall: [image],
        imageSmall: image,
        imageMedium: image,
        ...(extra.kit
          ? {
              kind: "KIT" as const,
              items: extra.kit.map(([qty, name]) => ({ qty, name })),
              description: null,
              keyFacts: [],
              highlights: [],
              businessIdeas: [],
            }
          : {}),
      },
    };
    if (extra.joined) join(extra.id);
  }
  if (noLive) {
    for (const [id, drop] of Object.entries(db.drops)) {
      if (drop.status === "LIVE" || drop.status === "PAUSED") delete db.drops[id];
    }
  }
  if (noDrops) {
    for (const [id, drop] of Object.entries(db.drops)) {
      if (drop.status === "LIVE" || drop.status === "PAUSED" || drop.status === "SCHEDULED")
        delete db.drops[id];
    }
  }
}

/**
 * The test's own fake live scope, answering as drop-backend does: the live Galaxy's sub with its lobby (the card's
 * clock), or with the room (its snapshot and `you`) when `galaxy` says the user is in it (F94); the TV's, when the user
 * is in it, with the room (its SCHEDULED snapshot and `you`), else nothing (a lifecycle-only sub until it starts).
 */
export async function liveLobby(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  tv?: { atMs: number; joined: boolean },
  galaxyYou?: { bidsUsed: number; isLeader: boolean },
) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: galaxy, startedAtMs: Date.now() - 2_200_000 });
  await fake.reply(
    galaxy,
    galaxyYou
      ? [story.snapshot(100, 2200), story.you(100, 2200, galaxyYou)]
      : [story.lobby(100, 2200)],
  );
  if (tv?.joined) {
    const room = liveStory({ dropId: lgTv, startedAtMs: tv.atMs });
    const atS = Math.round((Date.now() - tv.atMs) / 1000);
    await fake.reply(lgTv, [room.scheduled(atS), room.you(0, atS, { bidsUsed: 0 })]);
  } else {
    await fake.reply(lgTv, []);
  }
  return fake;
}
