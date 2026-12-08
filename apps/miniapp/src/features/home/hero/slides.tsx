"use client";

// The hero's slides (the owner's poster slides, 6 Dec 2026: the board "Guest home (poster hero slides)"; F85 plan D2–D12):
// every one built like "Last tap wins" — a two-line headline with the mint band on line 2, a 176 px stage (the mint glow,
// one picture, one floating chip, the shadow line, one white pill) and one centred line. Poster (the brand slide), live
// ("Goes home tonight": LIVE and the count, never a clock for a guest, the owner's Q1), winner ("Won for ETB {spent}"
// with the receipt line) and kit ("Win a business kit": its own max, its items and a phrase for its category). Every
// number is the API's: the spent, the entry and the worth from `/winners`, a live drop's fee and a kit's max from the
// slide's drop (rule 7), the "no one spends over" line from `/config` `defaultDrop` (the owner's call); formatted at
// render. Launch mode hides small counts (F83 D4).
import type { AppConfig, Schemas } from "@drop/api";
import { useDateLine, useFormatEtb, useLocale, useT } from "@drop/i18n";
import { serverNowMs } from "@drop/core-ts";
import { noBreak, useNow } from "@drop/ui";
import { Photo, TrophyIcon, safePhoto } from "@drop/ui/kit";
import {
  createContext,
  memo,
  useContext,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { dropHref } from "../../../lib/links";
import { ShellLink } from "../../../shell/shell-link";
import { detailHref } from "../../drops/drop-card-action";
import { isRunning } from "../../drops/drops-filter";
import { GLOW_MINT } from "../card-parts";
import { kitItems } from "../kinds";
import { BriefcaseIcon, ShieldIcon, useItemLabel } from "../kit-parts";
import { useShowsCount } from "../launch-mode";
import { useHomeOffset } from "../server-offset";
import { useLoop } from "./loop";
import type { HeroSlide } from "./pick-slides";

type Drop = Schemas["DropSummary"];
type Winner = Schemas["Winner"];
/** The terms a drop starts from (`/config` `defaultDrop`): the winner line's "no one spends over" (the owner's call). */
export type Terms = Pick<AppConfig["defaultDrop"], "entryFeeSantim" | "maxSpendSantim">;

/** The board's headline: en 48/50, am 36 at line-height 1.5 (CLAUDE.md rule 8, checkScreen(); F78 D24) over its 46. */
const HEADLINE = { en: [48, 50, -1.6], am: [36, 54, -0.4] } as const;
/**
 * The desktop board's (F93): en 76/80 at −2.6 px; am 56 at line-height 1.5 (rule 8, checkScreen(); plan D10) over its
 * 56/70.
 */
const DESKTOP_HEADLINE = { en: [76, 80, -2.6], am: [56, 84, -0.4] } as const;

/**
 * The desktop Home's slides (F93): each slide's same three parts side by side, the headline and its line in the left
 * column and the stage on the right, scaled; the stage's picture the catalogue's own (`image`, plan D6). The phone's
 * slides when absent.
 */
export const DesktopSlides = createContext(false);

/**
 * The desktop arrangement's one-off sizes, inline (Home's own, the shared stylesheet untouched). The left column's width
 * and the stage's scale come from the desktop page's CSS by the window's width (`--hero-left`, `--stage-scale`; plan
 * D12), so the 1.65× stage fits from 1024 px.
 */
const DESK = {
  row: { display: "flex", alignItems: "center", gap: 40, height: "100%" },
  left: {
    flex: "0 1 var(--hero-left, 560px)",
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
  },
  right: {
    flex: "1 0 0",
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  /** The phone's 328 × 176 stage, scaled from 46 % down (the board's origin). */
  scaled: {
    flex: "none",
    width: 328,
    transform: "scale(var(--stage-scale, 1.65))",
    transformOrigin: "50% 46%",
  },
  line: { margin: "20px 0 0", maxWidth: 470, fontSize: 20, lineHeight: "30px", textAlign: "left" },
} satisfies Record<string, CSSProperties>;

/**
 * The board's one-off sizes and places, inline (as F77's glows): Home's own, so the stylesheet every route loads gets no
 * utility for them (the 290 kB gate). Places are in the stage, 176 px tall and the slide's width less its padding.
 */
const AT = {
  /** The mint band under line 2: the board's 58–92 %. */
  band: {
    backgroundImage:
      "linear-gradient(to bottom, transparent 58%, var(--c-mint) 58%, var(--c-mint) 92%, transparent 92%)",
    boxDecorationBreak: "clone",
    WebkitBoxDecorationBreak: "clone",
    padding: "0 3px",
    borderRadius: 3,
  },
  stage: { height: 176, marginTop: 2 },
  glow: { ...GLOW_MINT, left: "50%", top: 0, width: 280, height: 280, marginLeft: -140 },
  /** The soft shadow line under the picture. */
  shadow: {
    left: "50%",
    top: 136,
    width: 170,
    height: 2,
    marginLeft: -85,
    borderRadius: "50%",
    boxShadow: "0 0 18px 6px rgba(27, 26, 58, 0.1)",
  },
  /** The poster's phone drawing, tilted −8° at rest. */
  phone: {
    left: "50%",
    top: 8,
    width: 150,
    height: 120,
    marginLeft: -75,
    transform: "rotate(-8deg)",
  },
  /** A product's own picture in the board's box: the live and winner slides' 150 × 120 (its tilted corner clears the
   * headline), the kit's 184 × 125. */
  picture: { left: "50%", top: 6, width: 150, height: 120, marginLeft: -75 },
  widePicture: { left: "50%", top: 4, width: 184, height: 125, marginLeft: -92 },
  tilt: { transform: "rotate(6deg)" },
  pill: { left: "50%", top: 146, height: 30, maxWidth: "100%", transform: "translateX(-50%)" },
  /** The 0:03 chip and the LIVE chip: red, 48 px, 28 px type. */
  red: {
    top: 18,
    height: 48,
    fontSize: 28,
    lineHeight: 1.5,
    boxShadow: "0 8px 20px rgba(214, 47, 51, 0.3)",
  },
  tapChip: { right: 52, paddingInline: 16 },
  liveChip: { left: 36, paddingInline: "14px 16px", gap: 8 },
  chipDot: { width: 9, height: 9 },
  winnerChip: {
    right: 6,
    top: 76,
    height: 42,
    maxWidth: "calc(100% - 6px)",
    paddingInline: "12px 16px",
    gap: 7,
    fontSize: 17,
    lineHeight: 1.5,
    boxShadow: "0 8px 20px rgba(214, 170, 0, 0.32)",
  },
  kitChip: {
    right: 0,
    top: 10,
    height: 40,
    maxWidth: "100%",
    paddingInline: "11px 15px",
    gap: 6,
    fontSize: 17,
    lineHeight: 1.5,
    boxShadow: "0 6px 16px rgba(17, 121, 63, 0.14)",
  },
  chipIcon: { width: 18, height: 18 },
  pillIcon: { width: 14, height: 14 },
  dot: { width: 7, height: 7 },
} satisfies Record<string, CSSProperties>;

function Headline({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const desktop = useContext(DesktopSlides);
  const [fontSize, lineHeight, letterSpacing] = (desktop ? DESKTOP_HEADLINE : HEADLINE)[
    locale === "am" ? "am" : "en"
  ];
  return (
    <h2
      className={`font-extrabold text-text ${desktop ? "" : "mt-s-3"}`}
      style={{ fontSize, lineHeight: `${lineHeight}px`, letterSpacing }}
    >
      {children}
    </h2>
  );
}

/** Line 1, with a space a screen reader keeps between the two lines. */
const Line1 = ({ children }: { children: ReactNode }) => <span className="block">{children} </span>;

/** Line 2, under the mint band. */
const Marked = ({ children }: { children: ReactNode }) => (
  <span className="block">
    <span style={AT.band}>{children}</span>
  </span>
);

/** A headline from two keys: line 1, then line 2 under the band. */
function TwoLines({ first, marked }: { first: string; marked: string }) {
  return (
    <Headline>
      <Line1>{first}</Line1>
      <Marked>{marked}</Marked>
    </Headline>
  );
}

/** A 14 or 18 px icon in its box (the line icons size by class only, and these sizes are Home's own). */
const Sized = ({ box, children }: { box: CSSProperties; children: ReactNode }) => (
  <span aria-hidden="true" className="inline-flex shrink-0" style={box}>
    {children}
  </span>
);

/**
 * The stage: the glow, then the slide's picture, chip and pill, the shadow line under the picture. A link when the slide
 * goes somewhere (its chip and pill name it; plan D6); the poster's isn't one.
 */
function Stage({ href, children }: { href?: string; children: ReactNode }) {
  const inside = (
    <>
      <span aria-hidden="true" className="absolute rounded-pill" style={AT.glow} />
      <span aria-hidden="true" className="absolute" style={AT.shadow} />
      {children}
    </>
  );
  return (
    <div className="relative" style={AT.stage}>
      {href ? (
        <ShellLink href={href} className="absolute inset-0 block rounded-box focus-ring">
          {inside}
        </ShellLink>
      ) : (
        inside
      )}
    </div>
  );
}

/** The white pill under the picture: an icon or dot, then its label on one line. */
function Pill({ lead, children }: { lead?: ReactNode; children: string }) {
  return (
    <span
      data-pill
      className="absolute inline-flex items-center gap-s-2 rounded-pill bg-white px-s-5 text-caption font-bold whitespace-nowrap text-text inset-shadow-ring-1"
      style={AT.pill}
    >
      {lead}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** The slide's one line under the stage (above the glow's fade); on desktop under the headline, 20/30. */
function Line({ children }: { children: ReactNode }) {
  const desktop = useContext(DesktopSlides);
  return desktop ? (
    <p className="relative text-text-2" style={DESK.line}>
      {children}
    </p>
  ) : (
    <p className="relative mx-s-1 mt-s-3 text-center text-body-s text-text-2">{children}</p>
  );
}

/**
 * A slide's three parts: on the phone one under another (headline, stage, line); on desktop the headline and the line
 * left, the stage right at the desktop's scale.
 */
function Parts({
  headline,
  stage,
  line,
}: {
  headline: ReactNode;
  stage: ReactNode;
  line: ReactNode;
}) {
  const desktop = useContext(DesktopSlides);
  if (!desktop) {
    return (
      <>
        {headline}
        {stage}
        {line}
      </>
    );
  }
  return (
    <div style={DESK.row}>
      <div style={DESK.left}>
        {headline}
        {line}
      </div>
      <div style={DESK.right}>
        <div style={DESK.scaled}>{stage}</div>
      </div>
    </div>
  );
}

/** The stage's picture: the cards' 720 px `imageMedium` on the phone; the catalogue's `image` on desktop (plan D6). */
function useStageSrc(): (
  medium: string | null | undefined,
  original: string | null | undefined,
) => string | null {
  const desktop = useContext(DesktopSlides);
  return (medium, original) => (desktop ? (original ?? medium) : (medium ?? original)) ?? null;
}

/**
 * On desktop the stage is scaled (1.65×), so a photo smaller than its box on screen would be stretched: once it has
 * loaded, its box is capped at its natural size over the scale, centred (the spec's photo sizes, settled 8 Dec: "never
 * stretch a smaller one"). A 1,080 px catalogue photo is never capped.
 */
function naturalCap({ width, height }: { width: number; height: number }): CSSProperties {
  return {
    maxWidth: `calc(${width}px / var(--stage-scale, 1.65))`,
    maxHeight: `calc(${height}px / var(--stage-scale, 1.65))`,
  };
}

/**
 * The product's own picture, floating 6 px with motion on; `tilt` turns it 6° on an element inside, so the float never
 * undoes it. An unsafe or missing picture: none, never another drop's.
 */
function Picture({
  src,
  motion,
  tilt = false,
  wide = false,
}: {
  src: string | null | undefined;
  motion: boolean;
  tilt?: boolean;
  /** The kit's wider box. */
  wide?: boolean;
}) {
  const ref = useLoop<HTMLSpanElement>("float", motion);
  const desktop = useContext(DesktopSlides);
  // The loaded photo's natural size, for its `src` (a new photo waits for its own).
  const [natural, setNatural] = useState<{ src: string; width: number; height: number } | null>(
    null,
  );
  const photo = src ? safePhoto(src) : null;
  if (!photo) return null;
  const capped = desktop && natural?.src === photo ? naturalCap(natural) : undefined;
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="absolute"
      style={wide ? AT.widePicture : AT.picture}
    >
      <span
        className={desktop ? "flex size-full items-center justify-center" : "block size-full"}
        style={tilt ? AT.tilt : undefined}
      >
        <Photo
          src={photo}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-contain"
          onLoad={
            desktop
              ? ({ currentTarget }) =>
                  setNatural({
                    src: photo,
                    width: currentTarget.naturalWidth,
                    height: currentTarget.naturalHeight,
                  })
              : undefined
          }
          style={capped}
        />
      </span>
    </span>
  );
}

/** A live dot that blinks with motion on: red in the pill, white in the LIVE chip. */
function LiveDot({ motion, white = false }: { motion: boolean; white?: boolean }) {
  const ref = useLoop<HTMLSpanElement>("blink", motion);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`shrink-0 rounded-pill ${white ? "bg-white" : "bg-red"}`}
      style={white ? AT.chipDot : AT.dot}
    />
  );
}

/** "ETB 230,000" that never splits across two lines: the slides' lines wrap (the kit line broke inside its worth). */
function useAmount(): (santim: number) => string {
  const etb = useFormatEtb();
  return (santim) => noBreak(etb(santim));
}

/** The server's minute: Home's offset (the shared lists' X-Server-Time for a guest, F83 D7), the phone's before one. */
function useMinute(): number | null {
  const minute = useNow(60_000);
  const offset = useHomeOffset();
  return minute === null ? null : serverNowMs({ clientNowMs: minute, serverOffsetMs: offset ?? 0 });
}

/** A drop's day and time: "Live now" once it runs, else the cards' date line on the server's minute (F78 D4). */
function useWhen(drop: Drop): string {
  const t = useT("home");
  const dateLine = useDateLine();
  const minute = useMinute();
  return isRunning(drop)
    ? t("liveNow")
    : dateLine(drop.startAt, minute ?? Date.parse(drop.startAt));
}

// ——— Slide 1: poster ———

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
 * The pill names a drop: its name, then "Live now" for a running drop or its day and time (F78 D4). Never the board's
 * "final seconds": a guest has no clock to back it (the owner, Q1; F78 review S1).
 */
function PosterPill({ drop, motion }: { drop: Drop; motion: boolean }) {
  const t = useT("home");
  const when = useWhen(drop);
  return (
    <Pill lead={isRunning(drop) ? <LiveDot motion={motion} /> : undefined}>
      {t("hero.tNext", { name: drop.product.name, when })}
    </Pill>
  );
}

function PosterSlide({ drop, motion }: { drop: Drop | null; motion: boolean }) {
  const t = useT("home");
  const phone = useLoop<HTMLSpanElement>("bob", motion);
  const chip = useLoop<HTMLSpanElement>("pulse", motion);
  return (
    <Parts
      headline={<TwoLines first={t("hero.tH1a")} marked={t("hero.tH1b")} />}
      line={<Line>{t("hero.tSub")}</Line>}
      stage={
        <Stage>
          <span ref={phone} aria-hidden="true" className="absolute" style={AT.phone}>
            <PhoneArt />
          </span>
          <span
            ref={chip}
            aria-hidden="true"
            className="absolute inline-flex items-center rounded-pill bg-red font-extrabold text-white tabular-nums"
            style={{ ...AT.red, ...AT.tapChip }}
          >
            0:03
          </span>
          {drop ? <PosterPill drop={drop} motion={motion} /> : null}
        </Stage>
      }
    />
  );
}

// ——— Slide 2: live ———

function LiveSlide({ drop, motion }: { drop: Drop; motion: boolean }) {
  const t = useT("home");
  const etb = useAmount();
  const shows = useShowsCount();
  const chip = useLoop<HTMLSpanElement>("pulse", motion);
  const product = drop.product.name;
  // Launch mode (F83 D4): LIVE and the name, without a small count.
  const pill = shows(drop.registeredCount, drop.status)
    ? t("hero.pLive", { product, count: drop.registeredCount })
    : t("hero.pLiveN", { product });
  // The drop's own fee; a free drop says none (F78 D8).
  const fee = drop.entryFeeSantim > 0 ? t("hero.fee", { fee: etb(drop.entryFeeSantim) }) : null;
  const src = useStageSrc();
  return (
    <Parts
      headline={<TwoLines first={t("hero.lvH1a")} marked={t("hero.lvH1b")} />}
      line={<Line>{fee ? `${t("hero.cSub")} ${fee}` : t("hero.cSub")}</Line>}
      stage={
        <Stage href={detailHref(drop) ?? "/drops/"}>
          <Picture src={src(drop.product.imageMedium, drop.product.image)} motion={motion} />
          {/* LIVE where the board has the clock: a guest has none (the owner, 6 Dec 2026: "Red LIVE chip"). The pill
            says LIVE too, so the chip is hidden from a screen reader. */}
          <span
            ref={chip}
            aria-hidden="true"
            data-live-chip
            className="absolute inline-flex items-center rounded-pill bg-red font-extrabold whitespace-nowrap text-white"
            style={{ ...AT.red, ...AT.liveChip }}
          >
            <LiveDot motion={motion} white />
            {t("hero.lvChip")}
          </span>
          <Pill lead={<LiveDot motion={motion} />}>{pill}</Pill>
        </Stage>
      }
    />
  );
}

// ——— Slide 3: winner ———

/**
 * The receipt's entry (0.13.41's `Winner.entryFeeSantim`): with the bid fees it makes `winnerSpentSantim`. Null for a
 * free entry (never "ETB 0 entry"), a 0.13.40 answer without it, or numbers that can't add up (F83 plan D5).
 */
function receiptEntry(winner: Winner): number | null {
  const entry = winner.entryFeeSantim;
  if (typeof entry !== "number" || entry <= 0 || entry > winner.winnerSpentSantim) return null;
  return entry;
}

/**
 * Whether the winner's drop looks like it ran on `/config`'s terms, so "no one spends over {max}" is true of the drop on
 * the slide (review M1; a drop's own terms win where one drop is shown, F25 review M1): the same entry, and no more spent
 * than the default max. `Winner` carries no max of its own, so any other drop gets the receipt alone.
 */
function onTerms(winner: Winner, terms: Terms | null): terms is Terms {
  return (
    terms !== null &&
    winner.entryFeeSantim === terms.entryFeeSantim &&
    winner.winnerSpentSantim <= terms.maxSpendSantim
  );
}

function WinnerSlide({
  winner,
  terms,
  motion,
}: {
  winner: Winner;
  terms: Terms | null;
  motion: boolean;
}) {
  const t = useT("home");
  const card = useT("dropCard");
  const etb = useAmount();
  const entry = receiptEntry(winner);
  const bids = card("bids", { count: winner.winnerBidsUsed });
  // "ETB 10 entry + 5 bids." (F78's "5 bids." alone without a paid entry it can show), then the most a drop can cost
  // anyone (`/config` `defaultDrop`), left out without an answer.
  const receipt =
    entry === null ? t("hero.wBids", { bids }) : t("hero.wMath", { entry: etb(entry), bids });
  const max = onTerms(winner, terms) ? terms.maxSpendSantim : null;
  const line = max === null ? receipt : `${receipt} ${t("hero.wMax", { max: etb(max) })}`;
  const worth = winner.referencePriceSantim;
  const src = useStageSrc();
  return (
    <Parts
      headline={
        // One message for both lines: the amount is on line 2 in English and on line 1 in Amharic (the board).
        <Headline>
          {t.rich("hero.wnH1", {
            total: etb(winner.winnerSpentSantim),
            hl: (chunks) => <Marked>{chunks}</Marked>,
          })}
        </Headline>
      }
      line={<Line>{line}</Line>}
      stage={
        <Stage
          href={dropHref("/drop/result", { id: winner.dropId, code: winner.code }) ?? "/winners/"}
        >
          <Picture src={src(winner.imageMedium, winner.image)} motion={motion} tilt />
          <span
            className="absolute inline-flex items-center rounded-pill bg-yellow-strong font-extrabold whitespace-nowrap text-text"
            style={AT.winnerChip}
          >
            <Sized box={AT.chipIcon}>
              <TrophyIcon className="size-full" />
            </Sized>
            <span className="truncate">{t("hero.wChip", { handle: winner.winnerHandle })}</span>
          </span>
          <Pill>
            {worth == null
              ? winner.productName
              : t("hero.pWin", { product: winner.productName, worth: etb(worth) })}
          </Pill>
        </Stage>
      }
    />
  );
}

// ——— Slide 4: kit ———

/**
 * "2 × Smart TV, 2 × PS5 and 4 × Controller (ETB 230,000) to open your own game zone.": the kit's items as the contract
 * gives them (F83's "{qty} × {name}", no plurals of API names; its name when it lists none), its worth, and the phrase for
 * its category (the owner, 6 Dec 2026: one per category, "to start your own business" for any other).
 */
function useKitLine(kit: Drop): string {
  const t = useT("home");
  const etb = useAmount();
  const label = useItemLabel();
  const labels = kitItems(kit).map(label);
  const last = labels.pop();
  const items =
    last === undefined
      ? kit.product.name
      : labels.length === 0
        ? last
        : t("hero.kList", { rest: labels.reduce((a, b) => t("hero.kSep", { a, b })), last });
  const phrase = t("hero.kPhrase", { category: kit.product.category ?? "OTHER" });
  const worth = kit.product.referencePriceSantim;
  return worth == null
    ? t("hero.kSubN", { items, phrase })
    : t("hero.kSub", { items, worth: etb(worth), phrase });
}

function KitSlide({ kit, motion }: { kit: Drop; motion: boolean }) {
  const t = useT("home");
  const etb = useAmount();
  const when = useWhen(kit);
  const line = useKitLine(kit);
  const src = useStageSrc();
  return (
    <Parts
      headline={<TwoLines first={t("hero.ktH1a")} marked={t("hero.ktH1b")} />}
      line={<Line>{line}</Line>}
      stage={
        <Stage href={detailHref(kit) ?? "/drops/"}>
          <Picture src={src(kit.product.imageMedium, kit.product.image)} motion={motion} wide />
          {/* The kit's own max (a 0.13.40 answer has none: no chip, never another drop's). */}
          {typeof kit.maxSpendSantim === "number" ? (
            <span
              data-kit-max
              className="absolute inline-flex items-center rounded-pill bg-green-tint font-extrabold whitespace-nowrap text-green-text tabular-nums"
              style={AT.kitChip}
            >
              <Sized box={AT.chipIcon}>
                <ShieldIcon className="size-full" />
              </Sized>
              <span className="truncate">
                {t("kits.maxSpend", { max: etb(kit.maxSpendSantim) })}
              </span>
            </span>
          ) : null}
          <Pill
            lead={
              <Sized box={AT.pillIcon}>
                <BriefcaseIcon className="size-full text-link" />
              </Sized>
            }
          >
            {t("hero.tNext", { name: kit.product.name, when })}
          </Pill>
        </Stage>
      }
    />
  );
}

/** One slide's content, by its kind; kept as it is while the track moves under a finger (review Q5). */
export const SlideContent = memo(function SlideContent({
  slide,
  terms,
  motion,
}: {
  slide: HeroSlide;
  /** `/config` `defaultDrop`, null without an answer (F78 D9). */
  terms: Terms | null;
  /** Micro-animations on (not reduced motion). */
  motion: boolean;
}) {
  switch (slide.kind) {
    case "poster":
      return <PosterSlide drop={slide.drop} motion={motion} />;
    case "live":
      return <LiveSlide drop={slide.drop} motion={motion} />;
    case "winner":
      return <WinnerSlide winner={slide.winner} terms={terms} motion={motion} />;
    case "kit":
      return <KitSlide kit={slide.kit} motion={motion} />;
  }
});
