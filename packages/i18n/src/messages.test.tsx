import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ALL_NAMESPACES } from "./all-messages";
import { useFormatEtb, useFormatNumber, useT } from "./format";
import { LOCALES, LOCALE_NAMES } from "./locales";
import { inLocale } from "./namespaces";
import { I18nProvider, type Locale } from "./provider";

const ALL_MESSAGES = { am: inLocale(ALL_NAMESPACES, "am"), en: inLocale(ALL_NAMESPACES, "en") };
const { am, en } = ALL_MESSAGES;
const MESSAGES_DIR = join(import.meta.dirname, "messages");
const HANDOFF = join(import.meta.dirname, "../../../docs/handoff/i18n/en.json");
/** The namespace folders on disk. */
const folders = () =>
  readdirSync(MESSAGES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));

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
    <I18nProvider locale={locale} messages={ALL_NAMESPACES}>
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
    // The same through a handoff folder (F21b): a namespace types only its own en.json's keys, filled or not.
    function Unfilled() {
      const t = useT();
      // @ts-expect-error — "noSuchKey" is not a key in liveRoom/en.json
      return <p>{t("liveRoom.noSuchKey")}</p>;
    }
    expect(Typo).toBeTypeOf("function");
    expect(Unfilled).toBeTypeOf("function");
  });

  it("no message writes an amount in ETB itself: every amount comes from formatEtb (plan C2)", () => {
    // An amount next to the currency ("ETB 10", "ETB {fee}", "10 ETB"); the bare unit is copy, as I1's approved "Max
    // {maxBids} bids (ETB):" over chips that are formatEtb's amounts (F34b).
    const amount = /ETB[\s:–-]*[\d{]|[\d}][\s:–-]*ETB/;
    expect([...leaves(en), ...leaves(am)].filter((text) => amount.test(text))).toEqual([]);
    expect(amount.test("Max {maxBids} bids (ETB):")).toBe(false);
    expect(
      ["Pay ETB 10", "ETB {fee}", "10 ETB", "{amount} ETB", "Fee ETB: {fee}", "ETB – 10"].map((t) =>
        amount.test(t),
      ),
    ).toEqual([true, true, true, true, true, true]);
  });

  it("names every language with messages in its own script (F02c, the language switch)", () => {
    expect(LOCALES).toEqual(["am", "en"]);
    expect(Object.keys(LOCALE_NAMES).sort()).toEqual([...LOCALES].sort());
    expect(LOCALE_NAMES).toEqual({ am: "አማርኛ", en: "English" });
  });

  it("A7: a balance before → after reads as words, a range of two amounts says 'to'; counts are grouped (F04b)", () => {
    function A4Rows() {
      const t = useT("join");
      const etb = useFormatEtb();
      const num = useFormatNumber();
      return (
        <ul>
          <li data-testid="balance">
            {t.rich("balanceAfter", {
              before: etb(8500),
              after: etb(7500),
              arrow: (chunks) => <span aria-hidden="true">{chunks}</span>,
              sr: (chunks) => <span className="sr-only">{chunks}</span>,
            })}
          </li>
          <li>{t("range", { from: etb(200), to: etb(4000) })}</li>
          <li>{num(2140)}</li>
        </ul>
      );
    }
    for (const [locale, then, range] of [
      ["en", "then", "ETB 2 to ETB 40"],
      ["am", "ከዚያ", "ከETB 2 እስከ ETB 40"],
    ] as const) {
      const { unmount } = render(
        <I18nProvider locale={locale} messages={ALL_NAMESPACES}>
          <A4Rows />
        </I18nProvider>,
      );
      const balance = screen.getByTestId("balance");
      // Seen: the arrow; heard: a word in its place (a bare "→" is read "right arrow").
      expect(balance.querySelector('[aria-hidden="true"]')?.textContent).toBe("→");
      expect(balance.querySelector(".sr-only")?.textContent).toBe(then);
      expect(balance.textContent).toBe(`ETB 85 →${then} ETB 75`);
      expect(
        screen
          .getAllByRole("listitem")
          .slice(1)
          .map((li) => li.textContent),
      ).toEqual([range, "2,140"]);
      unmount();
    }
  });
});

describe("one folder per namespace (F21b)", () => {
  it("the test-only set has every folder in both languages, each one as its files hold it", () => {
    expect(Object.keys(en).sort()).toEqual(folders());
    expect(Object.keys(am).sort()).toEqual(folders());
    for (const ns of folders()) {
      for (const locale of LOCALES) {
        expect(ALL_MESSAGES[locale][ns as keyof typeof en]).toEqual(
          readJson(join(MESSAGES_DIR, ns, `${locale}.json`)),
        );
      }
    }
  });

  it("@drop/i18n/messages/<ns> resolves by the package's name to the folder's index.ts (the exports pattern)", async () => {
    const resolve = createRequire(import.meta.url).resolve;
    for (const ns of folders()) {
      expect(resolve(`@drop/i18n/messages/${ns}`)).toBe(join(MESSAGES_DIR, ns, "index.ts"));
    }
    const { messages } = (await import("./messages/live")) as { messages: Record<Locale, unknown> };
    expect(messages).toEqual({ en: en.live, am: am.live });
    expect(() => resolve("@drop/i18n/messages")).toThrow(); // no barrel
  });

  it("has a folder for every namespace in the handoff (docs/handoff/i18n), so a screen task only fills its own", () => {
    const handoff = Object.keys(readJson(HANDOFF) as object).filter((key) => key !== "_meta");
    expect(handoff.length).toBeGreaterThan(30);
    expect(folders()).toEqual(expect.arrayContaining(handoff));
  });
});

describe("G3's Wi‑Fi (F24a, F04f A13)", () => {
  it("stays whole when the offline line wraps: no plain hyphen in common or states, in either language", () => {
    for (const ns of ["common", "states"] as const) {
      for (const locale of LOCALES) {
        const text = leaves(ALL_NAMESPACES[ns][locale]).join("\n");
        expect(text, `${ns}/${locale}`).not.toContain("Wi-Fi");
      }
    }
    expect(ALL_NAMESPACES.states.en.offBody).toContain("Wi‑Fi");
    expect(ALL_NAMESPACES.states.am.offBody).toContain("Wi‑Fi");
  });
});
