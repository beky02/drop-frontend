#!/usr/bin/env node
// The am/en key check in `pnpm check` (F02b AC 1, CLAUDE.md rule 8), per namespace folder (F21b): every folder in
// the messages directory is a namespace with `en.json`, `am.json` and `index.ts`, each JSON file an object. Then, per
// namespace: every key in en.json is in am.json and the reverse, each pair has the same ICU arguments (name and type,
// nested ones too), every message parses as ICU, every leaf is a non-blank string, and every Amharic message with
// words has Amharic in it (a message of only a sign and placeholders, like `+{amount}`, has nothing to translate).
// `TODO(am)` strings are allowed while a native copywriter reviews them; they are listed. An empty namespace (`{}`
// in both, a handoff folder its screen task hasn't filled) passes. On the real messages, every key must be read by the
// code (F36, `unusedKeys`): a key no source file reads, or a namespace none loads, fails.
//
//   node scripts/check-i18n.mjs [messagesDir]   default packages/i18n/src/messages
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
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

const FOLDER_FILES = ["en.json", "am.json", "index.ts"];

/** A folder name is a namespace: `t("liveRoom.title")` splits on dots, so a dot or a dash would read as another key. */
const NAMESPACE_NAME = /^[a-z][A-Za-z0-9]*$/;

/** Every folder's `index.ts` (`@drop/i18n/messages/<ns>`): one template, so no hand edit swaps or drops a language. */
export const INDEX_TS =
  'import am from "./am.json";\nimport en from "./en.json";\n\nexport const messages = { en, am };\n';

/** One namespace file as an object, or an error. */
function readNamespaceFile(dir, ns, file) {
  let value;
  try {
    value = JSON.parse(readFileSync(join(dir, ns, file), "utf8"));
  } catch (error) {
    return {
      error: `${ns}/${file}: not valid JSON (${error instanceof Error ? error.message : String(error)})`,
    };
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { error: `${ns}/${file}: not an object (a namespace file holds the namespace's keys)` };
  }
  const keys = Object.keys(value);
  if (keys.length === 1 && keys[0] === ns) {
    return {
      error: `${ns}/${file}: wrapped in its own namespace (the file holds ${ns}'s keys, not { "${ns}": … })`,
    };
  }
  return { value };
}

/**
 * `{ errors, todos, namespaces }` for a messages directory of `<ns>/{en,am}.json` folders. Keys read as before, with the
 * namespace in front (`am live.bid: …`): each folder's files are checked as `{ [ns]: en }` against `{ [ns]: am }`.
 */
export function checkFolders(dir) {
  const errors = [];
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(".json")) {
      errors.push(
        `${entry.name}: messages live in <namespace>/{en,am}.json folders (F21b), not at the top`,
      );
    }
  }
  const namespaces = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (namespaces.length === 0)
    errors.push(`${dir}: no namespace folder (a messages folder holds <namespace>/ folders)`);

  const en = {};
  const am = {};
  for (const ns of namespaces) {
    if (!NAMESPACE_NAME.test(ns)) {
      errors.push(
        `${ns}: not a namespace name (camelCase letters and digits, like the handoff's: its keys read ${ns}.…)`,
      );
      continue;
    }
    const missing = FOLDER_FILES.filter((file) => !existsSync(join(dir, ns, file)));
    for (const file of missing) errors.push(`${ns}: no ${file}`);
    if (
      !missing.includes("index.ts") &&
      readFileSync(join(dir, ns, "index.ts"), "utf8") !== INDEX_TS
    ) {
      errors.push(
        `${ns}/index.ts: not the namespace template (every folder's is the same; see INDEX_TS)`,
      );
    }
    if (missing.includes("en.json") || missing.includes("am.json")) continue;
    const english = readNamespaceFile(dir, ns, "en.json");
    const amharic = readNamespaceFile(dir, ns, "am.json");
    for (const read of [english, amharic]) if (read.error) errors.push(read.error);
    if (english.error || amharic.error) continue;
    en[ns] = english.value;
    am[ns] = amharic.value;
  }
  const checked = checkMessages({ en, am });
  return { errors: [...errors, ...checked.errors], todos: checked.todos, namespaces };
}

/** Where the code that reads the messages lives (the mini-app and the packages it builds on), from the repo root. */
export const SOURCE_ROOTS = ["apps/miniapp/app", "apps/miniapp/src", "packages"];
/** Not code that reads copy: tests, test harnesses, the mocks, the messages themselves, build output. */
const NOT_SOURCE =
  /(^|\/)(node_modules|\.next|out|messages|mocks|test|testing)(\/|$)|\.(test|spec)\.[cm]?[jt]sx?$/;
/** The admin app's namespace: its own app, out of the mini-app's code (F11). */
const OTHER_APPS = new Set(["admin"]);

/** `{ path: text }` for every `.ts`/`.tsx` source file under `roots` (relative to `base`). */
export function readSources(base, roots = SOURCE_ROOTS) {
  const out = {};
  const walk = (path) => {
    if (!existsSync(join(base, path)) || NOT_SOURCE.test(path)) return;
    if (statSync(join(base, path)).isDirectory()) {
      for (const entry of readdirSync(join(base, path))) walk(path ? `${path}/${entry}` : entry);
    } else if (/\.tsx?$/.test(path)) out[path] = readFileSync(join(base, path), "utf8");
  };
  for (const root of roots) walk(root);
  return out;
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const quoted = (text) => new RegExp(`["'\`]${escape(text)}["'\`]`);

/** The files a source imports by a relative path or the mini-app's `@/` alias (one hop: a child that gets `t`). */
function importsOf(path, sources) {
  return [...sources[path].matchAll(/from\s+["']((?:\.{1,2}|@)\/[^"']+)["']/g)].flatMap(
    ([, spec]) => {
      const base = spec.startsWith("@/")
        ? `apps/miniapp/src/${spec.slice(2)}`
        : join(dirname(path), spec).split("\\").join("/");
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((c) => c in sources);
      return hit ? [hit] : [];
    },
  );
}

/**
 * The keys no code reads (F36: V1's leftovers went, and none may pile up again), as `ns.key`. A key is read when:
 * - its full name is written anywhere (`"live.bid"`, as `routes.ts`' headings and root `useT()` calls write it), or
 *   the full name of its top-level key (`"practice.steps"`, read whole), or a template starts its full name
 *   (`` t(`states.${kind}`) ``);
 * - or, in a file that reads its namespace (`useT("live")`, `useTranslations("live")`) or one such a file imports
 *   (a child that gets `t`), its key or its top-level key is written as a string (`t("bid")`, `t.raw("steps")`), or a
 *   template starts it (`` t(`q.${i}`) `` reads every `q.*`).
 * Loading a namespace (`messages/live`, a page's list) isn't reading it. A key read some other way (a parent's
 * `labelKey="…"`, a list two imports away) is named in a comment where it is read: `// reads "live.bid"`.
 * Empty namespaces (a handoff folder not filled yet) and other apps' pass.
 */
export function unusedKeys(dir, sources) {
  const paths = Object.keys(sources).filter((path) => !NOT_SOURCE.test(path));
  const unused = [];
  for (const ns of readdirSync(dir).sort()) {
    if (OTHER_APPS.has(ns) || !statSync(join(dir, ns)).isDirectory()) continue;
    const keys = Object.keys(
      flatten(JSON.parse(readFileSync(join(dir, ns, "en.json"), "utf8"))).leaves,
    );
    if (keys.length === 0) continue;
    const reads = new RegExp(`\\b(?:useT|useTranslations)\\(\\s*["'\`]${escape(ns)}["'\`]`);
    const readers = paths.filter((path) => reads.test(sources[path]));
    const near = [...new Set([...readers, ...readers.flatMap((path) => importsOf(path, sources))])];
    const templates = (files) =>
      files.flatMap((path) => [...sources[path].matchAll(/`([\w.]+)\$\{/g)].map((m) => m[1]));
    // A template in a reader starts a key (`` t(`q.${i}`) ``); anywhere, one starts a full name (`` t(`states.${k}`) ``).
    const prefixes = [
      ...templates(near),
      ...templates(paths)
        .filter((prefix) => prefix.startsWith(`${ns}.`))
        .map((prefix) => prefix.slice(ns.length + 1)),
    ];
    for (const key of keys) {
      const top = key.split(".")[0];
      const named = [quoted(`${ns}.${key}`), quoted(`${ns}.${top}`)];
      const own = [quoted(key), quoted(top)];
      const read =
        paths.some((path) => named.some((re) => re.test(sources[path]))) ||
        near.some((path) => own.some((re) => re.test(sources[path]))) ||
        prefixes.some((prefix) => key.startsWith(prefix));
      if (!read) unused.push(`${ns}.${key}`);
    }
  }
  return unused;
}

function main([dir = DEFAULT_DIR]) {
  const { errors, todos, namespaces } = checkFolders(dir);
  // The real messages only: every key read by the code (a fixture folder has no code).
  if (dir === DEFAULT_DIR && errors.length === 0) {
    for (const key of unusedKeys(dir, readSources(ROOT)))
      errors.push(
        `${key}: no code reads it (remove it from en.json and am.json, or name it where it is read: // reads "${key}")`,
      );
  }
  if (todos.length > 0) {
    console.log(`i18n: ${todos.length} ${TODO} strings wait for a native copywriter:`);
    for (const key of todos) console.log(`  ${key}`);
  }
  if (errors.length > 0) {
    console.error(`i18n key check FAILED (${errors.length}):`);
    for (const error of errors) console.error(`  ${error}`);
    return 1;
  }
  console.log(
    `i18n key check OK: ${namespaces.length} namespaces, am has every en key with the same placeholders.`,
  );
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
