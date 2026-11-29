// A fixture drop's public code, as the mock build gives it (F41: every e2e URL names a drop by its `?code=`, never its
// id). Read from the mock's own sample, so a fixture's code is never retyped here.
import { createMockApi } from "../packages/api/src/mocks/index";

let drops: ReturnType<typeof createMockApi>["db"]["drops"] | null = null;

export function codeOf(dropId: string): string {
  drops ??= createMockApi().db.drops;
  const code = drops[dropId]?.code;
  if (!code) throw new Error(`No fixture drop ${dropId} with a code`);
  return code;
}

/** A code no drop has: a link to it is the "not available" page. */
export const NO_SUCH_CODE = "DR-ZZZZZ";
