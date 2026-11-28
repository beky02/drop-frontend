// A nickname rule's line (F30c; F33's sign-up shows the same ones): each HANDLE_INVALID reason and TAKEN in `auth`.
import type { HandleRuleReason, Schemas } from "@drop/api";
import type { useT } from "@drop/i18n";

type T = ReturnType<typeof useT<"auth">>;

/** The reason's line, with `config.handle`'s lengths where it names one. */
export function reasonLine(
  t: T,
  reason: HandleRuleReason,
  rule: Pick<Schemas["TextRule"], "minLength" | "maxLength">,
): string {
  switch (reason) {
    case "TOO_SHORT":
      return t("nickTooShort", { min: rule.minLength });
    case "TOO_LONG":
      return t("nickTooLong", { max: rule.maxLength });
    case "BAD_CHARACTERS":
      return t("nickBadChars");
    case "MIXED_SCRIPTS":
      return t("nickMixed");
    case "NOT_ALLOWED":
      return t("nickNotAllowed");
  }
}
