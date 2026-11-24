/** The contract's `DropId` is a UUID: anything else is neither fetched, linked nor followed (backlog F09 Q8). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isDropId(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID.test(value);
}
