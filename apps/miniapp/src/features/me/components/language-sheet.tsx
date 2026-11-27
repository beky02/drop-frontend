"use client";

// The language sheet (V2MeLanguage; boards.md §3) on the kit Sheet: "Choose your language", then a radiogroup of the
// five languages, each named in its own script; English and አማርኛ can be chosen, the other three are marked "Coming
// soon". A choice changes the screen at once and is saved to the account (plan D6); a failed save keeps it and toasts.
// Arrow keys, Home and End move between the two languages that can be chosen; Space, Enter or a tap chooses one, so
// moving through the list never sends a save per key. Names at 16/24: Ge'ez script needs a line-height of 1.5 at least
// (rule 8; the board's 16/22).
import { useLocale, useT, type Locale } from "@drop/i18n";
import { Sheet } from "@drop/ui/kit";
import { useEffect, useRef, type KeyboardEvent } from "react";
import type { LocaleDeps } from "../../locale/use-change-locale";
import { useChangeLocale } from "../../locale/use-change-locale";
import { useToasts } from "../../../state/toasts";
import { LANGUAGE_NAMES } from "./language-names";
import { CheckIcon, GlobeIcon } from "./me-icons";

/** The board's order: Amharic first, in both languages. */
const LANGUAGES = ["am", "en", "om", "ti", "so"] as const;
type Code = (typeof LANGUAGES)[number];
const CHOOSABLE: readonly Code[] = ["am", "en"];
const choosable = (code: Code): code is Locale => CHOOSABLE.includes(code);

export function LanguageSheet({
  open,
  onClose,
  ...deps
}: { open: boolean; onClose: () => void } & LocaleDeps) {
  const t = useT("me");
  const locale = useLocale() as Locale;
  const push = useToasts((state) => state.push);
  const { changeLocale } = useChangeLocale(deps);
  const refs = useRef<Partial<Record<Locale, HTMLDivElement | null>>>({});
  // The failure is read out in the language now on screen (the choice already changed it), not the one tapped in.
  const words = useRef(t);
  useEffect(() => {
    words.current = t;
  });

  const choose = (code: Locale) => {
    if (code === locale) return;
    changeLocale(code, {
      onError: () => push({ title: words.current("saveFailed"), tone: "error" }),
    });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, code: Locale) => {
    const at = CHOOSABLE.indexOf(code);
    const last = CHOOSABLE.length - 1;
    const next =
      event.key === "ArrowDown" || event.key === "ArrowRight"
        ? (at + 1) % CHOOSABLE.length
        : event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? (at + last) % CHOOSABLE.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next !== null) {
      event.preventDefault();
      refs.current[CHOOSABLE[next] as Locale]?.focus();
      return;
    }
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      choose(code);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={t("langTitle")} thumbnail={<GlobeIcon size={20} />}>
      <p id="me-lang-sub" className="text-caption text-text-3">
        {t("langSub")}
      </p>
      <div
        role="radiogroup"
        aria-label={t("langTitle")}
        aria-describedby="me-lang-sub"
        className="mt-s-6 divide-y divide-line-soft overflow-hidden rounded-v2-card border border-line"
      >
        {LANGUAGES.map((code) => {
          const name = LANGUAGE_NAMES[code];
          if (!choosable(code)) {
            return (
              <div
                key={code}
                role="radio"
                aria-checked={false}
                aria-disabled="true"
                className="flex min-h-15 items-center gap-s-5 px-s-7"
              >
                <span className="min-w-0 flex-1">
                  <span
                    lang={code}
                    className="block text-body-l leading-6 font-bold text-disabled-text"
                  >
                    {name}
                  </span>
                </span>
                <span className="inline-flex h-5.5 items-center rounded-pill bg-disabled-bg px-s-3 text-micro font-bold text-text-3">
                  {t("soon")}
                </span>
              </div>
            );
          }
          const selected = code === locale;
          return (
            <div
              key={code}
              ref={(node) => {
                refs.current[code] = node;
              }}
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => choose(code)}
              onKeyDown={(event) => onKeyDown(event, code)}
              className={`flex min-h-15 cursor-pointer items-center gap-s-5 px-s-7 focus-ring ${
                selected ? "bg-indigo-tint" : "bg-white"
              }`}
            >
              <span className="min-w-0 flex-1">
                <span lang={code} className="block text-body-l leading-6 font-bold text-text">
                  {name}
                </span>
              </span>
              {selected ? (
                <span className="text-green-text">
                  <CheckIcon size={20} />
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
