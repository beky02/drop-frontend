import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, isSignedIn, problemBody, problemResponse, serve } from "../../respond";
import type { MockDb } from "../../store";
import { unknownDrop, type HandlerKit } from "../kit";
import { normalizeDropCode } from "../../../queries/drops";
import { dropCode } from "./fixtures";
import type { OPERATIONS } from "./operations";
import { winnerMaskNow } from "./store";

export { dropCode };

type S = components["schemas"];

/** The list's page size (contract: pages of 20). */
const PAGE_SIZE = 20;
/**
 * The mock's cursor: the status it pages, its `kind` when the page had one (0.13.41: a cursor is tied to its kind), and
 * the next offset (opaque to the app; the contract's maxLength 200).
 */
const cursorOf = (tab: string, kind: string | null, offset: number) =>
  kind ? `${tab}.${kind}:${offset}` : `${tab}:${offset}`;

/** `kind=product|kit` (0.13.41, B33): which product kind a list keeps; omitted, every drop. */
const KINDS: Record<"product" | "kit", S["ProductKind"]> = { product: "PRODUCT", kit: "KIT" };

/** Which statuses each Home tab shows (`GET /drops`; 0.5.0: POSTPONED is final, so it is listed with the results). */
const TABS: Record<"live" | "upcoming" | "results", readonly S["DropStatus"][]> = {
  live: ["LIVE", "PAUSED"],
  upcoming: ["SCHEDULED"],
  results: ["CLOSED", "AWARDED", "NO_WINNER", "FULFILLED", "FORFEITED", "CANCELLED", "POSTPONED"],
};

/** The keys of `from` that are set (0.13.0's optional fields stay absent when a drop has none). */
function pick<T extends object, K extends keyof T>(
  from: T,
  keys: readonly K[],
): Partial<Pick<T, K>> {
  return Object.fromEntries(
    keys.filter((key) => from[key] !== undefined).map((key) => [key, from[key]]),
  ) as Partial<Pick<T, K>>;
}

function summary(db: MockDb, drop: S["DropDetail"], signedIn: boolean): S["DropSummary"] {
  return {
    id: drop.id,
    status: drop.status,
    startAt: drop.startAt,
    registrationOpensAt: drop.registrationOpensAt,
    deadlineAt: drop.deadlineAt ?? null,
    // 0.13.7 (B19a): the code, the category and the reference price are always sent; the sizes only when the
    // catalogue has them.
    product: {
      name: drop.product.name,
      image: drop.product.image,
      category: drop.product.category,
      referencePriceSantim: drop.product.referencePriceSantim,
      // 0.13.41 (B33): always sent, `[]` for a PRODUCT.
      kind: drop.product.kind,
      items: drop.product.items.map((item) => ({ ...item })),
      ...pick(drop.product, ["imageSmall", "imageMedium"]),
    },
    code: drop.code,
    joinOpen: drop.joinOpen,
    // 0.13.32 (B25): always sent, the first start of a drop an admin moved, else null.
    postponedFromStartAt: drop.postponedFromStartAt ?? null,
    entryFeeSantim: drop.entryFeeSantim,
    // 0.13.41 (B33): the drop's own cap, entry + its ladder, as the detail's.
    maxSpendSantim: drop.maxSpendSantim,
    registeredCount: drop.registeredCount,
    bidCount: drop.bidCount ?? 0,
    winnerHandle: drop.winnerHandle ?? null,
    // "Only when the request carried a valid bearer token" (contract; an expired one is a 401 before this).
    ...(signedIn ? { isRegistered: Boolean(db.myDrops[drop.id]) } : {}),
  };
}

const endedAt = (db: MockDb, drop: S["DropDetail"]) =>
  Date.parse(db.results[drop.id]?.closedAt ?? drop.deadlineAt ?? drop.startAt);

export function createHandlers({ ctx, http, db }: HandlerKit) {
  return {
    "GET /drops": http.get("/drops", (info) =>
      serve(ctx, "GET /drops", info, () => {
        const tab = info.query.get("status");
        if (!tab || !Object.hasOwn(TABS, tab)) {
          return problemResponse(422, "VALIDATION", {
            detail: "status must be live, upcoming or results.",
          });
        }
        const kind = info.query.get("kind");
        if (kind !== null && !Object.hasOwn(KINDS, kind)) {
          return problemResponse(422, "VALIDATION", { detail: "kind must be product or kit." });
        }
        // A cursor is ours and for this status and kind, or the contract's 422 (malformed, from another status, or
        // from another kind: a page with a kind and one without don't share cursors).
        const cursor = info.query.get("cursor");
        let offset = 0;
        if (cursor !== null) {
          const match = /^(live|upcoming|results)(?:\.(product|kit))?:(\d{1,6})$/.exec(cursor);
          if (!match || match[1] !== tab || (match[2] ?? null) !== kind) {
            return problemResponse(422, "VALIDATION", {
              detail: "cursor is malformed or from another status or kind.",
            });
          }
          offset = Number(match[3]);
        }
        const statuses: readonly string[] = TABS[tab];
        const wanted = kind === null ? null : KINDS[kind as keyof typeof KINDS];
        const drops = Object.values(db().drops).filter(
          (drop) =>
            statuses.includes(drop.status) && (wanted === null || drop.product.kind === wanted),
        );
        drops.sort((a, b) =>
          tab === "results"
            ? endedAt(db(), b) - endedAt(db(), a)
            : Date.parse(a.startAt) - Date.parse(b.startAt),
        );
        const signedIn = isSignedIn(info.request);
        const end = offset + PAGE_SIZE;
        return info.response(200).json({
          items: drops.slice(offset, end).map((drop) => summary(db(), drop, signedIn)),
          nextCursor: end < drops.length ? cursorOf(tab, kind, end) : null,
        });
      }),
    ),

    "GET /drops/{dropId}": http.get("/drops/{dropId}", (info) =>
      serve(ctx, "GET /drops/{dropId}", info, () => {
        const drop = db().drops[info.params.dropId];
        if (!drop) return info.response(404).json(problemBody(404, "NOT_FOUND"), PROBLEM_INIT);
        const signedIn = isSignedIn(info.request);
        return info.response(200).json({
          ...drop,
          ...(signedIn ? { isRegistered: Boolean(db().myDrops[drop.id]) } : {}),
        });
      }),
    ),

    "GET /drops/{dropId}/result": http.get("/drops/{dropId}/result", (info) =>
      serve(ctx, "GET /drops/{dropId}/result", info, () => {
        const { dropId } = info.params;
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        // `mine` and `refundedSantim` are "for the caller": a request without a token is nobody's.
        const signedIn = isSignedIn(info.request);
        const stored = db().results[dropId];
        if (stored) {
          // 0.13.9: the winner's masked number follows their current choice (an opt-out hides it at once).
          const result = { ...stored, winnerPhoneMask: winnerMaskNow(db(), stored) };
          return info
            .response(200)
            .json(signedIn ? result : { ...result, refundedSantim: null, mine: null });
        }
        // Not over yet (0.12.0): no result to give.
        return problemResponse(409, "INVALID_STATE");
      }),
    ),

    "GET /drops/{dropId}/share": http.get("/drops/{dropId}/share", (info) =>
      serve(ctx, "GET /drops/{dropId}/share", info, () => {
        const drop = db().drops[info.params.dropId];
        if (!drop) return unknownDrop();
        // No share copy in the design: the product name only, which reads the same in every locale. 0.13.7: the link
        // carries the drop's code.
        return info.response(200).json({
          // 0.13.14 (B23e): the share page, `https://<links.shareHost>/d/<code>`.
          url: `https://drop.test/d/${drop.code}`,
          text: `${drop.product.name} · DROP`,
        });
      }),
    ),

    // The code as a person types it (F25): any case, with or without `DR-`; anything else is 404.
    "GET /drops/by-code/{code}": http.get("/drops/by-code/{code}", (info) =>
      serve(ctx, "GET /drops/by-code/{code}", info, () => {
        const wanted = normalizeDropCode(info.params.code);
        const drop = wanted && Object.values(db().drops).find((d) => d.code === wanted);
        if (!drop) return info.response(404).json(problemBody(404, "NOT_FOUND"), PROBLEM_INIT);
        const signedIn = isSignedIn(info.request);
        return info.response(200).json({
          ...drop,
          ...(signedIn ? { isRegistered: Boolean(db().myDrops[drop.id]) } : {}),
        });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
