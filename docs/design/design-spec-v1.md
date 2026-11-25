> **Superseded by [design-spec.md](design-spec.md) (v2, 25 Nov 2026).** Kept only because `packages/ui/src/tokens.test.ts` checks today's V1 tokens against §2 below, until F21 moves the tokens to the V2 handoff and rewrites that test. Don't build from this file.

# DROP mini-app — design spec for implementation

Source: Claude Design project **"DROP — telebirr mini-app screens"** (49 frames × Amharic/English, plus a flow map and two design-system boards). This file translates it into build terms. If `docs/design/frames/` exists, those files are the pixel reference; this file is the behavioural reference. Where they disagree, follow **§8 (corrections)**, then ask.

## 1. Principles
1. One screen, one job, one big button. The price is always on the button.
2. Worst case first: show the max a drop can cost (entry + 10 bids = **ETB 168**) before the first bid.
3. The clock and the bid button never scroll away (pinned bottom bar).
4. Always say where the user stands: leading (green) / outbid (amber) / bids left / spent / today vs limit.
5. Kind losing screens; no "win big" language; a fair live event, not a casino.
6. Amharic first; works at 360 × 800 on a slow network.

## 2. Tokens (`packages/ui/tokens.css` → Tailwind v4 `@theme`)
| Token | Value | Use |
|---|---|---|
| `--c-indigo` | `#1B1A3A` | text, nav pill, dark buttons, clock capsule |
| `--c-indigo-2` | `#2C2B57` | secondary dark, practice banner text |
| `--c-mint` | `#22DDB0` | **primary action** buttons |
| `--c-mint-busy` | `#7FE9CF` | primary while sending |
| `--c-link` | `#067A5C` | links |
| `--c-paper` | `#F5F6FA` | page background |
| `--c-surface` | `#EEF1F6` | image wells, top bars |
| `--c-line` | `#E3E5EE` | borders, dividers, empty phase segments |
| `--c-text-2` | `#55557A` | secondary text |
| `--c-text-3` | `#3D3D5C` | body on light |
| `--c-tag` | `#FFE55C` | the single "Winner takes it home" tag only |
| `--c-phase-1` | `#1FB66B` | Warm-up (5:00) |
| `--c-phase-2` | `#F2C230` | Heating (3:00) |
| `--c-phase-3` | `#F27A1A` | Hot (1:00) |
| `--c-phase-4` | `#D62F33` | Final (0:30) |
| `--c-final-bg` | `#B4262A` | clock capsule in last 10 s |
| `--c-leading` / `--c-leading-bg` | `#11793F` / `#E3F7EC` | status leading |
| `--c-outbid` / `--c-outbid-bg` | `#8A5A00` / `#FFF3DC` | status outbid, warnings |
| `--c-offline` | `#8C8BA8` | offline clock/text |
| `--c-danger-bg` | `#FDECEC` | payment failed icon bg |
| `--c-practice-bg` | `#E9E8FF` | practice banner, "you" row highlight |
| `--c-toast` | `#10112A` | toasts |

Type: **Inter** (Latin, numbers) + **Noto Sans Ethiopic** (Amharic), weights 400–800.
- Clock: 56–64 px / 800 / tabular / letter-spacing −1 px
- Display 26/34/700 · Title 18/24/700 · Body 15/24/400 (Ethiopic needs the taller line) · Small 13/18 (Amharic minimum) · 12 px only for timestamps.
Shape: buttons radius 14–16, height 52–56; cards 16–20; bottom sheets 24 top radius with a 40×4 grabber; chips 12; all targets ≥ 48 px.
Elevation: sheets/bar `0 -8px 28px rgba(27,26,58,.12)`; toasts `0 10px 24px rgba(16,17,42,.35)`.

## 3. Components (`packages/ui`)
| Component | Variants / states |
|---|---|
| `BidButton` | `ready` "Bid · ETB 2" (mint) · `back` "Bid back · ETB 10" (mint) · `sending` (busy mint, spinner, disabled, `aria-busy`) · `leading` (green outline, check, disabled) · `topup` (indigo, plus icon) · `allused` (grey, lock) · `daily` (grey, lock) · `off` "Reconnecting…" (grey, refresh) · `ended` (grey) · `practice` "Bid · practice" |
| `ClockCapsule` | live (indigo bg, ring = phase colour) · final ≤10 s (red bg, pink ring, pulse 1→1.06 each second) · offline/ended (grey) |
| `PhaseBar` | 4 segments; current segment wider (flex 2.2); past segments 40% opacity; offline all grey |
| `PhaseBadge` | colour dot + name + reset ("Hot · 1:00") |
| `StatusLine` | amber+up-arrow (outbid) · green+check (leading) · neutral+info · offline+wifi-off |
| `SpendBar` | "Bids left N" · "Spent ETB x / 168" + 6 px progress (amber when maxed) · optional today-vs-limit line at ≥ 80% (amber) / 100% (red) |
| `Sheet` | bottom sheet with scrim `rgba(16,17,42,.6)`; title, summary rows card, primary + text button |
| `Toast` | dark; info (amber icon) "Too late." · success (green check) "Bid #5 placed." |
| `Banner` | phase (orange, 3 s, slides down) · reconnecting (grey) · practice (purple) |
| `Chip` | balance chip (wallet icon) · tag (yellow) · amount chips 50/100/200/500 (selected = indigo 2 px border) |
| `Tabs` | segmented: Live now · Upcoming · Results |
| `DropCard` | image well + time badge, name, "2,140 joined", button "Join · ETB 10" / "Enter live" / "Joined" |
| `BottomNav` | floating; Drops · Wallet · Settings; active = indigo pill with label |
| `Switch`, `Stepper` (claim), `LedgerRow`, `FeedRow` (avatar initial, handle, "(you)" tag, masked phone or "number hidden", #seq, "6 s ago"), `LeaderRow` |
| `States` | G1 skeleton · G2 empty · G3 offline · G4 payment failed (sheet) · G5 joining closed · G6 on a break (countdown) · G7 couldn't reach you |

Motion & haptics: tap → spinner lock until the server answers; bid placed → one short haptic + green toast; outbid → double haptic, amber status slides in; last 10 s → clock pulse; phase change → banner slides down, stays 3 s. Respect `prefers-reduced-motion` (no pulse, no confetti).

## 4. Screens → routes
| Frame | Route / surface | Key content & behaviour |
|---|---|---|
| A1 Welcome | `/welcome` | 6 rules, 18+ checkbox, "Get started" → `POST /me/consent`. Shown when `consentRequired`. |
| A2 Home | `/` | balance chip, tabs, drop cards, recent winners, bottom nav. A live drop the user hasn't joined shows "Join · ETB 10" (§8.8); one they joined shows "Enter live". G1 while loading, G2 if empty. |
| A3 Detail | `/drop?id=` | top bar: back · "Starts in 5:14:30" · share; image + yellow tag; specs; "Sold in Addis at [STORE]"; 3 stats (entry ETB 10 · joined · each bid ETB 2–40); fee table (entry + 10 bids, totals, last total red = 168); phase timeline; 6 rules; sticky "Join drop · ETB 10" with "Joining closes at 8:00 PM · entry fee is non-refundable". |
| A4 Pay entry | sheet on `/drop` | rows: Entry fee ETB 10 · From your balance ETB 85 → 75 · Each bid ETB 2–40; note (non-refundable, max 168); "Pay ETB 10 & join" / "Not now". Then Joined sheet: reminders (15 min, 1 min in app) + SMS switch; "Go to waiting room" / "See other drops". |
| A4b Low balance | sheet | Entry 10 · Balance 6 · You need ETB 4 more; chips 50/100/200; "Top up ETB 100 & join" → telebirr → back and join with the **same idempotency key**. |
| A5a–c Practice | `/practice` | intro sheet (no entry fee · no real prize · same rules) → LiveRoom in practice mode (purple banner, bots "Bot_1…", label "Practice bot", 1:00 clock) → practice result. |
| B1 Waiting | `/drop/wait?id=` | countdown to start, joined count, readiness card ("covers 6 of 10 bids — top up ETB 100"), SMS reminder toggle. Auto-navigates to live at start. |
| B2–B4 Top-up | sheet + telebirr | amount chips + custom; "Pay with telebirr" → bridge; success "ETB 100 added. Balance ETB 185"; G4 on failure. |
| C1–C11 Live | `/drop/live?id=` | see §5. |
| D1–D4 Result | `/drop/result?id=` | won (restrained celebration, "Claim my prize") · lost (winner, your bids/spend, total bids, bid log link, next drop card) · cancelled (reason + refunded amount incl. entry) · no winner. |
| E1–E3 Claim | `/claim?id=` | E1 confirm name (**locked**) + contact phone (editable) → E2 "We'll call you" (number, 3 steps, calls come from [SUPPORT NUMBER], never ask PIN) → E3 status timeline. G7 after 2 missed calls: "Call me again" / "Change phone number". |
| F1 Wallet | `/wallet` | big balance, top up, today vs limit bar, history rows ("Bid #4 · Galaxy A17 −ETB 8", "Entry fee · Galaxy A17 −ETB 10", "Top-up · telebirr +ETB 100"). **Add "Return unused balance to telebirr"** (§8). |
| F2 Settings | `/settings` | profile (handle, masked own number, "signed in with telebirr"); Play: How it works · Fairness · My limits; App: Language (አማ/EN) · Drop reminders · Show my number to bidders · Help; Terms · Privacy. |
| F3 How it works | `/settings/how` | entry, bids, clock explained. |
| F4 Fairness | `/settings/fairness` | no-house-bidding pledge, how the winner is decided, bid logs, daily hash, winners. |
| F5 My limits | `/settings/limits` | daily ETB 300 / monthly ETB 2,000 with bars; lower now / raise after 24 h; breaks 24h/7d/30d; self-exclude 6 months (caution sheet). |
| F6 Help | `/settings/help` | FAQ, chat, call, report a problem (prefills drop + receipts). |
| F7 Reality check | sheet in live/result | "You've spent ETB 130 over the last 3 drops without a win. Take a break?" |
| G1–G7 | `States` | loading skeleton · no drops (+ "Turn on drop alerts", "Try a practice drop") · offline · payment failed · joining closed ("Watch live" / "See upcoming drops") · on a break (countdown) · couldn't reach you. |

## 5. Live room (C-states) in detail
Layout (360 × 800): app bar 52 px (back, "Live drop", "Live · 1,284 joined" with red dot, phase badge) → scroll area (optional practice banner 40 px; product row 72 px; leader row 64 px, green bg when it's you; "Latest bids" + "Full bid log" link; 5 feed rows 46 px) → **pinned bottom bar** (white, 24 px top radius): toast slot above; clock capsule (min 196 × 76) + phase bar; status line; "Bids left / Spent x / 168" + progress; today-vs-limit line (≥ 80%); quick top-up chips (topup state); bid button 56 px; hint line ("Next bid ETB 10 · then ETB 15" / "…your last one"); "See my limits" link (daily state).

| State | Clock | Status | Button | Hint / extras |
|---|---|---|---|---|
| C1 first | 0:52 | neutral "You haven't bid yet" | ready "Bid · ETB 2" | First-bid sheet: Entry fee (paid) ETB 10 ✓ · 10 bids at most ETB 158 · **Most this drop can cost ETB 168** · "Got it, bid ETB 2" / "Not now" |
| C2 sending | — | unchanged | sending "Placing bid…" | "The button stays locked until we confirm, so you can't pay twice" |
| C3 accepted | 1:00 | green "You're leading" | leading | toast "Bid #5 placed. ETB 10 · you're leading" |
| C4 leading | 0:38 | green | leading | "We'll let you know if someone bids" |
| C5 outbid | 0:47 | amber "You've been outbid by Meron_19" | back "Bid back · ETB 10" | next-fee hint |
| C6 phase | 0:44 | — | — | orange banner "Final phase in 1:00. The clock drops to 30 sec." |
| C7 final | 0:07 red pulse | — | — | phase 4 |
| C8 too late | 0:00 grey | neutral "Drop ended · result coming" | ended | toast "Too late. The clock hit zero 0.4 s before your bid arrived. You weren't charged." (`lateByMs`) |
| C9a top up | 0:33 | "Balance ETB 4 · next bid ETB 10" | topup + chips | "Tops up with telebirr, then brings you back here" (no top-up allowed in Final phase → show limits text instead) |
| C9b all used | 0:21 | "You've used all 10 bids. Wait for the result." | allused | "You've reached the ETB 168 max for this drop" |
| C9c daily | 0:36 | "You've reached your daily limit (ETB 300)" | daily | "See my limits" link |
| C10 reconnecting | dim | offline "Connection lost" | off | grey banner; scroll area 55% opacity; "The clock keeps running on our server" |
| C11 near limit | 0:29 | — | — | "Today ETB 246 of your ETB 300 limit" (amber) |
| Spectator | normal | "Watching live" | **join bar** while the drop is live: "Join · ETB 10" opens A4 (A4b when the balance is short); after the server's 201 the room resubscribes and shows the bid bar (§8.8) | no bid bar once joining is closed ("Joining closed — watching live", from G5 "Watch live") |

## 6. Error code → UI
| API code | UI |
|---|---|
| network / ws stale | C10 in live, G3 elsewhere |
| `TOO_LATE` | C8 toast with `lateByMs` |
| `ALREADY_LEADING` | refresh `you` → C4 |
| `NO_BIDS_LEFT` | C9b |
| `INSUFFICIENT_FUNDS` | C9a (live) / A4b (join, use `shortfallSantim`) |
| `LIMIT_REACHED_DAILY` / `_MONTHLY` | C9c / limits sheet |
| `ON_BREAK` / `EXCLUDED` | G6 with `breakUntil` |
| `JOIN_CLOSED` | G5 (only for a drop that is over, paused, postponed or cancelled: a live drop stays joinable, §8.8) |
| `FEE_CHANGED` | refetch state, toast "Price updated — tap again" |
| `NOT_LIVE` | refetch snapshot (likely ended → result) |
| `CONSENT_REQUIRED` | A1 |
| telebirr `FAILED` | G4 |
| claim `UNREACHABLE` | G7 |

## 7. Copy
Starter strings in `docs/design/copy/en.json` and `am.json` (taken from the design). Amharic must be reviewed by a native copywriter before pilot. Never use: bet, chance, luck, jackpot, win big.

## 8. Corrections to the design (implement these, not the mock)
1. **Wallet (F1)**: add "Return unused balance to telebirr" (PRD requirement; API `POST /wallet/returns`).
2. **Claim (E1)**: name is **read-only** (from telebirr KYC); only the contact phone is editable. E2 secondary button → "Change phone number".
3. **Settings (F2)**: "Show my number to bidders" defaults **OFF**.
4. **Masking**: always last 2 digits — `+251 9•• ••• •42` (Settings mock shows 3).
5. **Entry fee**: comes from the API (`entryFeeSantim`); when 0, hide entry rows and show "Join drop · Free"; max-spend = entry + ladder total from the API, never hard-coded 168.
6. **No top-ups in the Final phase** (PRD §7.2): in C9a during phase 4 show "Top-ups are paused in the final phase" instead of chips.
7. **Paid bids only (24 Nov 2026, ADR-F09).** No free bid tokens anywhere: drop the free-bids chip on A2, "+ 2 free bids" on F1, the free-bid labels on the bid button and C1, and the "Use free bids first?" sheet. Every bid shows its ETB fee; a user short of it tops up (A4b, B1's readiness card, C9a).
8. **Join while live (24 Nov 2026, ADR-F10; waits for contract request 019).** Joining stays open until the drop ends. A2's card for a live drop the user hasn't joined says "Join · ETB 10"; A3 keeps its sticky join bar while live, and its line under the button says joining is open until the drop ends (copy from the product owner, am and en) instead of "Joining closes at 8:00 PM"; the live room's spectator state gets a join bar in place of the bid bar. G5 "Joining closed" stays for a drop that is over, paused, postponed or cancelled. A late joiner's first bid still opens C1.
