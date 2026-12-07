"use client";

// The guest Home's final card as the Final board draws it (docs/tasks/F85/design/V3GuestFinal.dc.html, "Final call", the
// default white theme; F87): the mint glow and the DROP drop mark top right, the FREE TO SIGN UP tag, "Ready for / your
// last tap?" with the mint marker, the owner's number-only line (6 Dec 2026: the design's line less the sign-ins phase 1
// doesn't offer), the board's three tiles ("One tap" first, the owner, 7 Dec 2026, F89; "No password", "Nothing hidden"),
// Sign up free then its arrow, and while drops are live "1 drop live now · N bidding" from the live list (F77 plan D8),
// the count left out under launch mode's threshold (F83 plan D4). The board's one-off measures are inline (F87 plan D6):
// Home's own, so the stylesheet every route loads gains no utility for them (the 290 kB gate).
import type { Schemas } from "@drop/api";
import { useLocale, useT } from "@drop/i18n";
import { Button } from "@drop/ui/kit";
import type { CSSProperties, ReactNode } from "react";
import { useId } from "react";
import { ShellLink } from "../../shell/shell-link";
import { stillToPlay } from "../drops/ended-statuses";
import { GLOW_MINT } from "./card-parts";
import { useShowsCount } from "./launch-mode";
import { signInHref } from "./sign-in-href";

/** A line icon at the board's own size (14, 19 and 18 px: off the kit's size utilities, so none is added). */
function Glyph({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

// The board's paths: the tag's sparkle, the three tiles' icons and the button's arrow (only this card's).
const SPARKLE = <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />;
const HAND = (
  <>
    <path d="M9 11V5a2 2 0 0 1 4 0v6" />
    <path d="M13 9a2 2 0 0 1 4 0v3" />
    <path d="M17 11a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2" />
  </>
);
const KEY_OFF = (
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l9-9M16 7l3 3M3 3l18 18" />
  </>
);
const LIST = <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />;
const ARROW = <path d="M5 12h14M13 6l6 6-6 6" />;

/** The headline: the board's en 36/40 at −0.8 px; am 30 px at 1.5 (design-spec §2.2; the board's 40). */
const HEADLINE = { en: [36, 40, -0.8], am: [30, 45, 0] } as const;

const FC = {
  card: {
    padding: "22px 18px 18px",
    borderRadius: 28,
    boxShadow: "inset 0 0 0 1px var(--c-line), 0 6px 20px rgba(27, 26, 58, 0.08)",
  },
  glow: { ...GLOW_MINT, right: -36, top: -30, width: 170, height: 170, borderRadius: 85 },
  mark: { right: 18, top: 18, transform: "rotate(-12deg)" },
  tag: { paddingInline: 10, letterSpacing: "0.6px" },
  /** The board's HL3: the marker from 58 % to 92 %, 3 px past the words, its corners rounded. */
  hl: {
    backgroundImage:
      "linear-gradient(to bottom, transparent 58%, var(--c-mint) 58%, var(--c-mint) 92%, transparent 92%)",
    boxDecorationBreak: "clone",
    WebkitBoxDecorationBreak: "clone",
    padding: "0 3px",
    borderRadius: 3,
  },
  tiles: { marginTop: 18 },
  tile: { width: 38, height: 38 },
  dot: { width: 7, height: 7 },
} satisfies Record<string, CSSProperties>;

/** The DROP drop with its clock hand (the app's mark, as the header and the auth logo draw it), at the board's 64 px. */
function DropMark() {
  return (
    <span data-drop-mark aria-hidden="true" className="absolute" style={FC.mark}>
      <svg width="64" height="64" viewBox="0 0 24 24" focusable="false">
        <path d="M12 2.5s7 7.4 7 12.5a7 7 0 0 1-14 0c0-5.1 7-12.5 7-12.5z" fill="var(--c-mint)" />
        <path
          d="M12 11v4.5l2.5 1.5"
          fill="none"
          stroke="var(--c-indigo)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

function Feature({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <li className="flex min-w-0 flex-col gap-s-2">
      <span
        aria-hidden="true"
        className="flex items-center justify-center rounded-md bg-mint-soft text-link"
        style={FC.tile}
      >
        {icon}
      </span>
      <span className="text-caption font-bold text-text">{title}</span>
      <span className="text-micro text-text-3">{sub}</span>
    </li>
  );
}

export type FinalCardProps = { live: Schemas["DropSummary"][] | undefined };

export function FinalCard({ live }: FinalCardProps) {
  const t = useT("home");
  const locale = useLocale();
  const id = useId();
  const liveDrops = (live ?? []).filter(stillToPlay);
  const bidding = liveDrops.reduce((sum, drop) => sum + drop.registeredCount, 0);
  const shows = useShowsCount();
  const [fontSize, lineHeight, letterSpacing] = HEADLINE[locale === "am" ? "am" : "en"];
  return (
    <section
      aria-labelledby={id}
      className="relative mt-s-10 overflow-hidden bg-white"
      style={FC.card}
    >
      <span aria-hidden="true" className="absolute" style={FC.glow} />
      <DropMark />
      <span
        className="relative inline-flex h-pill-h items-center gap-s-2 rounded-pill bg-mint-soft text-micro font-bold text-link"
        style={FC.tag}
      >
        <Glyph size={14}>{SPARKLE}</Glyph>
        {t("tag")}
      </span>
      <h2
        id={id}
        className="relative mt-s-6 font-extrabold text-text"
        style={{ fontSize, lineHeight: `${lineHeight}px`, letterSpacing }}
      >
        {/* The space between the two lines is its own text node: one at the end of a line is trimmed from the name. */}
        <span className="block">{t("finalA")}</span>{" "}
        <span className="block">
          <span style={FC.hl}>{t("finalB")}</span>
        </span>
      </h2>
      <p className="relative mt-s-4 text-v2-para text-text-3">{t("finalSub")}</p>
      <ul className="relative grid grid-cols-3 gap-s-4" style={FC.tiles}>
        <Feature icon={<Glyph size={19}>{HAND}</Glyph>} title={t("f1")} sub={t("f1s")} />
        <Feature icon={<Glyph size={19}>{KEY_OFF}</Glyph>} title={t("f2")} sub={t("f2s")} />
        <Feature icon={<Glyph size={19}>{LIST}</Glyph>} title={t("f3")} sub={t("f3s")} />
      </ul>
      <div className="relative mt-s-8">
        <Button href={signInHref()} Link={ShellLink}>
          <span className="inline-flex items-center gap-s-3">
            {t("cta")}
            <Glyph size={18}>{ARROW}</Glyph>
          </span>
        </Button>
      </div>
      {liveDrops.length > 0 ? (
        <p className="relative mt-s-6 flex justify-center">
          <span className="inline-flex h-8 items-center gap-s-3 rounded-pill bg-paper px-s-5 text-caption font-semibold text-text">
            <span aria-hidden="true" className="shrink-0 rounded-pill bg-red" style={FC.dot} />
            {shows(bidding, "LIVE")
              ? t("livePill", { drops: liveDrops.length, count: bidding })
              : t("launch.livePill", { drops: liveDrops.length })}
          </span>
        </p>
      ) : null}
    </section>
  );
}
