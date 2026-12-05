"use client";

// The hero's slides (docs/drop-handoff-v3/FRONTEND.md §3.1, the board "V3 Slides"; F78 plan D4–D9, D21; F83 plan
// D4–D6): mix (the live drop's card, the latest eligible winner's strip, the next kit's strip), winner (the winner's card
// and receipt: entry + bids … total, and players), poster (the brand slide), kit (the next business kit) and live (the
// big live card). Every number is the API's: a guest's live card shows LIVE and the count, never a clock (the owner,
// Q1); launch mode hides small counts (F83 D4). Amounts: the prize, the entry and the total from the API, the join fee
// and a kit's max from the slide's drop (rule 7), the "nobody spends more" line from `/config` `defaultDrop` (the
// owner's call); formatted at render.
import type { Schemas } from "@drop/api";
import { useDateLine, useFormatEtb, useLocale, useT } from "@drop/i18n";
import { serverNowMs } from "@drop/core-ts";
import { ChevronRightIcon, useNow } from "@drop/ui";
import { Avatar, Photo, StatusPill, TrophyIcon, safePhoto } from "@drop/ui/kit";
import { memo, type CSSProperties, type ReactNode } from "react";
import { addisDay, useAddisDate } from "../../../lib/addis-date";
import { dropHref } from "../../../lib/links";
import { ShellLink } from "../../../shell/shell-link";
import { detailHref } from "../../drops/drop-card-action";
import { GLOW_MINT, HL_MINT } from "../card-parts";
import { UsersIcon } from "../icons";
import { ItemChips, KitTag, ShieldIcon, useItemsLine } from "../kit-parts";
import { useShowsCount } from "../launch-mode";
import { useHomeOffset } from "../server-offset";
import { useLoop } from "./loop";
import type { HeroSlide } from "./pick-slides";

type Drop = Schemas["DropSummary"];
type Winner = Schemas["Winner"];

/** The board's headline sizes; Amharic at line-height 1.5 (CLAUDE.md rule 8, checkScreen()), over the board's 1.36. */
const HEADLINE = {
  mix: { en: [36, 42, -1.2], am: [28, 42, -0.3] },
  standard: { en: [28, 34, -0.6], am: [25, 38, -0.2] },
  big: { en: [48, 50, -1.6], am: [36, 54, -0.4] },
} as const;

/** A circle of `size` px (the glows behind pictures). */
const circle = (size: number, at: CSSProperties): CSSProperties => ({
  ...GLOW_MINT,
  ...at,
  width: size,
  height: size,
});

/**
 * The board's one-off sizes and places, inline (as F77's glows): Home's own, so the stylesheet every route loads gets no
 * utility for them (the 290 kB gate).
 */
const AT = {
  mixGlow: circle(280, { left: -70, top: -50 }),
  winnerGlow: circle(240, { right: -60, top: 40 }),
  // Smaller than the board's 280: it fades out inside the slide, never cut by the hero's edge (review D2).
  posterGlow: circle(220, { left: "50%", top: 0, marginLeft: -110 }),
  liveGlow: circle(300, { left: "50%", top: -60, marginLeft: -150 }),
  mixPicture: { width: 118, height: 132 },
  winnerPicture: { height: 104 },
  livePicture: { height: 128 },
  /** "winner strip #FFFBEA" (FRONTEND §1) and its line. */
  strip: { backgroundColor: "#fffbea", boxShadow: "inset 0 0 0 1px #f3e3b0" },
  dot: { width: 7, height: 7 },
  marker: { padding: "0 3px" },
  poster: { height: 176 },
  phone: {
    left: "50%",
    top: 8,
    width: 150,
    height: 120,
    marginLeft: -75,
    transform: "rotate(-8deg)",
  },
  chip: {
    right: 52,
    top: 18,
    height: 48,
    fontSize: 28,
    boxShadow: "0 8px 20px rgba(214, 47, 51, 0.3)",
  },
  pill: { left: "50%", top: 146, height: 30, maxWidth: "100%", transform: "translateX(-50%)" },
  trophy: { right: -4, bottom: -4, boxShadow: "0 0 0 2px #fffbea" },
  /** The kit green (FRONTEND §1): strip and card `#E8FBF5` with the `#BDEFE0` line. */
  kitStrip: { backgroundColor: "var(--c-mint-soft)", boxShadow: "inset 0 0 0 1px #bdefe0" },
  kitThumb: { width: 38, height: 38 },
  /** The board's white glow, centred above the kit picture on the mint card (design review D3). */
  kitGlow: {
    backgroundImage: "radial-gradient(circle, rgba(255, 255, 255, 0.95) 0%, transparent 68%)",
    left: "50%",
    top: -50,
    width: 260,
    height: 260,
    marginLeft: -130,
  },
  kitPicture: { height: 112 },
} satisfies Record<string, CSSProperties>;

function Headline({
  size,
  first,
  marked,
}: {
  size: keyof typeof HEADLINE;
  first: ReactNode;
  /** The second line, under the mint marker. */
  marked?: ReactNode;
}) {
  const locale = useLocale();
  const [fontSize, lineHeight, letterSpacing] = HEADLINE[size][locale === "am" ? "am" : "en"];
  return (
    <h2
      className="font-extrabold text-text"
      style={{ fontSize, lineHeight: `${lineHeight}px`, letterSpacing }}
    >
      <span className="block">{first}</span>
      {marked ? (
        <span className="block">
          <span className="rounded-xs" style={{ ...HL_MINT, ...AT.marker }}>
            {marked}
          </span>
        </span>
      ) : null}
    </h2>
  );
}

/** The product's picture, its glow behind it (the one card style, FRONTEND §1). */
function Picture({ src, className }: { src: string | null | undefined; className: string }) {
  const photo = src ? safePhoto(src) : null;
  return photo ? (
    <Photo
      src={photo}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={`object-contain ${className}`}
    />
  ) : null;
}

/** A live dot that blinks with motion on. */
function LiveDot({ motion }: { motion: boolean }) {
  const ref = useLoop<HTMLSpanElement>("blink", motion);
  return (
    <span ref={ref} aria-hidden="true" className="shrink-0 rounded-pill bg-red" style={AT.dot} />
  );
}

/** "ETB 10 to join.", from the drop's own fee; a free drop says nothing (D8). */
function useFeeLine(drop: Drop): string | null {
  const t = useT("home");
  const etb = useFormatEtb();
  return drop.entryFeeSantim > 0 ? t("hero.fee", { fee: etb(drop.entryFeeSantim) }) : null;
}

/** "worth ETB 35,000", or nothing when the API has no worth. */
function useWorth(santim: number | null | undefined): string | null {
  const t = useT("home");
  const etb = useFormatEtb();
  return santim == null ? null : t("hero.worth", { worth: etb(santim) });
}

/** The server's minute: Home's offset (the shared lists' X-Server-Time for a guest, F83 D7), the phone's before one. */
function useMinute(): number | null {
  const minute = useNow(60_000);
  const offset = useHomeOffset();
  return minute === null ? null : serverNowMs({ clientNowMs: minute, serverOffsetMs: offset ?? 0 });
}

/** The winner's day: Today, Yesterday, or the date (Ethiopian in Amharic, as the app's day headings). */
function useWonDay(winner: Winner): string {
  const common = useT("common");
  const date = useAddisDate();
  const minute = useMinute();
  const day = addisDay(winner.closedAt);
  if (minute !== null) {
    const today = addisDay(new Date(minute).toISOString());
    if (day === today) return common("dateToday");
    if (day === addisDay(new Date(minute - 86_400_000).toISOString()))
      return common("dateYesterday");
  }
  return date(day);
}

const resultHref = (winner: Winner) =>
  dropHref("/drop/result", { id: winner.dropId, code: winner.code }) ?? "/winners/";

// ——— Slide 1: mix ———

function MixLiveCard({ drop }: { drop: Drop }) {
  const t = useT("home");
  const worth = useWorth(drop.product.referencePriceSantim);
  const shows = useShowsCount();
  return (
    <ShellLink
      href={detailHref(drop) ?? "/drops/"}
      className="relative mt-s-5 flex items-center overflow-hidden rounded-v3-card bg-white text-text shadow-card-v3 inset-shadow-ring-1 focus-ring"
    >
      <span aria-hidden="true" className="absolute rounded-pill" style={AT.mixGlow} />
      <span aria-hidden="true" className="relative shrink-0" style={AT.mixPicture}>
        <Picture
          src={drop.product.imageSmall ?? drop.product.image}
          className="absolute inset-0 size-full p-s-4"
        />
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col gap-s-1 pr-s-5">
        <span className="flex flex-wrap items-center gap-s-2">
          <StatusPill kind="live" />
          {shows(drop.registeredCount, drop.status) ? (
            <span className="text-micro font-semibold text-text-3">
              {t("bidding", { count: drop.registeredCount })}
            </span>
          ) : null}
        </span>
        <span className="truncate text-body-s font-bold">{drop.product.name}</span>
        {worth ? <span className="text-micro text-text-3">{worth}</span> : null}
      </span>
    </ShellLink>
  );
}

function WinnerStrip({ winner }: { winner: Winner }) {
  const t = useT("home");
  const etb = useFormatEtb();
  const when = useWonDay(winner);
  return (
    <ShellLink
      href={resultHref(winner)}
      className="relative mt-s-3 flex min-h-tap-min items-center gap-s-4 rounded-box px-s-5 py-s-3 text-text focus-ring"
    >
      <span aria-hidden="true" className="absolute inset-0 rounded-box" style={AT.strip} />
      <span className="relative shrink-0">
        <Avatar nickname={winner.winnerHandle} size="lg" />
        <span
          aria-hidden="true"
          className="absolute flex size-5 items-center justify-center rounded-pill bg-yellow-strong text-yellow-text"
          style={AT.trophy}
        >
          <TrophyIcon className="size-3" />
        </span>
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col">
        <span className="text-caption font-bold">
          {t("hero.mWin1", { name: winner.winnerHandle, product: winner.productName })}
        </span>
        <span className="text-micro text-yellow-text">
          {t("hero.mWin2", { when, total: etb(winner.winnerSpentSantim) })}
        </span>
      </span>
      <ChevronRightIcon className="relative size-5 shrink-0 text-yellow-text" />
    </ShellLink>
  );
}

/** The kit's day and time: "Live now" once it runs, else the cards' date line on the server's minute. */
function useKitWhen(kit: Drop): string {
  const t = useT("home");
  const dateLine = useDateLine();
  const minute = useMinute();
  return kit.status === "LIVE" || kit.status === "PAUSED"
    ? t("liveNow")
    : dateLine(kit.startAt, minute ?? Date.parse(kit.startAt));
}

/** "Win a whole Game zone kit" over "Sun 8:00 PM · 2 × Smart TV + 2 × PS5 · max ETB 168" (the kit's own max). */
function KitStrip({ kit }: { kit: Drop }) {
  const t = useT("home");
  const etb = useFormatEtb();
  const when = useKitWhen(kit);
  const items = useItemsLine(kit);
  const max = typeof kit.maxSpendSantim === "number" ? etb(kit.maxSpendSantim) : null;
  const line = max
    ? t("kits.strip2", { when, items, max })
    : [when, items].filter(Boolean).join(" · ");
  return (
    <ShellLink
      href={detailHref(kit) ?? "/drops/"}
      className="relative mt-s-3 flex min-h-tap-min items-center gap-s-4 rounded-box px-s-5 py-s-3 text-text focus-ring"
    >
      <span aria-hidden="true" className="absolute inset-0 rounded-box" style={AT.kitStrip} />
      <span
        aria-hidden="true"
        className="relative shrink-0 overflow-hidden rounded-md bg-white"
        style={AT.kitThumb}
      >
        <Picture src={kit.product.imageSmall ?? kit.product.image} className="size-full p-s-1" />
      </span>
      <span className="relative flex min-w-0 flex-1 flex-col">
        <span className="text-caption font-bold">
          {t("kits.strip1", { name: kit.product.name })}
        </span>
        <span className="text-micro text-text-2">{line}</span>
      </span>
      <ChevronRightIcon className="relative size-5 shrink-0 text-link" />
    </ShellLink>
  );
}

function MixSlide({ drop, winner, kit }: { drop: Drop; winner: Winner | null; kit: Drop | null }) {
  const t = useT("home");
  const fee = useFeeLine(drop);
  return (
    <>
      <Headline size="mix" first={t("hero.mH1a")} marked={t("hero.mH1b")} />
      <p className="mt-s-1 text-body-s text-text-2">
        {fee ? `${fee} ${t("hero.mSub")}` : t("hero.mSub")}
      </p>
      <MixLiveCard drop={drop} />
      {winner ? <WinnerStrip winner={winner} /> : null}
      {kit ? <KitStrip kit={kit} /> : null}
    </>
  );
}

// ——— Slide 2: winner ———

/**
 * The receipt's entry (0.13.41's `Winner.entryFeeSantim`): with the bid fees it makes `winnerSpentSantim`. Null for a
 * free entry (never "ETB 0 entry"), a 0.13.40 answer without it, or numbers that can't add up (F83 plan D5).
 */
export function receiptEntry(winner: Winner): number | null {
  const entry = winner.entryFeeSantim;
  if (typeof entry !== "number" || entry <= 0 || entry > winner.winnerSpentSantim) return null;
  return entry;
}

function WinnerSlide({ winner, maxSantim }: { winner: Winner; maxSantim: number | null }) {
  const t = useT("home");
  const card = useT("dropCard");
  const etb = useFormatEtb();
  const date = useAddisDate();
  const worth = useWorth(winner.referencePriceSantim);
  const shows = useShowsCount();
  const total = etb(winner.winnerSpentSantim);
  const day = date(addisDay(winner.closedAt));
  // "980 players" (0.13.41) unless launch mode hides it or a 0.13.40 answer lacks it (F83 D4, D5).
  const players =
    typeof winner.registeredCount === "number" && shows(winner.registeredCount, null)
      ? winner.registeredCount
      : null;
  const bids = card("bids", { count: winner.winnerBidsUsed });
  const entry = receiptEntry(winner);
  return (
    <>
      {/* "A new phone" only for a phone (D7): any other prize is named. */}
      <Headline
        size="standard"
        first={winner.category === "PHONE" ? t("hero.wH1a") : winner.productName}
        marked={t("hero.wH1b", { total })}
      />
      <ShellLink
        href={resultHref(winner)}
        className="relative mt-s-5 block overflow-hidden rounded-v3-card bg-white p-s-6 text-text shadow-card-v3 inset-shadow-ring-1 focus-ring"
      >
        <span aria-hidden="true" className="absolute rounded-pill" style={AT.winnerGlow} />
        <span className="relative flex items-center gap-s-4">
          <Avatar nickname={winner.winnerHandle} size="lg" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-v2-body font-bold">{winner.winnerHandle}</span>
            <span className="text-micro text-text-3">
              {players === null
                ? t("hero.wWhen", { date: day })
                : t("hero.wWhenN", { date: day, count: players })}
            </span>
          </span>
          <span className="inline-flex h-6.5 shrink-0 items-center gap-1.25 rounded-pill bg-yellow-tint px-2.5 text-micro font-bold text-yellow-text">
            <TrophyIcon className="size-3" />
            {t("hero.wTag")}
          </span>
        </span>
        <span aria-hidden="true" className="relative block" style={AT.winnerPicture}>
          <Picture
            src={winner.imageMedium ?? winner.image}
            className="absolute inset-0 size-full p-s-2"
          />
        </span>
        <span className="relative flex items-baseline justify-between gap-s-3">
          <span className="min-w-0 truncate text-body-l font-bold">{winner.productName}</span>
          {worth ? (
            <span className="shrink-0 text-caption font-semibold text-text-3">{worth}</span>
          ) : null}
        </span>
        {/* The receipt (Q2, 0.13.41): "ETB 10 entry + 5 bids … ETB 38"; F78's "5 bids" alone without a paid entry. */}
        <span className="relative mt-s-4 flex items-center justify-between gap-s-3 rounded-box bg-paper px-s-5 py-s-4">
          <span data-receipt className="text-micro text-text-3">
            {entry === null ? bids : t("hero.wMath", { entry: etb(entry), bids })}
          </span>
          <span className="shrink-0 text-v2-title font-bold text-green-text tabular-nums">
            {total}
          </span>
        </span>
      </ShellLink>
      {maxSantim !== null ? (
        <p className="mx-s-1 mt-s-4 text-center text-micro text-text-3">
          {t("hero.wHonest", { max: etb(maxSantim) })}
        </p>
      ) : null}
    </>
  );
}

// ——— Slide 3: poster ———

/** The board's tilted phone (decoration). */
function PhoneArt() {
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" focusable="false" className="size-full">
      <rect x="104" y="18" width="62" height="126" rx="12" fill="#B9CCDA" />
      <rect x="112" y="28" width="22" height="34" rx="8" fill="#1B1A3A" />
      <circle cx="123" cy="38" r="5" fill="#4A4970" />
      <circle cx="123" cy="53" r="5" fill="#4A4970" />
      <rect x="44" y="10" width="64" height="134" rx="12" fill="#1B1A3A" />
      <rect x="48" y="14" width="56" height="126" rx="9" fill="#4C6FFF" />
      <path
        d="M48 96 C 66 76, 86 116, 104 90 V131 a9 9 0 0 1 -9 9 H57 a9 9 0 0 1 -9 -9z"
        fill="#9DB4FF"
      />
      <path
        d="M48 112 C 70 98, 84 128, 104 110 V131 a9 9 0 0 1 -9 9 H57 a9 9 0 0 1 -9 -9z"
        fill="#C7D3FF"
      />
      <circle cx="76" cy="20" r="2" fill="#1B1A3A" />
    </svg>
  );
}

/**
 * The pill: the drop's name, then "Live now" for a running drop or its day and time (D4). Never the board's "final
 * seconds": a guest has no clock to back it (the owner, Q1; review S1). Q1's follow-up can bring it back with the clock.
 */
function PosterPill({ drop, motion }: { drop: Drop; motion: boolean }) {
  const t = useT("home");
  const dateLine = useDateLine();
  const minute = useMinute();
  const live = drop.status === "LIVE" || drop.status === "PAUSED";
  const label = t("hero.tNext", {
    name: drop.product.name,
    when: live ? t("liveNow") : dateLine(drop.startAt, minute ?? Date.parse(drop.startAt)),
  });
  return (
    <span
      className="absolute inline-flex items-center gap-s-2 rounded-pill bg-white px-s-5 text-caption font-bold whitespace-nowrap text-text inset-shadow-ring-1"
      style={AT.pill}
    >
      {live ? <LiveDot motion={motion} /> : null}
      <span className="truncate">{label}</span>
    </span>
  );
}

function PosterSlide({ drop, motion }: { drop: Drop | null; motion: boolean }) {
  const t = useT("home");
  const phone = useLoop<HTMLSpanElement>("float", motion);
  const chip = useLoop<HTMLSpanElement>("pulse", motion);
  return (
    <>
      <Headline size="big" first={t("hero.tH1a")} marked={t("hero.tH1b")} />
      <div className="relative" style={AT.poster}>
        <span aria-hidden="true" className="absolute rounded-pill" style={AT.posterGlow} />
        {/* Tilted −8° at rest; the float moves it with motion on. */}
        <span ref={phone} className="absolute" style={AT.phone}>
          <PhoneArt />
        </span>
        <span
          ref={chip}
          aria-hidden="true"
          className="absolute inline-flex items-center rounded-pill bg-red px-s-7 font-extrabold text-white tabular-nums"
          style={AT.chip}
        >
          0:03
        </span>
        {drop ? <PosterPill drop={drop} motion={motion} /> : null}
      </div>
      <p className="mx-s-1 mt-s-3 text-center text-body-s text-text-2">{t("hero.tSub")}</p>
    </>
  );
}

// ——— Slide 5: live ———

function LiveSlide({ drop, motion }: { drop: Drop; motion: boolean }) {
  const t = useT("home");
  const fee = useFeeLine(drop);
  const worth = useWorth(drop.product.referencePriceSantim);
  const shows = useShowsCount();
  return (
    <>
      <p className="mt-s-1 flex items-center gap-s-3 text-caption font-bold text-red-text">
        <LiveDot motion={motion} />
        {/* Launch mode (F83 D4): "Live now" without a small count. */}
        {shows(drop.registeredCount, drop.status)
          ? t("hero.cEyebrow", { count: drop.registeredCount })
          : t("liveNow")}
      </p>
      {/* "This phone…" only for a phone (D7); the card names any other prize. */}
      {drop.product.category === "PHONE" ? (
        <Headline size="standard" first={t("hero.cH1")} />
      ) : null}
      <ShellLink
        href={detailHref(drop) ?? "/drops/"}
        className="relative mt-s-5 block overflow-hidden rounded-v3-card bg-white px-s-5 text-text shadow-card-v3 inset-shadow-ring-1 focus-ring"
      >
        <span aria-hidden="true" className="absolute rounded-pill" style={AT.liveGlow} />
        {/* As tall as its content: the board's 240 px held the clock a guest doesn't get (review D1). */}
        <span className="relative flex flex-col items-center pb-s-6">
          <span aria-hidden="true" className="relative block w-full" style={AT.livePicture}>
            <Picture
              src={drop.product.imageMedium ?? drop.product.image}
              className="absolute inset-0 size-full p-s-3"
            />
          </span>
          {/* A guest has no clock (the owner, Q1): LIVE where the clock goes. */}
          <span className="relative mt-s-3">
            <StatusPill kind="live" />
          </span>
          <span className="relative mt-s-3 w-full truncate text-center text-v2-body font-bold">
            {drop.product.name}
            {worth ? <span className="font-semibold text-text-3"> · {worth}</span> : null}
          </span>
        </span>
      </ShellLink>
      <p className="mx-s-1 mt-s-4 text-center text-body-s text-text-2">
        {fee ? `${t("hero.cSub")} ${fee}` : t("hero.cSub")}
      </p>
    </>
  );
}

// ——— Slide 4: kit (F83 plan D6) ———

function KitSlide({ kit, motion }: { kit: Drop; motion: boolean }) {
  const t = useT("home");
  const etb = useFormatEtb();
  const worth = useWorth(kit.product.referencePriceSantim);
  const when = useKitWhen(kit);
  const shows = useShowsCount();
  const picture = useLoop<HTMLSpanElement>("bob", motion);
  const running = kit.status === "LIVE" || kit.status === "PAUSED";
  // The slide's own word (the handoff's kbPlayers, as the winner slide's); the big card keeps dropCard.players.
  const players = shows(kit.registeredCount, kit.status)
    ? running
      ? t("bidding", { count: kit.registeredCount })
      : t("kits.players", { count: kit.registeredCount })
    : null;
  return (
    <>
      <div>
        <KitTag />
      </div>
      <div className="mt-s-2">
        <Headline size="standard" first={t("kits.sH1a")} marked={t("kits.sH1b")} />
      </div>
      <ShellLink
        href={detailHref(kit) ?? "/drops/"}
        className="relative mt-s-5 block overflow-hidden rounded-v3-card p-s-6 text-text focus-ring"
      >
        <span aria-hidden="true" className="absolute inset-0 rounded-v3-card" style={AT.kitStrip} />
        <span aria-hidden="true" className="absolute rounded-pill" style={AT.kitGlow} />
        <span ref={picture} aria-hidden="true" className="relative block" style={AT.kitPicture}>
          <Picture
            src={kit.product.imageMedium ?? kit.product.image}
            className="absolute inset-0 size-full p-s-2"
          />
        </span>
        <span className="relative mt-s-2 flex items-baseline justify-between gap-s-3">
          <span className="min-w-0 truncate text-body-l font-bold">{kit.product.name}</span>
          {worth ? (
            <span className="shrink-0 text-caption font-semibold text-text-3">{worth}</span>
          ) : null}
        </span>
        <span className="relative block">
          <ItemChips drop={kit} onMint />
        </span>
        {/* Players on the left, the day and time in bold green on the right (the board; design review D1). */}
        <span className="relative mt-s-3 flex flex-wrap items-center justify-between gap-x-s-3 text-caption">
          {players ? (
            <span className="inline-flex items-center gap-s-1 font-bold text-text">
              <UsersIcon className="size-3.5" />
              {players}
            </span>
          ) : null}
          <span className="font-bold text-link">{when}</span>
        </span>
        {typeof kit.maxSpendSantim === "number" ? (
          <span className="relative mt-s-4 flex items-center justify-between gap-s-3 rounded-box bg-white px-s-5 py-s-4">
            <span className="inline-flex items-center gap-s-2 text-micro text-text-3">
              <ShieldIcon className="size-3.5 shrink-0 text-green-text" />
              {t("kits.maxL")}
            </span>
            <span className="shrink-0 text-v2-title font-bold text-green-text tabular-nums">
              {etb(kit.maxSpendSantim)}
            </span>
          </span>
        ) : null}
      </ShellLink>
    </>
  );
}

/** One slide's content, by its kind; kept as it is while the track moves under a finger (review Q5). */
export const SlideContent = memo(function SlideContent({
  slide,
  maxSantim,
  motion,
}: {
  slide: HeroSlide;
  /** `/config` `defaultDrop.maxSpendSantim`, null without an answer (D9). */
  maxSantim: number | null;
  /** Micro-animations on (not reduced motion). */
  motion: boolean;
}) {
  switch (slide.kind) {
    case "mix":
      return <MixSlide drop={slide.drop} winner={slide.winner} kit={slide.kit} />;
    case "winner":
      return <WinnerSlide winner={slide.winner} maxSantim={maxSantim} />;
    case "poster":
      return <PosterSlide drop={slide.drop} motion={motion} />;
    case "kit":
      return <KitSlide kit={slide.kit} motion={motion} />;
    case "live":
      return <LiveSlide drop={slide.drop} motion={motion} />;
  }
});
