import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFormatEtb, useT } from "./format";
import { LOCALES, LOCALE_NAMES } from "./locales";
import am from "./messages/am.json";
import en from "./messages/en.json";
import { I18nProvider, type Locale } from "./provider";

function Copy() {
  const t = useT();
  const etb = useFormatEtb();
  return (
    <ul>
      <li>{t("live.bid", { fee: etb(1000) })}</li>
      <li>{t("detail.rules.0", { fee: etb(1000) })}</li>
      <li>{t("live.today", { spent: etb(24600), limit: etb(30000) })}</li>
      <li>{t("join.note", { fee: etb(1000), max: etb(16800) })}</li>
      <li>{t("live.verified")}</li>
    </ul>
  );
}

const renderIn = (locale: Locale) =>
  render(
    <I18nProvider locale={locale}>
      <Copy />
    </I18nProvider>,
  );

const leaves = (node: unknown): string[] =>
  typeof node === "string" ? [node] : Object.values(node as object).flatMap(leaves);

describe("the seeded design copy (F02b AC 1)", () => {
  it("renders in English with amounts from formatEtb", () => {
    renderIn("en");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Bid · ETB 10",
      "Pay ETB 10 to join",
      "Today ETB 246 of your ETB 300 limit",
      "The ETB 10 entry fee is non-refundable once paid. With bids, the most this drop can cost is ETB 168.",
      "Verified telebirr user · number hidden",
    ]);
  });

  it("renders in Amharic with the same amounts", () => {
    renderIn("am");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "ይጫረቱ · ETB 10",
      "ETB 10 ከፍለው ይቀላቀሉ",
      "ዛሬ ETB 246 ከETB 300 ገደብዎ",
      "የETB 10 መግቢያ ክፍያ አንዴ ከተከፈለ አይመለስም። ከቢዶች ጋር ይህ ጨረታ ቢበዛ ETB 168 ያስወጣል።",
      "የተረጋገጠ telebirr ተጠቃሚ · ቁጥር ተደብቋል",
    ]);
  });

  it("keys are typed: a key that isn't in en.json fails typecheck (app-config.ts)", () => {
    // A deliberate negative type assertion: if AppConfig stops applying, keys become plain strings, this directive
    // is unused, and `tsc` (pnpm check) fails.
    function Typo() {
      const t = useT("live");
      // @ts-expect-error — "noSuchKey" is not a key under live in en.json
      return <p>{t("noSuchKey")}</p>;
    }
    expect(Typo).toBeTypeOf("function");
  });

  it("no message writes ETB itself: every amount comes from formatEtb (plan C2)", () => {
    expect([...leaves(en), ...leaves(am)].filter((text) => text.includes("ETB"))).toEqual([]);
  });

  it("names every language with messages in its own script (F02c, the language switch)", () => {
    expect(LOCALES).toEqual(["am", "en"]);
    expect(Object.keys(LOCALE_NAMES).sort()).toEqual([...LOCALES].sort());
    expect(LOCALE_NAMES.am).toEqual({ short: "አማ", name: "አማርኛ" });
    expect(LOCALE_NAMES.en).toEqual({ short: "EN", name: "English" });
  });
});
