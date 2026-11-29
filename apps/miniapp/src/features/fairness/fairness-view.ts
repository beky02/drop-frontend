// The fairness page's day helper. F34 shipped without the per-drop helpers once kept here (`endedAtOf`, `dayOf`,
// `rootState`, `logState`): only their tests read them, so they went in F12d (review Q3).
import { addisDay } from "../../lib/addis-date";

// Moved to lib (F34c review Q6: I5 reads it too); still exported here for its callers.
export { addisDay };
