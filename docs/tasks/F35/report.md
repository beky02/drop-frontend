# F35 — report

## Tests proven
Each test went red with the break named, then green with it undone.

| test | what was broken |
|---|---|
| engine › phases follow core-ts for the phases given | a fixed 30 s reset instead of core-ts's `newDeadline` |
| engine › seed %i: bots never bid … while leading … | the leader allowed to bid again |
| engine › seed %i: bots never bid after 0:00 … | bots scheduled up to 5 s past the deadline and played there |
| engine › seed 0: … the round ends | no stopping chance and no ladder limit (the round never ends) |
| engine › seed %i, a ladder of one bid: each bot bids at most once | the ladder limit removed |
| engine › the same seed gives the same round | `Math.random` instead of the seeded source |
| engine › your bid resets the clock … and makes you the leader | your bid accepted while you lead |
| practice room › A5Intro … no money anywhere (AC 4) | RoomBar given a balance (the wallet chip shows) |
| practice room › (3 tests) … banner | the banner removed |
| practice room › opens no socket and sends no request (AC 2) | a `fetch` on each bid; then a `new WebSocket` on each bid |
| practice room › outbid by a bot … the bot labelled | the bot's leader line left to MaskedPhone ("Verified · number hidden") |
| practice room › your bid leads at once … | the leading state dropped from the player's state |
| practice room › … you win (seed 3) | the result always "not won" |
| story › how: … the other language under it, the real Hot reset | the subtitle in the screen's own language; Final's reset in place of Hot's |
| story › ?id=%s opens how | an unknown id kept as it is; "prices" added to the row |
| story › Next on the last story, Skip and × close it | close always going Home; Next on the last story doing nothing |
| story › opened straight from a link … close goes Home | (the same "always Home" break, from the other side: back used) |
| story › the right half moves on … | the halves swapped |
| welcome › signed out: Try a free practice first › (AC 6) · get-started › … step 2 the practice link, 1 of 2 done · how › Try a practice drop links to /practice · me › … the Practice row links to /practice · my-drops › empty … (the practice link) | `/practice`'s `headingKey` removed from routes.ts (all five red) |
| home › returning: … the stories (prices and claim absent) | the stories row's filter removed |
