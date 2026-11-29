// What a failed report says (I5, F34c; F10d): each answer its own line. CONSENT_REQUIRED says nothing here: the app's
// QueryClient sends the user to A1 (design-spec §6), and the form keeps what was typed.
import { ApiError, toProblem } from "@drop/api";

export type ReportLine =
  | { key: "eForbidden" | "eInvalid" | "eBusy" | "eNoAnswer" | "generic" }
  | { key: "eRate"; waitS: number }
  | null;

export function reportLine(error: unknown): ReportLine {
  if (!error) return null;
  const problem = toProblem(error);
  switch (problem.code) {
    case "CONSENT_REQUIRED":
      return null;
    case "FORBIDDEN":
      return { key: "eForbidden" };
    case "VALIDATION":
      return { key: "eInvalid" };
    case "RATE_LIMITED":
      return { key: "eRate", waitS: problem.retryAfterS ?? 1 };
    case "NETWORK":
      return { key: "eNoAnswer" };
    case "UNKNOWN":
      // The busy 503 (`INTERNAL` + `Retry-After`) told us nothing changed; any other answer without a code didn't.
      return error instanceof ApiError && problem.retryAfterS !== undefined
        ? { key: "eBusy" }
        : { key: "eNoAnswer" };
    default:
      return { key: "generic" };
  }
}
