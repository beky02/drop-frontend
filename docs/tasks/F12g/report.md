# F12g report: the third combined re-review

## Review brief
- **What:** a read-only pass on main 7798206's code (review commit 9d51035f: main + this task's plan and brief) over
  BACKLOG §1's rows after F12f's note: F12f's own four fixes, F43, F43b, F43c, F44, F45, F46, F47, F47b, F48, F48b, F49,
  F50, F51, F52. Each row's original BLOCKERs and MAJORs and the fixes after its panel, by the reviewers its
  "Re-review:" names (plan, Design).
- **Also (plan D7, the lead):** five commits no "Re-review:" line covers: F12f 90adf077 (security) and 9c4105cb
  (quality); F50 5ebbbe42 (the smoke's H6 and Delivered steps: security, quality); F51 bc39a691 (the smoke's receipts
  step and F34c's replay: money, contract, quality); F46 2aca23b5 (the merged `useCardClock`: live-clock).
- **Verdicts:** still fixed / regressed → fixed / moot / code gone, with file:line on 9d51035f and the guarding test.
- **Fixes:** only a new BLOCKER or MAJOR's (or a MINOR under ~5 minutes), in its row's files, proven red then green.
- **Risk:** live (the merged card clock, the room's `EndWatch` after the ladder), security (the dev CA's scope, H6's
  consent on the real-backend path, the SMS budget), money (the receipts' spend, the smoke's room bids).
