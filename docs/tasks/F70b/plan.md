# F70b plan: sign up's legal line is links only

auto-approved (chain + lane mode, lane B; the PM, 4 Dec 2026: "Run `/task F70b auto`… merges only after F66b"). Branch
`task/F70b-signup-links-only` from local main 7e9ecbde. No project-lead scope in lane mode.

## Understanding
F70 put log in's legal line under sign up's 18+ checkbox; its first words repeat the checkbox ("18+ only. By continuing
you accept the"). The owner: "Links only". On sign up the line becomes just **Terms · Privacy**: the same `/config`
links, guard, new tab and 48 px targets. Welcome and log in keep the full line. No copy changes.

## Doc conflicts and decisions
- **D1** `LegalLine` takes `linksOnly`; without it, unchanged. The `·` and the no-wrap pair stay; the paragraph keeps its
  centring and `text-micro`. No message key changes (`auth.legal` stays for Welcome and log in).
- **D2** The `signup-consent-am` state stays out (not a one-line addition: its error needs a mocked refusal).

## Design
`features/auth/components/legal-line.tsx`: `linksOnly?: boolean` drops `t("legal")`. `signup-screen.tsx`:
`<LegalLine api={api} linksOnly />`.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2AuthProfile (A4) | `/signup` | default, ticked (and taken, invalid) | e2e auth.spec's sign-up states (existing, `checkScreen`) | `signup-*-{en,am}` |

## Files
- `apps/miniapp/src/features/auth/components/legal-line.tsx` (+ new `legal-line.test.tsx`): the form.
- `apps/miniapp/src/features/auth/signup-screen.tsx` (+ test): uses it.
- `e2e/auth.spec.ts`: Welcome and log in show the full line, sign up the links only, in en and am.
- `docs/tasks/F70b/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `legal-line.test.tsx`: the full line and the links-only form, en and am; `signup-screen.test.tsx`: the line under the checkbox is the two links only (en, am); e2e `auth.spec.ts`: Welcome and log in show `auth.legal`, sign up doesn't (en, am) |
| 2 | `checkScreen()` on the sign-up states in en and am (auth.spec); screenshots in report.md |
| 3 | `pnpm verify` with F66b merged; the panel: design-match, quality, spec |

## Risks
UI only: the line's layout at 360 px (shorter now); the links stay 48 px. No money, live, session or API change.

## Out of scope
Any other wording; `signup-consent-am` (D2).

## Sub-tasks
None.
