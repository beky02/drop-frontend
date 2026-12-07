"use client";

// The MIX page below the first screen (F90; the board's lines 92–177), in its own chunk (detail-more-lazy.tsx) so the
// route's first load carries only what shows first: the kit's items and Start your business, About the prize (its
// description, key facts, highlights, specifications, condition, warranty and delivery), How to win, Fair play, Share,
// Coming up next and help. Every number and every prize word is the API's (F90b: 0.13.45's prize content, B36, read as
// possibly absent through content.ts). Text from the API is shown as text, never HTML.
import { dropsQuery, type ApiClient, type Schemas } from "@drop/api";
import { WithMessages, useDateLine, useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { messages as dropMore } from "@drop/i18n/messages/dropMore";
import { messages as share } from "@drop/i18n/messages/share";
import { useNow } from "@drop/ui";
import { Photo, SupportRow, lineIcon } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { memo, type ReactNode } from "react";
import { dropHref, helpHref } from "../../lib/links";
import { useToasts } from "../../state/toasts";
import { isFreeEntry } from "../join/entry-label";
import { copyDropLink, shareTargets } from "../share/share-link";
import { kitRow, prizeContent } from "./content";
import { CostCard } from "./detail-cost";
import { CARD, digitsOf, useSmall } from "./detail-facts";

type Drop = Schemas["DropDetail"];

const ShieldIcon = /*#__PURE__*/ lineIcon(
  "ShieldIcon",
  <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5" />,
);
const TicketIcon = /*#__PURE__*/ lineIcon(
  "TicketIcon",
  <>
    <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
    <path d="M14 7v10" strokeDasharray="2 2.5" />
  </>,
);
const TruckIcon = /*#__PURE__*/ lineIcon(
  "TruckIcon",
  <>
    <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
    <circle cx="7" cy="17.5" r="1.6" />
    <circle cx="17" cy="17.5" r="1.6" />
  </>,
);
const ChevronIcon = /*#__PURE__*/ lineIcon("ChevronIcon", <path d="M9 6l6 6-6 6" />);
const LinkIcon = /*#__PURE__*/ lineIcon(
  "LinkIcon",
  <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
);

/** A kit row's picture when the item has no photo of its own (`imageSmall`, 0.13.45): the kit's category. */
const CATEGORY_ICON: Partial<Record<Schemas["ProductCategory"], ReturnType<typeof lineIcon>>> = {
  TV: lineIcon("TvIcon", <path d="M3 5h18v11H3zM9 20h6M12 16v4" />),
  PHONE: lineIcon(
    "PhoneIcon",
    <path d="M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2" />,
  ),
  GAMING: lineIcon(
    "PadIcon",
    <path d="M7 8h10a4 4 0 0 1 4 4.5l-.5 3a2.5 2.5 0 0 1-4.3 1.2L14.5 15h-5l-1.7 1.7a2.5 2.5 0 0 1-4.3-1.2l-.5-3A4 4 0 0 1 7 8zM8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01" />,
  ),
  APPLIANCE: lineIcon(
    "ApplianceIcon",
    <path d="M6 3h12v18H6zM6 8h12M9 5.5h.01M12 14.5a2.5 2.5 0 1 0 0 .01" />,
  ),
  BARBER: lineIcon(
    "ScissorsIcon",
    <path d="M6 9a3 3 0 1 0 0-.01M6 21a3 3 0 1 0 0-.01M8.1 7.9L20 20M8.1 16.1L20 4" />,
  ),
  CAFE: lineIcon(
    "CupIcon",
    <path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M8 2v3M12 2v3" />,
  ),
  JUICE: lineIcon("GlassIcon", <path d="M6 4h12l-1.5 16h-9zM6.5 9h11M14 4l2-2" />),
  TAILORING: lineIcon(
    "NeedleIcon",
    <path d="M19 3L5 17l-1 4 4-1L22 6zM16 6l2 2M3 12c3-1 5 1 6 3" />,
  ),
};
const RocketIcon = /*#__PURE__*/ lineIcon(
  "RocketIcon",
  <>
    <path d="M5 15c-1.5 1-2 4-2 4s3-.5 4-2" />
    <path d="M9 15l-3-3 6-7c2-2 5-2.5 7-2.5 0 2-.5 5-2.5 7l-7 6z" />
    <circle cx="15" cy="9" r="1.5" />
  </>,
);
const TickIcon = /*#__PURE__*/ lineIcon("TickIcon", <path d="M5 12l5 5 9-10" />);
const GiftIcon = /*#__PURE__*/ lineIcon(
  "GiftIcon",
  <path d="M3 9h18v4H3zM5 13h14v8H5zM12 9v12M12 9S9 3 7 5s5 4 5 4 3-6 5-4-5 4-5 4" />,
);

/** The blocks' own lines come with this chunk (the room's top-up sheet's way, F73), not in the route's first load. */
const COPY = { dropMore, share };

/** Memo: Detail re-renders on its 1 s tick, and nothing here is on the clock (Coming up next keeps its own minute). */
export const DetailMore = memo(function DetailMore(props: Parameters<typeof Blocks>[0]) {
  return (
    <WithMessages add={COPY}>
      <Blocks {...props} />
    </WithMessages>
  );
});

function Blocks({
  drop,
  api,
  balanceSantim,
  onPrices,
  shareLink,
  chatUrl,
  navigate,
}: {
  drop: Drop;
  api: ApiClient;
  /** The wallet's balance when the bar offers Join, else null (the cost card's balance line, plan D1). */
  balanceSantim: number | null;
  /** Opens C1b, the bid prices sheet; null until its chunk is in. */
  onPrices: (() => void) | null;
  /** The drop's share page when today's Share shows (a scheduled, paid drop), else null: no share row. */
  shareLink: string | null;
  /** `config.support.chatUrl`, already only `https:` (`chatHref`), else null: today's support row instead. */
  chatUrl: string | null;
  navigate: (href: `/${string}`) => void;
}) {
  const t = useT("dropMore");
  const kit = drop.product.kind === "KIT";
  return (
    <>
      <CostCard drop={drop} balanceSantim={balanceSantim} onPrices={onPrices} />
      {kit ? <KitBlock drop={drop} /> : null}
      {kit ? <BusinessIdeas drop={drop} /> : null}
      <About drop={drop} kit={kit} />
      <HowToWin drop={drop} />
      <FairPlay />
      {shareLink ? <ShareRow drop={drop} link={shareLink} /> : null}
      <ComingUpNext drop={drop} api={api} />
      {chatUrl && telegram(chatUrl) ? (
        <HelpCard code={drop.code ?? drop.id} chatUrl={chatUrl} />
      ) : (
        <div className="mt-s-6">
          <SupportRow
            code={drop.code ?? drop.id}
            sub={t("problemSub")}
            // Help names the drop the report is about (I5, F34c).
            helpHref={helpHref(drop.code)}
            navigate={navigate}
          />
        </div>
      )}
    </>
  );
}

function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-s-7 text-body-s font-extrabold text-text">{children}</h3>;
}

/**
 * "In the kit": every item as `qty × name` (the contract's own form) with its picture (its own photo, else the kit's
 * category), its note and its value (the row's total, as sent: 0.13.45), their count, and the kit's whole value. When
 * every row has a value the contract makes them add up to `referencePriceSantim`, the line shown.
 */
export function KitBlock({ drop }: { drop: Drop }) {
  const t = useT("dropMore");
  const etb = useFormatEtb();
  const small = useSmall();
  const items = drop.product.items;
  if (items.length === 0) return null;
  const Icon = CATEGORY_ICON[drop.product.category] ?? GiftIcon;
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const total = drop.product.referencePriceSantim;
  return (
    <section aria-labelledby="kit-title" className="mt-s-9 flex flex-col" data-testid="kit">
      <div className="flex items-baseline justify-between gap-s-3">
        <h2 id="kit-title" className="text-v2-title font-extrabold text-text">
          {t("kitTitle")}
        </h2>
        <span className="text-caption font-bold text-text-3">{t("kitCount", { count })}</span>
      </div>
      <div className={`mt-s-4 overflow-hidden ${CARD}`}>
        <ul>
          {items.map((item, index) => {
            const row = kitRow(item);
            return (
              <li
                key={`${index}-${item.name}`}
                className="flex items-center gap-s-5 border-b border-line-soft px-s-6 py-s-5"
              >
                <span
                  aria-hidden="true"
                  className="flex size-13 shrink-0 items-center justify-center overflow-hidden rounded-box bg-paper text-indigo"
                >
                  {row.imageSmall ? (
                    <Photo
                      src={row.imageSmall}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="size-full object-contain p-s-1"
                    />
                  ) : (
                    <Icon className="size-7" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-v2-body text-text">
                    {t("kitItem", { qty: item.qty, name: item.name })}
                  </b>
                  {row.note ? (
                    <span className={`block text-text-3 ${small}`}>{row.note}</span>
                  ) : null}
                </span>
                {row.valueSantim !== null ? (
                  <span className="shrink-0 text-right text-caption font-bold text-text-2 tabular-nums">
                    {etb(row.valueSantim)}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        {total !== null ? (
          <p
            data-testid="kit-total"
            className="flex items-center justify-between gap-s-3 bg-green-tint px-s-6 py-s-5 font-bold text-green-text"
          >
            <span className="text-body-s">{t("kitTotal")}</span>
            <span className="text-body-l tabular-nums">{etb(total)}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** Start your business (a kit's ideas, 0.13.45): the board's mint card, a tick before each idea; none, no card. */
export function BusinessIdeas({ drop }: { drop: Drop }) {
  const t = useT("dropMore");
  const ideas = prizeContent(drop.product).businessIdeas;
  if (ideas.length === 0) return null;
  return (
    <section
      aria-labelledby="business-title"
      className="mt-s-5 rounded-v3-card bg-mint-soft p-s-6 inset-shadow-ring-soft"
      data-testid="business"
    >
      <h2
        id="business-title"
        className="flex items-center gap-s-3 text-v2-body font-bold text-text"
      >
        <RocketIcon className="size-4.5 text-link" />
        {t("bizTitle")}
      </h2>
      <ul className="mt-s-3 flex flex-col gap-s-2">
        {ideas.map((idea, index) => (
          <li key={index} className="flex items-start gap-s-3 text-caption text-text">
            <TickIcon className="mt-0.5 size-3.5 shrink-0 text-link" />
            {idea}
          </li>
        ))}
      </ul>
    </section>
  );
}

const SMALL_CARD = "rounded-v3-card bg-white p-s-5 inset-shadow-ring-1";

/**
 * About the prize, as the board orders it: the description (its line breaks kept), the key facts, a product's
 * highlights (none on a kit), its specifications as given and in the order received (none on a kit), its condition,
 * warranty and delivery.
 */
export function About({ drop, kit }: { drop: Drop; kit: boolean }) {
  const t = useT("dropMore");
  const small = useSmall();
  const { description, keyFacts, ...content } = prizeContent(drop.product);
  const highlights = kit ? [] : content.highlights;
  const specs = kit ? [] : Object.entries(drop.product.specs ?? {});
  // USED and REFURBISHED have no words yet (plan D4): their card waits for the owner's copy.
  const condition = drop.product.condition === "NEW" ? t("condNew") : null;
  const warranty = drop.product.warranty?.trim() || null;
  const delivery = drop.product.deliveryTerms?.trim() || null;
  // The heading only when something under it shows (spec §6, review S2).
  const told = description !== null || keyFacts.length > 0 || highlights.length > 0;
  if (!told && specs.length === 0 && !condition && !warranty && !delivery) return null;
  return (
    <section aria-labelledby="about-title" className="mt-s-9 flex flex-col" data-testid="about">
      <h2 id="about-title" className="text-v2-title font-extrabold text-text">
        {t("aboutTitle")}
      </h2>
      {description !== null ? (
        <p
          data-testid="description"
          className="mt-s-3 text-body-s whitespace-pre-line text-text-2"
          style={{ lineHeight: "22px" }}
        >
          {description}
        </p>
      ) : null}
      {keyFacts.length > 0 ? (
        <>
          <H3>{t("keyFactsTitle")}</H3>
          <ul className="mt-s-3 grid grid-cols-2 gap-s-3" data-testid="key-facts">
            {keyFacts.map((fact, index) => (
              <li key={index} className="rounded-lg bg-white px-s-6 py-s-5 inset-shadow-ring-1">
                <b
                  className="block font-extrabold text-text"
                  style={{ fontSize: 22, lineHeight: "26px", letterSpacing: -0.4 }}
                >
                  {fact.value}
                </b>
                <span className={`mt-0.5 block text-text-3 ${small}`}>{fact.label}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {highlights.length > 0 ? (
        <>
          <H3>{t("highlightsTitle")}</H3>
          <ul className="mt-s-3 flex flex-col gap-s-3" data-testid="highlights">
            {highlights.map((highlight, index) => (
              <li key={index} className="flex gap-s-4 text-body-s text-text">
                <span
                  aria-hidden="true"
                  className="shrink-0 rounded-pill bg-mint"
                  style={{ marginTop: 7, width: 7, height: 7 }}
                />
                <span>
                  <b>{highlight.title}</b>{" "}
                  <span className="text-text-2">
                    {t("highlightLine", { line: highlight.line })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {specs.length > 0 ? (
        <>
          <H3>{t("specsTitle")}</H3>
          <dl className={`mt-s-3 overflow-hidden ${CARD}`} data-testid="specs">
            {specs.map(([name, value]) => (
              <div
                key={name}
                className="flex gap-s-5 border-b border-line-soft px-s-6 text-caption"
                style={{ paddingBlock: 11 }}
              >
                <dt className="shrink-0 text-text-3" style={{ flexBasis: 104 }}>
                  {name}
                </dt>
                <dd className="min-w-0 flex-1 text-right font-bold text-text">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
      {condition || warranty ? (
        <div className="mt-s-5 grid grid-cols-2 gap-s-3">
          {condition ? (
            <Fact icon={<ShieldIcon className="size-4.5 text-green-text" />} label={t("condition")}>
              {condition}
            </Fact>
          ) : null}
          {warranty ? (
            <Fact icon={<TicketIcon className="size-4.5 text-link" />} label={t("warranty")}>
              {warranty}
            </Fact>
          ) : null}
        </div>
      ) : null}
      {delivery ? (
        <div
          className={`mt-s-3 flex items-start gap-s-5 px-s-6 ${SMALL_CARD}`}
          data-testid="delivery"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-paper">
            <TruckIcon className="size-4.5" />
          </span>
          <span>
            <b className="block text-body-s text-text">{t("delivery")}</b>
            <span className="block text-caption text-text-2">{delivery}</span>
          </span>
        </div>
      ) : null}
    </section>
  );
}

/** Condition or warranty: a small card with its icon, label and value. */
function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: string }) {
  const small = useSmall();
  return (
    <div className={SMALL_CARD}>
      {icon}
      <p className={`mt-s-2 font-semibold text-text-3 ${small}`}>{label}</p>
      <b className="block text-caption text-text">{children}</b>
    </div>
  );
}

/** How to win, on this drop's numbers: its entry and the first fees of its ladder ("ETB 2, 3, 5…"). */
export function HowToWin({ drop }: { drop: Drop }) {
  const t = useT("dropMore");
  const etb = useFormatEtb();
  // The first three different fees ("ETB 2, 3, 5"), the currency once, as the board writes them.
  const [first, ...rest] = [...new Set(drop.ladderSantim)].slice(0, 3);
  const fees = [etb(first ?? 0), ...rest.map((fee) => digitsOf(etb(fee)))].join(t("listSep"));
  const steps = [
    isFreeEntry(drop.entryFeeSantim)
      ? t("noteFree")
      : t("step1", { entry: etb(drop.entryFeeSantim) }),
    t("step2", { fees }),
    t("step3"),
  ];
  return (
    <section
      aria-labelledby="how-title"
      className={`mt-s-9 p-s-7 ${CARD}`}
      data-testid="how-to-win"
    >
      <h2 id="how-title" className="text-v2-title font-extrabold text-text">
        {t("howTitle")}
      </h2>
      <ol className="mt-s-4 flex flex-col gap-s-4">
        {steps.map((step, index) => (
          <li key={index} className="flex items-start gap-s-4 text-body-s text-text">
            <span
              aria-hidden="true"
              className="flex size-6.5 shrink-0 items-center justify-center rounded-pill bg-indigo text-caption font-extrabold text-white"
            >
              {index + 1}
            </span>
            <span style={{ paddingTop: 3 }}>{step}</span>
          </li>
        ))}
      </ol>
      <Link
        href="/practice/"
        className="mt-s-3 inline-flex min-h-12 items-center gap-s-2 text-body-s font-bold text-link focus-ring"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5 fill-mint">
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
        {t("practice")}
      </Link>
    </section>
  );
}

const FAIR = [
  ["fairPublic", "fairPublicSub"],
  ["fairNoBots", "fairNoBotsSub"],
  ["fairCancel", "fairCancelSub"],
] as const;

/** Fair play: three rows, each to the fairness page. */
function FairPlay() {
  const t = useT("dropMore");
  const small = useSmall();
  return (
    <ul className={`mt-s-5 overflow-hidden ${CARD}`} data-testid="fair-play">
      {FAIR.map(([title, sub]) => (
        <li key={title} className="border-b border-line-soft">
          <Link
            href="/fairness/"
            className="flex min-h-12 items-center gap-s-5 px-s-6 py-s-5 text-text focus-ring"
          >
            <span className="flex size-8.5 shrink-0 items-center justify-center rounded-md bg-green-tint text-green-text">
              <ShieldIcon className="size-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-body-s">{t(title)}</b>
              <span className={`block text-text-3 ${small}`}>{t(sub)}</span>
            </span>
            <ChevronIcon className="size-4.5 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The board's circles: the apps' own colours with their glyphs, white. Names, not copy (the share sheet's rule). */
const TARGETS: {
  key: "telegram" | "whatsapp" | "facebook";
  name: string;
  bg: string;
  glyph: ReactNode;
}[] = [
  {
    key: "telegram",
    name: "Telegram",
    bg: "bg-telegram",
    glyph: <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="#fff" />,
  },
  {
    key: "whatsapp",
    name: "WhatsApp",
    bg: "bg-whatsapp",
    glyph: <path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="#fff" />,
  },
  {
    key: "facebook",
    name: "Facebook",
    bg: "bg-facebook",
    glyph: (
      <path
        d="M13.5 21v-7.5H16l.4-3h-2.9V8.7c0-.9.3-1.4 1.5-1.4h1.5V4.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.2H8.1v3h2.5V21z"
        fill="#fff"
      />
    ),
  },
];
const TARGET =
  "flex min-h-12 flex-col items-center gap-s-2 text-micro font-bold text-text focus-ring";

/** Share this drop: Telegram and WhatsApp with the approved message and the link, Facebook the link, Copy link. */
function ShareRow({ drop, link }: { drop: Drop; link: string }) {
  const t = useT("dropMore");
  const share = useT("share");
  const detail = useT("detail");
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  const push = useToasts((state) => state.push);
  const targets = shareTargets(
    link,
    share("msg", {
      product: drop.product.name,
      when: formatDate(drop.startAt, "shareDay"),
      entry: etb(drop.entryFeeSantim),
    }),
  );
  const copy = async () => {
    const copied = (await copyDropLink(link)) === "copied";
    push(
      copied
        ? { title: detail("copied"), tone: "success" }
        : { title: detail("shareFailed"), tone: "error" },
    );
  };
  const circle = (fill: string, glyph: ReactNode) => (
    <span className={`flex size-12 items-center justify-center rounded-pill ${fill}`}>{glyph}</span>
  );
  return (
    <section
      aria-labelledby="share-title"
      className={`mt-s-5 p-s-7 ${CARD}`}
      data-testid="share-row"
    >
      <h2 id="share-title" className="text-v2-title font-extrabold text-text">
        {t("shareTitle")}
      </h2>
      <p className="mt-s-1 text-caption text-text-3">{t("shareSub")}</p>
      <div className="mt-s-6 grid grid-cols-4 gap-s-3 text-center">
        {TARGETS.map(({ key, name, bg, glyph }) => (
          <a
            key={key}
            data-target={key}
            href={targets[key]}
            target="_blank"
            rel="noopener noreferrer"
            className={TARGET}
          >
            {circle(
              bg,
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5.5">
                {glyph}
              </svg>,
            )}
            {name}
          </a>
        ))}
        <button type="button" data-target="copy" onClick={() => void copy()} className={TARGET}>
          {circle("bg-paper inset-shadow-ring-1", <LinkIcon />)}
          {t("copyLink")}
        </button>
      </div>
    </section>
  );
}

/** Coming up next: the list's next two scheduled drops other than this one, from the drops list the app keeps. */
export function ComingUpNext({ drop, api }: { drop: Drop; api: ApiClient }) {
  const t = useT("dropMore");
  const etb = useFormatEtb();
  const dateLine = useDateLine();
  const now = useNow(60_000);
  // The cached list when it is fresh (DROPS_STALE_MS); one read on a cold open, after the drop's own read (this chunk
  // mounts below it).
  const upcoming = useQuery(dropsQuery(api, "upcoming"));
  const next = (upcoming.data?.items ?? [])
    .filter((other) => other.id !== drop.id && other.status === "SCHEDULED")
    .slice(0, 2);
  if (next.length === 0) return null;
  return (
    <section aria-labelledby="next-title" className="mt-s-8 flex flex-col" data-testid="next">
      <div className="flex items-baseline justify-between gap-s-3">
        <h2 id="next-title" className="text-v2-title font-extrabold text-text">
          {t("nextTitle")}
        </h2>
        <Link
          href="/drops/"
          className="flex min-h-12 items-center text-caption font-bold text-link focus-ring"
        >
          {t("seeAll")} ›
        </Link>
      </div>
      <ul className="-mx-s-7 flex gap-s-4 overflow-x-auto px-s-7 pb-s-1">
        {next.map((other) => {
          const href = dropHref("/drop", other);
          const photo = other.product.imageSmall ?? other.product.image;
          const prize = other.product.referencePriceSantim;
          return (
            <li key={other.id} className="shrink-0" style={{ width: 210 }}>
              <Link
                href={href ?? "/drops/"}
                className={`flex items-center gap-s-4 p-s-3 text-text focus-ring ${CARD}`}
              >
                <span className="relative size-14 shrink-0 overflow-hidden rounded-box bg-paper">
                  {photo?.startsWith("https://") ? (
                    <Photo
                      src={photo}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="size-full object-contain p-s-1"
                    />
                  ) : null}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-caption">{other.product.name}</b>
                  <span className="block text-micro text-text-3">
                    {dateLine(other.startAt, now ?? Date.parse(other.startAt))}
                  </span>
                  {prize !== null ? (
                    <span className="block text-micro font-extrabold text-green-text tabular-nums">
                      {etb(prize)}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The board's card says Telegram, and the contract only says a URL: the card only for a Telegram link. */
const telegram = (url: string) => ["t.me", "telegram.me"].includes(new URL(url).hostname);

/** Need help? The support chat (Telegram), with the drop's code to send. */
export function HelpCard({ code, chatUrl }: { code: string; chatUrl: string }) {
  const t = useT("dropMore");
  const small = useSmall();
  return (
    <a
      href={chatUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="help-card"
      className="mt-s-6 flex min-h-12 items-center gap-s-5 rounded-lg bg-telegram-soft px-s-6 py-s-5 text-text focus-ring"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-telegram">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4.5">
          <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="#fff" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-body-s">{t("helpTitle")}</b>
        <span className={`block text-telegram-ink ${small}`}>
          {t("helpSub")} {code}
        </span>
      </span>
      <ChevronIcon className="size-4.5 text-muted" />
    </a>
  );
}
