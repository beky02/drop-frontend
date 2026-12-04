# F70b report: sign up's legal line is links only

## Review brief
- **What:** `LegalLine` (`features/auth/components/legal-line.tsx`) takes `linksOnly`, which drops `t("legal")`. Sign up
  (`signup-screen.tsx`) uses it under the 18+ checkbox: just **Terms · Privacy**. The links, `safeLinkHref`, new tab,
  48 px targets, `·` and no-wrap pair are unchanged. Welcome and log in pass nothing, so their line is unchanged.
- **Copy:** none changed or added. `auth.terms` and `auth.privacy` show; `auth.legal` stays for Welcome and log in.
- **Tests:**
  - new `legal-line.test.tsx`: both forms in en and am;
  - `signup-screen.test.tsx`: sign up's line, in en and am;
  - `e2e/auth.spec.ts`: Welcome and log in show the sentence, sign up doesn't, in en and am.
  - The existing sign-up states run `checkScreen`.
- **Owner's call:** "Links only" (4 Dec 2026).
- **Not done:** `signup-consent-am` (plan D2).
- **Merge order:** after F66b (the PM): main merged in once F66b lands, then the final verify.
- **Smoke: not relevant** (copy and layout only).

## Automated gate
| check | command | result |
|---|---|---|
| lean gate | `pnpm check`, build, size, mock build, e2e auth + legal | build, size, mock build PASS; e2e **66 passed**, none flaky; `/signup` 272.35 kB (F70: 272.28). `pnpm check` FAIL on the sign-in screens' long-wait timer tests only (`code-screen.test.tsx` 4, `login-screen.test.tsx` 5), while lane A's final verify ran: their 5–60 min waits advance the clock tick by tick past the 5 s test limit under load. F70b doesn't touch them; F66b (lane A, merging first) owns those files and replaces exactly these waits (its item 8). The final verify runs with F66b merged. |
| check with F66b | `pnpm check` (main b7bd00a7…27f3d5e0 merged in, F66b among it) | **PASS** 30/30: the sign-in timer tests pass with F66b's |
| final verify | `pnpm verify` with F66b merged | **PASS** (11:01–11:11): 30/30 turbo tasks; unit miniapp 2,131; e2e 1,038 + 106 (live build) + 2 passed, none flaky; `/signup` 272.79 kB, `/drop/live` 288.92 kB (limit 290); F69's prune at the end freed 329.4 MB (86 entries), 3.0 GB kept |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `legal-line.test.tsx` "in en/am: the full sentence, then Terms · Privacy as links", "links only, in en/am: just Terms · Privacy, the same links"; `signup-screen.test.tsx` "in en/am, the line under the checkbox is Terms · Privacy alone"; e2e `auth.spec.ts` "the legal line in en/am (F70b)": Welcome and log in show the sentence, sign up only the two links (in the 66) |
| 2 | PASS | `checkScreen()` on the sign-up states (default, taken, invalid, ticked) in en and am (auth.spec, in the 66) |
| 3 | PASS | `pnpm verify` green with F66b merged; the panel (design-match, quality, spec) passed, its minors fixed or followed up; none open |

## Tests proven
| test | what was broken | result |
|---|---|---|
| "links only, in en/am…", sign up's "Terms · Privacy alone" (en, am) | before `linksOnly` existed (the sentence showed) | red, 4 |
| "in en/am: the full sentence…" | the sentence dropped for every form | red, 2 |

The e2e checks (now inside auth.spec's existing `auth-*`, `login-*` and `signup-*` state tests) assert the same on the
built screens; the unit tests above are the red-first proof (review S1).

## What changed
- Sign up's line under the 18+ checkbox is just Terms · Privacy (`LegalLine`'s `linksOnly`); Welcome and log in keep the
  full sentence. No copy change.

## Deviations from the design
The board has no line under the checkbox; the owner's "Links only" (on F70's PM call) adds just the two links.

## Contract requests
None.

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2AuthProfile (A4) | default | `e2e/screenshots/signup-default-am.png` | `signup-default-en.png` | yes, with Terms · Privacy under the checkbox (the owner's "Links only") |
| V2AuthProfile (A4) | taken | `signup-taken-am.png` | `signup-taken-en.png` | the same |
| V2AuthProfile (A4) | invalid | `signup-invalid-am.png` | `signup-invalid-en.png` | the same |
| V2AuthProfile (A4) | ticked | `signup-ticked-am.png` | `signup-ticked-en.png` | the same |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | the links-only test read the hrefs once, racing `/config` against the fallback's same-origin links | fixed: waits for `/config`'s link |
| Q2 | quality | MINOR | the line read as the first `<p>` under the harness, before the link was found; a redundant `toContain` | fixed: `terms.closest("p")` after the find; the redundant check dropped |
| Q3 | quality | MINOR | six extra e2e page flows for three one-line checks | fixed: the checks run at the end of the existing `auth-*`, `login-*` and `signup-*` state tests (40 passed) |
| S1 | spec (quality's note) | MINOR | the new e2e checks had no recorded red run | recorded: the unit tests are the red-first proof (Tests proven) |
| D1 | design-match | MINOR | the two links' 48 px tap boxes overlap by ~5–10 px around the "·" (from F70; the same on Welcome and log in) | follow-up: this spec keeps Welcome and log in unchanged; a margin on the "·" or no negative margin fixes it on all three |

Notes:
- Design: the board has no line under the checkbox; the owner's "Links only" (on F70's PM call) adds it, with the
  board's own words. Welcome and log in unchanged; nothing moved vertically (the full sentence fitted one line already).

## Gaps
- The sign-in screens' long-wait timer tests failed under load before F66b; with F66b merged they pass (`pnpm check`,
  the final verify).

## Follow-ups
- `signup-consent-am` (from F70; D2).
- The legal line's two tap boxes overlap around the "·" on Welcome, log in and sign up (design D1).
