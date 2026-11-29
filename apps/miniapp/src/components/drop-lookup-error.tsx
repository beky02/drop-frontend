"use client";

// A page's `?code=` lookup that failed (`useDropId`): offline is G3, anything else the generic error; both retry the
// lookup (F12a Q2).
import { States } from "@drop/ui";
import type { DropFromUrl } from "../lib/use-drop-id";
import { GenericError } from "./generic-error";

export function DropLookupError({ drop }: { drop: Extract<DropFromUrl, { kind: "error" }> }) {
  return drop.offline ? (
    <States state="offline" onRetry={drop.retry} />
  ) : (
    <GenericError onRetry={drop.retry} busy={false} />
  );
}
