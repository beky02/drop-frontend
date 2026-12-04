// F62: the live log's console accessor, its own chunk (loaded only once the log is on, so the first load doesn't carry
// it): `window.__dropSocketLog()` is a copy of the entries, `window.__dropSocketLog.text()` one copyable line per entry.
import type { LiveLogEntry, LiveLogReader } from "./diagnostics";

/**
 * `2026-12-04T15:00:09.000Z close cause="server-close" code=1013 reason="Try again later" livedMs=8990`: strings quoted,
 * so a server's close reason stays one field and can't start a line (review SEC1).
 */
const line = ({ at, kind, ...fields }: LiveLogEntry) =>
  [
    new Date(at).toISOString(),
    kind,
    ...Object.entries(fields).map(
      ([k, v]) => `${k}=${typeof v === "string" ? JSON.stringify(v) : v}`,
    ),
  ].join(" ");

export function expose(entries: LiveLogEntry[]) {
  const read: LiveLogReader = Object.assign(() => entries.slice(), {
    text: () => entries.map(line).join("\n"),
  });
  window.__dropSocketLog = read;
}
