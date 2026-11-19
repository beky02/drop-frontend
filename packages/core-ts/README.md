# @drop/core-ts

Pure domain maths shared with the backend: clock and phases (`resetSeconds`, `phaseIndex`, `newDeadline`, `nextPhaseAt`), fees (`feeFor`, `nextFee`, `maxSpend`, `validateLadder`), limits (`limitCheck`), `maskMsisdn`, `formatEtb`. Integer ms and santim only.

**Built in:** F02, against every row of `contracts/golden/*.csv`.

**Rules:** Pure TypeScript: no React, no fetch, no `Date.now()` (callers pass `now`). Lint enforces it.
