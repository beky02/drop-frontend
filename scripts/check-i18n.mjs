#!/usr/bin/env node
// The am/en key check in `pnpm check` (F02b AC 1, CLAUDE.md rule 8): every key in en.json is in am.json and the
// reverse, each pair has the same ICU arguments (name and type, nested ones too), every message parses as ICU, every
// leaf is a non-blank string, and every Amharic message with words has Amharic in it (a message of only a sign and
// placeholders, like `+{amount}`, has nothing to translate). `TODO(am)` strings are allowed while a
// native copywriter reviews them; they are listed.
//
//   node scripts/check-i18n.mjs [messagesDir]   default packages/i18n/src/messages
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TYPE, parse } from "@formatjs/icu-messageformat-parser";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_DIR = join(ROOT, "packages/i18n/src/messages");
const TODO = "TODO(am)";
/** The Ethiopic block: an Amharic message has at least one letter from it (the rest may be telebirr, Wi-Fi, SMS…). */
const ETHIOPIC = /[\u1200-\u137F]/;
/** A letter in any script: a message whose own text (outside its placeholders) has none has no words to translate. */
const LETTER = /\p{L}/u;

const TYPE_NAMES = {
  [TYPE.argument]: "argument",
  [TYPE.number]: "number",
  [TYPE.date]: "date",
  [TYPE.time]: "time",
  [TYPE.select]: "select",
  [TYPE.plural]: "plural",
  [TYPE.tag]: "tag",
};

/** Dotted keys → leaves; arrays count as objects keyed by index. Non-string leaves are listed apart. */
export function flatten(messages, prefix = "", out = { leaves: {}, invalid: [] }) {
  for (const [key, value] of Object.entries(messages)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.leaves[path] = value;
    else if (value !== null && typeof value === "object") flatten(value, path, out);
    else out.invalid.push(path);
  }
  return out;
}

function collect(elements, found) {
  for (const element of elements) {
    const type = TYPE_NAMES[element.type];
    if (!type) continue; // literal text and `#`
    const name =
      element.type === TYPE.plural && element.pluralType === "ordinal" ? "selectordinal" : type;
    found.add(`${element.value}:${name}`);
    if (element.options) {
      for (const option of Object.values(element.options)) collect(option.value, found);
    }
    if (element.children) collect(element.children, found);
  }
  return found;
}

/** `"{n} of {count, plural, …}"` → `["count:plural", "n:argument"]`, sorted; throws on invalid ICU. */
export function argumentsOf(message) {
  return [...collect(parse(message), new Set())].sort();
}

/** The message's own text, outside its placeholders: every literal, plural and select branches included. */
function literalText(elements) {
  let text = "";
  for (const element of elements) {
    if (element.type === TYPE.literal) text += element.value;
    if (element.type === TYPE.tag) text += literalText(element.children);
    if (element.options) {
      for (const option of Object.values(element.options)) text += literalText(option.value);
    }
  }
  return text;
}

/** No words at all — only a sign and placeholders, like a credit's `+{amount}`: nothing to translate. */
function wordless(message) {
  try {
    return !LETTER.test(literalText(parse(message)));
  } catch {
    return false;
  }
}

function tryArguments(message) {
  try {
    return { args: argumentsOf(message) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** `{ errors, todos }` for a pair of message trees. No errors means the check passes. */
export function checkMessages({ en, am }) {
  const errors = [];
  const english = flatten(en);
  const amharic = flatten(am);
  for (const key of english.invalid) errors.push(`en ${key}: not a string`);
  for (const key of amharic.invalid) errors.push(`am ${key}: not a string`);

  const todos = [];
  for (const [locale, { leaves }] of [
    ["en", english],
    ["am", amharic],
  ]) {
    for (const [key, value] of Object.entries(leaves)) {
      if (value.trim() === "") errors.push(`${locale} ${key}: empty`);
    }
  }
  for (const [key, value] of Object.entries(english.leaves)) {
    const parsed = tryArguments(value);
    if (parsed.error) {
      errors.push(`en ${key}: not valid ICU (${parsed.error})`);
      continue;
    }
    if (!(key in amharic.leaves)) {
      errors.push(`am ${key}: missing (en: ${JSON.stringify(value)})`);
      continue;
    }
    const other = tryArguments(amharic.leaves[key]);
    if (other.error) {
      errors.push(`am ${key}: not valid ICU (${other.error})`);
      continue;
    }
    if (parsed.args.join() !== other.args.join()) {
      errors.push(
        `am ${key}: placeholders differ — en {${parsed.args.join(", ")}}, am {${other.args.join(", ")}}`,
      );
    }
    const translation = amharic.leaves[key];
    if (translation.includes(TODO)) todos.push(key);
    else if (translation.trim() !== "" && !ETHIOPIC.test(translation) && !wordless(translation)) {
      errors.push(`am ${key}: no Amharic in it — translate it, or mark it "${TODO}: <English>"`);
    }
  }
  for (const key of Object.keys(amharic.leaves)) {
    if (!(key in english.leaves)) errors.push(`am ${key}: not in en (remove it or add it to en)`);
  }
  return { errors, todos };
}

function main([dir = DEFAULT_DIR]) {
  const read = (locale) => JSON.parse(readFileSync(join(dir, `${locale}.json`), "utf8"));
  const { errors, todos } = checkMessages({ en: read("en"), am: read("am") });
  if (todos.length > 0) {
    console.log(`i18n: ${todos.length} ${TODO} strings wait for a native copywriter:`);
    for (const key of todos) console.log(`  ${key}`);
  }
  if (errors.length > 0) {
    console.error(`i18n key check FAILED (${errors.length}):`);
    for (const error of errors) console.error(`  ${error}`);
    return 1;
  }
  console.log("i18n key check OK: am has every en key with the same placeholders.");
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
