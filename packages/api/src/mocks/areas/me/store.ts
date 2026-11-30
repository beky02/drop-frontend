// The user's own record as a preset can set it, and as it survives a browser reload (F02b).
import type { components } from "../../../schema";
import type { MockDb } from "../../store";
import { dropCode } from "../drops/handlers";
import { myDropState } from "../join/store";
import { consentRequiredOf } from "./fixtures";

type S = components["schemas"];

/**
 * `formerHandles`: the handles the user renamed from (F30c). Their past bids keep them (the bid log never changes), but no
 * account holds them any more, so they are never "another account's".
 */
export const createStore = () => ({ formerHandles: [] as string[] });

export const createCounters = () => ({});

/** The user's own record that a preset can set and that survives a browser reload (F02b): consent and preferences. */
export interface MockUser {
  consentVersion?: S["Me"]["consentVersion"];
  preferences?: Partial<S["Preferences"]>;
}

const LOCALES: readonly S["Preferences"]["locale"][] = ["am", "en", "om"];
const BOOLEAN_PREFERENCES = [
  "showMaskedPhone",
  "remindersEnabled",
  "smsReminders",
  "newDropAlerts",
  "homeChecklistHidden",
] as const;

/**
 * A preset as the contract allows it, else throws: sessionStorage and Playwright bypass the types, and the mock
 * must never hold a user the contract can't describe.
 */
export function checkMockUser(value: unknown): MockUser {
  const fail = (why: string): never => {
    throw new Error(`Mock user preset: ${why}.`);
  };
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("must be an object");
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key !== "consentVersion" && key !== "preferences") {
      fail(`"${key}" isn't one it takes (consentVersion, preferences)`);
    }
  }
  const { consentVersion, preferences } = record;
  if (
    consentVersion !== undefined &&
    consentVersion !== null &&
    typeof consentVersion !== "string"
  ) {
    fail("consentVersion must be a string or null");
  }
  if (preferences !== undefined) {
    if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
      fail("preferences must be an object");
    }
    for (const [key, field] of Object.entries(preferences as Record<string, unknown>)) {
      if (key === "locale") {
        if (!LOCALES.includes(field as S["Preferences"]["locale"])) {
          fail(`preferences.locale must be one of ${LOCALES.join(", ")}`);
        }
      } else if ((BOOLEAN_PREFERENCES as readonly string[]).includes(key)) {
        if (typeof field !== "boolean") fail(`preferences.${key} must be true or false`);
      } else {
        fail(`preferences.${key} isn't a preference`);
      }
    }
  }
  return record as MockUser;
}

/** Applies a preset to fresh sample data. */
export function applyMockUser(db: MockDb, user: MockUser | undefined): MockDb {
  if (!user) return db;
  const { consentVersion, preferences } = checkMockUser(user);
  if (consentVersion !== undefined) {
    db.me.consentVersion = consentVersion;
    db.me.consentRequired = consentRequiredOf(db.me);
  }
  if (preferences) Object.assign(db.me.preferences, preferences);
  if (preferences?.homeChecklistHidden !== undefined) {
    hideChecklist(db, preferences.homeChecklistHidden);
  }
  return db;
}

/** `Me.onboarding.checklistHidden` = `preferences.homeChecklistHidden` (the contract, B22; F26a). */
export function hideChecklist(db: MockDb, hidden: boolean) {
  // `dropJoined` is `stats.dropsJoined` > 0 (0.13.29), never a remembered value (review C2).
  db.me.onboarding = { dropJoined: db.me.stats.dropsJoined > 0, checklistHidden: hidden };
}

const RUNNING: readonly S["DropStatus"][] = ["LIVE", "PAUSED"];
const ACTIVE: readonly S["DropStatus"][] = ["SCHEDULED", ...RUNNING];
/** No leader to name (0.13.24): nobody won, or the drop never ran to a winner. */
const NO_LEADER: readonly S["DropStatus"][] = ["NO_WINNER", "CANCELLED", "POSTPONED"];

/**
 * `GET /me/drops` (B22b, 0.13.24; F26a, F30d): the user's drops as rows, from what they joined (`myDrops`) and the
 * drops themselves. `active` = scheduled, live and paused, live first, then the soonest start, then `dropId`;
 * `finished` = the rest, the latest close first, then `dropId` descending, with the outcome. The user's numbers come
 * from the same state the room reads (`myDropState`: no next fee once the drop is over, never the leader on
 * CANCELLED); no leader's handle on NO_WINNER, CANCELLED or POSTPONED (0.13.24); the photo is the drop's (request 021).
 */
export function myDropRows(db: MockDb, tab: "active" | "finished"): S["MyDropRow"][] {
  const rows = Object.keys(db.myDrops).flatMap((dropId) => {
    const drop = db.drops[dropId];
    if (!drop || ACTIVE.includes(drop.status) !== (tab === "active")) return [];
    const mine = db.myDrops[dropId]!;
    const state = myDropState(db, dropId);
    const result = db.results[dropId];
    const row: S["MyDropRow"] = {
      dropId,
      code: drop.code ?? dropCode(dropId),
      status: drop.status,
      postponedFromStartAt: drop.postponedFromStartAt ?? null,
      startAt: drop.startAt,
      deadlineAt: drop.deadlineAt ?? null,
      product: {
        name: drop.product.name,
        image: drop.product.image,
        imageSmall: drop.product.imageSmall ?? null,
        category: drop.product.category ?? "OTHER",
        referencePriceSantim: drop.product.referencePriceSantim ?? null,
      },
      mine: {
        bidsUsed: mine.bidsUsed,
        maxBids: drop.ladderSantim.length,
        spentSantim: mine.spentSantim,
        maxSpendSantim: drop.maxSpendSantim,
        isLeader: state.isLeader,
        nextFeeSantim: state.nextFeeSantim,
      },
      leaderHandle: NO_LEADER.includes(drop.status) ? null : (db.leaders[dropId] ?? null),
      outcome:
        tab === "active"
          ? null
          : {
              won: result?.mine?.won ?? false,
              // A cancel, or the old funding gate's postpone (0.13.24), gives back the entry and every bid (design-spec
              // §2.13): the user's spend, unless the result says.
              refundedSantim:
                result?.refundedSantim ??
                (drop.status === "CANCELLED" || drop.status === "POSTPONED" ? mine.spentSantim : 0),
              // The prize claim's status when the user won (F26a C3, F30b), else null.
              claimStatus: result?.mine?.won ? (db.claims[dropId]?.status ?? null) : null,
            },
    };
    return [{ row, closedAt: result?.closedAt ?? null }];
  });
  return tab === "active"
    ? rows
        .map(({ row }) => row)
        .sort(
          (a, b) =>
            Number(RUNNING.includes(b.status)) - Number(RUNNING.includes(a.status)) ||
            Date.parse(a.startAt) - Date.parse(b.startAt) ||
            a.dropId.localeCompare(b.dropId),
        )
    : rows
        .sort(
          (a, b) =>
            Date.parse(b.closedAt ?? "0") - Date.parse(a.closedAt ?? "0") ||
            b.row.dropId.localeCompare(a.row.dropId),
        )
        .map(({ row }) => row);
}

/** `GET /me/drops`' page size (the contract: pages of 20). */
export const MY_DROPS_PAGE = 20;

/**
 * One page of `GET /me/drops` (F30b): `cursor` is the mock's own opaque `<tab>:<offset>`, valid only with its tab. A
 * malformed cursor, or one from the other tab, is `null` here: the handler answers 422 VALIDATION (the contract).
 */
export function myDropsPage(
  db: MockDb,
  tab: "active" | "finished",
  cursor: string | null,
): { items: S["MyDropRow"][]; nextCursor: string | null } | null {
  let offset = 0;
  if (cursor !== null) {
    const match = /^(active|finished):(\d{1,6})$/.exec(cursor);
    if (!match || match[1] !== tab) return null;
    offset = Number(match[2]);
  }
  const rows = myDropRows(db, tab);
  // A cursor past the end is out of range: VALIDATION, as a malformed one (the contract's 422).
  if (cursor !== null && offset >= rows.length) return null;
  const items = rows.slice(offset, offset + MY_DROPS_PAGE);
  const next = offset + MY_DROPS_PAGE;
  return { items, nextCursor: next < rows.length ? `${tab}:${next}` : null };
}

/** The user's own record as it is now (a copy). */
export function mockUserOf(db: MockDb): Required<MockUser> {
  return { consentVersion: db.me.consentVersion, preferences: { ...db.me.preferences } };
}

/** The handles other accounts hold (F30c): every bidder in the sample's bid logs, but the user and their old names. */
export function otherHandles(db: MockDb): string[] {
  const own = new Set([db.me.handle, ...db.formerHandles].map((handle) => handle.toLowerCase()));
  const all = Object.values(db.bids).flatMap((rows) => rows.map((row) => row.handle));
  return [...new Set(all)].filter((handle) => !own.has(handle.toLowerCase()));
}

/** A rename's lock (0.13.8, O13): a joined drop LIVE or PAUSED, or SCHEDULED within a minute of its start. */
export function renameLocked(db: MockDb, nowMs: number): boolean {
  return Object.keys(db.myDrops).some((dropId) => {
    const drop = db.drops[dropId];
    if (!drop) return false;
    if (drop.status === "LIVE" || drop.status === "PAUSED") return true;
    return drop.status === "SCHEDULED" && Date.parse(drop.startAt) - nowMs <= 60_000;
  });
}

/** A claim's window: the drop's close + 14 days (TDD, award; drops/store.ts `closeDrop`). */
const CLAIM_WINDOW_MS = 14 * 24 * 3600 * 1000;
/** A claim waiting on the winner (confirm the details, ask for a call back): ranked first (0.13.26). */
const WAITING_ON_YOU: readonly S["Claim"]["status"][] = ["UNCLAIMED", "UNREACHABLE"];
const ENDED: readonly S["Claim"]["status"][] = ["DELIVERED", "FORFEITED"];

/**
 * `Me.pendingClaim` as the server serves it (B22d, 0.13.26): of the user's prizes whose claim hasn't ended, the oldest
 * (by when it was won) waiting on the winner (UNCLAIMED, UNREACHABLE), else the oldest waiting on DROP; null with
 * none. Read from the claims, so it moves with them (a confirm, the call desk, a forfeit).
 */
export function pendingClaimOf(db: MockDb): S["Me"]["pendingClaim"] {
  // When it was won: the result's close, else the claim window's start (the deadline is the close + 14 days, review Q3).
  const wonAt = (dropId: string) =>
    Date.parse(db.results[dropId]?.closedAt ?? "") ||
    Date.parse(db.claims[dropId]!.claimDeadline) - CLAIM_WINDOW_MS;
  const open = Object.values(db.claims)
    .filter((claim) => !ENDED.includes(claim.status))
    .sort((a, b) => wonAt(a.dropId) - wonAt(b.dropId) || a.dropId.localeCompare(b.dropId));
  const claim = open.find((c) => WAITING_ON_YOU.includes(c.status)) ?? open[0];
  if (!claim) return null;
  const drop = db.drops[claim.dropId];
  return {
    dropId: claim.dropId,
    code: drop?.code ?? dropCode(claim.dropId),
    productName: drop?.product.name ?? "",
    status: claim.status as NonNullable<S["Me"]["pendingClaim"]>["status"],
    claimDeadline: claim.claimDeadline,
  };
}
