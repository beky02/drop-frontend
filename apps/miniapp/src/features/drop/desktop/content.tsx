"use client";

// The desktop page's left column under the gallery (F95; the boards' white cards): In the kit with Start your business
// (a kit), About the prize — the description, the key facts as they come (0–4, one tile each, plan C9), a product's
// highlights and its specifications, and no Condition, Warranty or Delivery tiles (the owner, 7 and 8 Dec: "Keep them
// out") — then How to win and Fair play in one card. The same content and copy as the phone's lower blocks
// (detail-more.tsx, content.ts): every number and prize word is the API's, shown as text, never HTML.
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { Photo } from "@drop/ui/kit";
import Link from "next/link";
import { isFreeEntry } from "../../join/entry-label";
import { kitRow, prizeContent } from "../content";
import { digitsOf } from "../detail-facts";
import { BriefcaseIcon } from "../detail-icons";
import { CATEGORY_ICON, FAIR, GiftIcon, ShieldIcon, TickIcon } from "../detail-more";
import styles from "./desktop.module.css";

type Drop = Schemas["DropDetail"];

/** In the kit: every item as `qty × name` with its picture, note and value, their count, and the kit's whole value. */
export function KitCard({ drop }: { drop: Drop }) {
  const t = useT("dropMore");
  const etb = useFormatEtb();
  const items = drop.product.items;
  if (items.length === 0) return null;
  const Icon = CATEGORY_ICON[drop.product.category] ?? GiftIcon;
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const total = drop.product.referencePriceSantim;
  const ideas = prizeContent(drop.product).businessIdeas;
  return (
    <section aria-labelledby="kit-title" className={styles.card} data-testid="kit">
      <div className={styles.head}>
        <h2 id="kit-title" className={styles.h2}>
          {t("kitTitle")}
        </h2>
        <span className={styles.headNote}>{t("kitCount", { count })}</span>
      </div>
      <ul className={styles.kitRows}>
        {items.map((item, index) => {
          const row = kitRow(item);
          return (
            <li key={`${index}-${item.name}`} className={styles.kitRow}>
              <span aria-hidden="true" className={styles.kitPic}>
                {row.imageSmall ? (
                  <Photo
                    src={row.imageSmall}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Icon />
                )}
              </span>
              <span className={styles.kitText}>
                <b className={styles.kitName}>{t("kitItem", { qty: item.qty, name: item.name })}</b>
                {row.note ? <span className={styles.kitNote}>{row.note}</span> : null}
              </span>
              {row.valueSantim !== null ? (
                <span className={styles.kitValue}>{etb(row.valueSantim)}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {total !== null ? (
        <p data-testid="kit-total" className={styles.kitTotal}>
          <span>{t("kitTotal")}</span>
          <span>{etb(total)}</span>
        </p>
      ) : null}
      {ideas.length > 0 ? (
        <div className={styles.biz} data-testid="business">
          <h3 className={styles.bizTitle}>
            {/* The desktop board's briefcase, the Business kit tag's glyph (review D10). */}
            <BriefcaseIcon />
            {t("bizTitle")}
          </h3>
          <ul className={styles.bizList}>
            {ideas.map((idea, index) => (
              <li key={index}>
                <TickIcon />
                {idea}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** About the prize, in the board's order; the heading only when something under it shows. */
export function AboutCard({ drop }: { drop: Drop }) {
  const t = useT("dropMore");
  const kit = drop.product.kind === "KIT";
  const { description, keyFacts, ...content } = prizeContent(drop.product);
  const highlights = kit ? [] : content.highlights;
  const specs = kit ? [] : Object.entries(drop.product.specs ?? {});
  if (
    description === null &&
    keyFacts.length === 0 &&
    highlights.length === 0 &&
    specs.length === 0
  ) {
    return null;
  }
  return (
    <section
      aria-labelledby="about-title"
      className={`${styles.card} ${styles.about}`}
      data-testid="about"
    >
      <h2 id="about-title" className={styles.h2}>
        {t("aboutTitle")}
      </h2>
      {description !== null ? (
        <p data-testid="description" className={styles.desc}>
          {description}
        </p>
      ) : null}
      {keyFacts.length > 0 ? (
        <ul
          aria-label={t("keyFactsTitle")}
          data-testid="key-facts"
          data-count={keyFacts.length}
          className={styles.facts}
        >
          {keyFacts.map((fact, index) => (
            <li key={index} className={styles.fact}>
              <b className={styles.factValue}>{fact.value}</b>
              <span className={styles.factLabel}>{fact.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {highlights.length > 0 ? (
        <>
          <h3 className={styles.subTitle}>{t("highlightsTitle")}</h3>
          <ul className={styles.highlights} data-testid="highlights">
            {highlights.map((highlight, index) => (
              <li key={index}>
                <span aria-hidden="true" className={styles.hlDot} />
                <span>
                  <b>{highlight.title}</b> {t("highlightLine", { line: highlight.line })}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {specs.length > 0 ? (
        <>
          <h3 className={styles.subTitle}>{t("specsTitle")}</h3>
          <dl className={styles.specs} data-testid="specs">
            {specs.map(([name, value]) => (
              <div key={name} className={styles.spec}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
    </section>
  );
}

/** How to win on this drop's numbers (its entry, the ladder's first fees), and Fair play, in one card. */
export function HowCard({ drop }: { drop: Drop }) {
  const t = useT("dropMore");
  const etb = useFormatEtb();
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
      className={`${styles.card} ${styles.how}`}
      data-testid="how-to-win"
    >
      <h2 id="how-title" className={styles.h2}>
        {t("howTitle")}
      </h2>
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={index} className={styles.step}>
            <span aria-hidden="true" className={styles.stepNumber}>
              {index + 1}
            </span>
            <span className={styles.stepText}>{step}</span>
          </li>
        ))}
      </ol>
      <Link href="/practice/" className={`${styles.textLink} ${styles.practice} focus-ring`}>
        {t("practice")}
      </Link>
      <h3 className={styles.subTitle}>{t("fairTitle")}</h3>
      <ul className={styles.fair} data-testid="fair-play">
        {FAIR.map(([title, sub]) => (
          <li key={title}>
            <Link href="/fairness/" className={`${styles.fairLink} focus-ring`}>
              <span aria-hidden="true" className={styles.fairIcon}>
                <ShieldIcon />
              </span>
              <span>
                <b className={styles.fairTitle}>{t(title)}</b>
                <span className={styles.fairSub}>{t(sub)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
