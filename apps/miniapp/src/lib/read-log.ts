// F75 R7: the read log's switch, for staging (beside F62's live log, `?livelog=1`): `?readlog=1` on any page turns it on
// for the visit (this tab). Only this switch is in the first load; the recorder and its console accessor
// (`window.__dropReadLog()`, `.text()`) load as their own chunk (read-log-record.ts). In memory only, never sent.

/** Remembered for the visit, so the log stays on after the page that had `?readlog=1`. */
const KEY = "drop.readlog";

/** On for this visit: `?readlog=1` on any page (remembered), or the key set from the dev tools. Off on any failure. */
export function readLogOn(): boolean {
  try {
    if (new URLSearchParams(location.search).get("readlog") === "1") {
      sessionStorage.setItem(KEY, "1");
    }
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false; // prerendering (no window), or storage refused
  }
}
