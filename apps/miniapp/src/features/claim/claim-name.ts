import type { Schemas } from "@drop/api";

/** What H4's name field says about a typed name before it is sent (F32b plan D4): fine, missing, or outside the rule. */
export type NameCheck = "ok" | "required" | "rule";

/**
 * The claim's recipient name against `GET /config` `claimName` (0.13.16): the server's own rule (3–60 Ethiopic or Latin
 * letters, spaces and `. ' -`, starting with a letter), lengths in characters, the pattern with the `u` flag. The
 * caller sends the name trimmed. A pattern this build can't compile lets the server decide (never a client refusal of
 * a name the server would take).
 */
export function checkClaimName(typed: string, rule: Schemas["TextRule"]): NameCheck {
  const name = typed.trim();
  if (name === "") return "required";
  const length = [...name].length;
  if (length < rule.minLength || length > rule.maxLength) return "rule";
  let pattern: RegExp | null = null;
  try {
    pattern = new RegExp(rule.pattern, "u");
  } catch {
    return "ok";
  }
  return pattern.test(name) ? "ok" : "rule";
}
