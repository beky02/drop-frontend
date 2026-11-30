import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, isSignedIn, problemBody, problemResponse, serve } from "../../respond";
import type { HandlerKit } from "../kit";
import { consentRequiredOf } from "../me/fixtures";
import type { OPERATIONS } from "./operations";

type S = components["schemas"];

/** The claim statuses in which the winner can still send a contact phone (0.11.0; UNCLAIMED is the first one). */
const PHONE_CHANGEABLE: ReadonlySet<S["Claim"]["status"]> = new Set([
  "UNCLAIMED",
  "DETAILS_CONFIRMED",
  "CALLING",
  "CALLBACK_REQUESTED",
  "UNREACHABLE",
] as const);

/** `GET /config` `claimName` (0.13.16): 3–60 Ethiopic or Latin letters, spaces and `. ' -`, starting with a letter. */
function claimNameOk(name: unknown, rule: S["TextRule"]): boolean {
  if (typeof name !== "string") return false;
  const length = [...name].length;
  return (
    length >= rule.minLength && length <= rule.maxLength && new RegExp(rule.pattern, "u").test(name)
  );
}

export function createHandlers({ ctx, http, db, now }: HandlerKit) {
  /**
   * 0.13.30 (B23c), the server's order ahead of the key: the body (`{show}` only, a boolean) → 422 VALIDATION; then
   * `show: true` needs the current rules → 403 CONSENT_REQUIRED; `show: false` never does (the withdrawal is never
   * gated behind the consent screen). Then, in the handler, not the winner → 403 FORBIDDEN (the mock checks it after the
   * key, where the server checks it before a busy or reused key: those meet only a non-winner's own retries).
   */
  ctx.before.set("PUT /awards/{dropId}/photo-consent", (body) => {
    const fields = body && typeof body === "object" ? Object.keys(body) : [];
    const { show } = (body ?? {}) as { show?: unknown };
    if (fields.length !== 1 || typeof show !== "boolean") return problemResponse(422, "VALIDATION");
    if (show && consentRequiredOf(db().me)) {
      return problemResponse(403, "CONSENT_REQUIRED", {
        detail:
          "Accept the current rules first: showing the delivery photo needs them; hiding it never does.",
      });
    }
    return null;
  });
  /**
   * The signed-in winner's claim, else undefined (0.11.0: everyone else gets 403 FORBIDDEN, also for a drop without
   * an award or an unknown id, so the answer never says which).
   */
  const winnersClaim = (request: Request, dropId: string) =>
    isSignedIn(request) ? db().claims[dropId] : undefined;
  const pastDeadline = (claim: S["Claim"]) => now().getTime() >= Date.parse(claim.claimDeadline);
  /**
   * The claim as of this answer (0.13.16): `detailsEditable` while a claim call is still taken, `nameEditable` only for a
   * typed name (an account without a KYC name) while it is.
   */
  const fresh = (claim: S["Claim"]): S["Claim"] => {
    claim.detailsEditable = PHONE_CHANGEABLE.has(claim.status) && !pastDeadline(claim);
    claim.nameEditable = db().me.displayName === null && claim.detailsEditable;
    return claim;
  };

  return {
    "GET /awards/{dropId}": http.get("/awards/{dropId}", (info) =>
      serve(ctx, "GET /awards/{dropId}", info, () => {
        const claim = winnersClaim(info.request, info.params.dropId);
        if (!claim) return info.response(403).json(problemBody(403, "FORBIDDEN"), PROBLEM_INIT);
        return info.response(200).json(fresh(claim));
      }),
    ),

    "POST /awards/{dropId}/claim": http.post("/awards/{dropId}/claim", (info) =>
      serve(ctx, "POST /awards/{dropId}/claim", info, async () => {
        const claim = winnersClaim(info.request, info.params.dropId);
        if (!claim) return problemResponse(403, "FORBIDDEN");
        // 0.13.16: the body's rules first (only `contactPhone` and `recipientName`; an Ethiopian mobile number in ASCII
        // digits; a name inside `GET /config` `claimName`, never null), then the state, then the name (F32b plan D12).
        const body: unknown = await info.request.json().catch(() => null);
        const fields = body && typeof body === "object" ? Object.keys(body) : [];
        const { contactPhone, recipientName } = (body ?? {}) as {
          contactPhone?: unknown;
          recipientName?: unknown;
        };
        const sentName = fields.includes("recipientName");
        if (
          !fields.includes("contactPhone") ||
          fields.some((field) => field !== "contactPhone" && field !== "recipientName") ||
          typeof contactPhone !== "string" ||
          !/^\+251[79][0-9]{8}$/.test(contactPhone) ||
          (sentName && !claimNameOk(recipientName, db().config.claimName))
        )
          return problemResponse(422, "VALIDATION");
        if (pastDeadline(claim) || !PHONE_CHANGEABLE.has(claim.status))
          return problemResponse(409, "INVALID_STATE");
        const kycName = db().me.displayName !== null;
        if (kycName && sentName) return problemResponse(422, "NAME_LOCKED");
        if (!kycName && !sentName && claim.confirmedAt === null)
          return problemResponse(422, "NAME_REQUIRED");
        // A typed name replaces the one before; left out, it is kept.
        if (sentName) claim.recipientName = recipientName as string;
        claim.contactPhone = contactPhone;
        if (claim.status === "UNCLAIMED") {
          claim.status = "DETAILS_CONFIRMED";
          claim.confirmedAt = now().toISOString();
        }
        // A number sent while UNREACHABLE, new or the same, also asks for a call.
        if (claim.status === "UNREACHABLE") claim.status = "CALLBACK_REQUESTED";
        return info.response(200).json(fresh(claim));
      }),
    ),

    "POST /awards/{dropId}/callback": http.post("/awards/{dropId}/callback", (info) =>
      serve(ctx, "POST /awards/{dropId}/callback", info, () => {
        const claim = winnersClaim(info.request, info.params.dropId);
        if (!claim) return problemResponse(403, "FORBIDDEN");
        // 0.11.0: from UNREACHABLE or CALLING; a call is already due while DETAILS_CONFIRMED or CALLBACK_REQUESTED.
        if (pastDeadline(claim)) return problemResponse(409, "INVALID_STATE");
        if (claim.status === "UNREACHABLE" || claim.status === "CALLING")
          claim.status = "CALLBACK_REQUESTED";
        else if (claim.status !== "DETAILS_CONFIRMED" && claim.status !== "CALLBACK_REQUESTED")
          return problemResponse(409, "INVALID_STATE");
        return info.response(200).json(fresh(claim));
      }),
    ),

    "PUT /awards/{dropId}/photo-consent": http.put("/awards/{dropId}/photo-consent", (info) =>
      serve(ctx, "PUT /awards/{dropId}/photo-consent", info, async () => {
        // The body and the consent were checked first (`ctx.before`, the server's order): here, not the winner → 403.
        const claim = winnersClaim(info.request, info.params.dropId);
        if (!claim) return problemResponse(403, "FORBIDDEN");
        const { show } = (await info.request.json()) as { show: boolean };
        // The value it already has: 200, nothing changed (0.13.30).
        claim.showDeliveryPhoto = show;
        return info.response(200).json(fresh(claim));
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
