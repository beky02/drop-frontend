import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, isSignedIn, problemBody, problemResponse, serve } from "../../respond";
import type { MockDb } from "../../store";
import { unknownDrop, type HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";

type S = components["schemas"];

/** Which statuses each Home tab shows (`GET /drops`; 0.5.0: POSTPONED is final, so it is listed with the results). */
const TABS: Record<"live" | "upcoming" | "results", readonly S["DropStatus"][]> = {
  live: ["LIVE", "PAUSED"],
  upcoming: ["SCHEDULED"],
  results: ["CLOSED", "AWARDED", "NO_WINNER", "FULFILLED", "FORFEITED", "CANCELLED", "POSTPONED"],
};

function summary(db: MockDb, drop: S["DropDetail"], signedIn: boolean): S["DropSummary"] {
  return {
    id: drop.id,
    status: drop.status,
    startAt: drop.startAt,
    registrationOpensAt: drop.registrationOpensAt,
    deadlineAt: drop.deadlineAt ?? null,
    product: { name: drop.product.name, image: drop.product.image },
    entryFeeSantim: drop.entryFeeSantim,
    registeredCount: drop.registeredCount,
    bidCount: drop.bidCount ?? 0,
    winnerHandle: drop.winnerHandle ?? null,
    // "Only when the request carried a valid bearer token" (contract; an expired one is a 401 before this).
    ...(signedIn ? { isRegistered: Boolean(db.myDrops[drop.id]) } : {}),
  };
}

const endedAt = (db: MockDb, drop: S["DropDetail"]) =>
  Date.parse(db.results[drop.id]?.closedAt ?? drop.deadlineAt ?? drop.startAt);

/** Crockford's base 32 without I, L, O, U (the contract's code alphabet). */
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A stable `DR-XXXXX` for a fixture drop, from its uuid's first 25 bits (F25 gives the fixtures real codes). */
export function dropCode(dropId: string): string {
  let bits = parseInt(dropId.replace(/-/g, "").slice(0, 7), 16) >>> 3;
  let code = "";
  for (let i = 0; i < 5; i += 1) {
    code = CROCKFORD[bits & 31] + code;
    bits >>>= 5;
  }
  return `DR-${code}`;
}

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
        const statuses: readonly string[] = TABS[tab];
        const drops = Object.values(db().drops).filter((drop) => statuses.includes(drop.status));
        drops.sort((a, b) =>
          tab === "results"
            ? endedAt(db(), b) - endedAt(db(), a)
            : Date.parse(a.startAt) - Date.parse(b.startAt),
        );
        const signedIn = isSignedIn(info.request);
        return info.response(200).json({
          items: drops.map((drop) => summary(db(), drop, signedIn)),
          nextCursor: null,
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
        const result = db().results[dropId];
        if (result) {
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
        // No share copy in the design: the product name only, which reads the same in every locale.
        return info.response(200).json({
          url: `https://drop.test/drop/?id=${drop.id}`,
          text: `${drop.product.name} · DROP`,
        });
      }),
    ),

    // The fixtures carry no `code` until F25: each drop's is derived from its id (`dropCode`), so a code still
    // finds one drop, as the server's does.
    "GET /drops/by-code/{code}": http.get("/drops/by-code/{code}", (info) =>
      serve(ctx, "GET /drops/by-code/{code}", info, () => {
        const drop = Object.values(db().drops).find((d) => dropCode(d.id) === info.params.code);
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
