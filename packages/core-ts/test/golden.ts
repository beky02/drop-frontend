// Test-only: reads the golden CSVs the backend's app/core passes too (ADR-F03). Never imported by src/.
import { readFileSync } from "node:fs";

/** One golden file: its `#` comment (parameters, never a row) and its data rows by column name. */
export interface Golden {
  comment: string | null;
  rows: Record<string, string>[];
}

const GOLDEN_DIR = new URL("../../../contracts/golden/", import.meta.url);

/** Splits one CSV line; a field in double quotes may hold commas and `""` for a quote. */
export function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i]!;
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === "") {
      quoted = true;
    } else if (char === ",") {
      fields.push(field);
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error(`Unclosed quote in CSV line: ${line}`);
  fields.push(field);
  return fields;
}

/**
 * Parses golden CSV text. The header must be exactly `columns` — the columns the test checks — so a column the
 * backend adds or renames fails the test until it is checked here too. The `#` line is returned, never a row.
 */
export function parseGolden(text: string, columns: readonly string[]): Golden {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "");
  const comments = lines.filter((line) => line.startsWith("#"));
  const data = lines.filter((line) => !line.startsWith("#"));
  const [header, ...body] = data;
  if (header === undefined) throw new Error("Golden CSV has no header");
  const actual = splitCsvLine(header);
  if (actual.join(",") !== columns.join(",")) {
    throw new Error(
      `Golden header changed: expected ${columns.join(",")}, got ${actual.join(",")}. Check the new columns.`,
    );
  }
  const rows = body.map((line, index) => {
    const values = splitCsvLine(line);
    if (values.length !== columns.length) {
      throw new Error(
        `Golden row ${index + 1} has ${values.length} fields, expected ${columns.length}`,
      );
    }
    return Object.fromEntries(columns.map((name, i) => [name, values[i]!]));
  });
  return { comment: comments.length > 0 ? comments.join("\n") : null, rows };
}

/** Reads `contracts/golden/<name>` (the synced copy, never edited here). */
export function readGoldenText(name: string): string {
  return readFileSync(new URL(name, GOLDEN_DIR), "utf8");
}

/** Parses a golden file and checks the parser returned every data line as a row (0 skipped). */
export function readGolden(name: string, columns: readonly string[]): Golden {
  const text = readGoldenText(name);
  const golden = parseGolden(text, columns);
  if (golden.rows.length !== countDataLines(text)) {
    throw new Error(
      `${name}: parsed ${golden.rows.length} rows from ${countDataLines(text)} data lines`,
    );
  }
  return golden;
}

/** Data lines in the raw text (not blank, not `#`, not the header) — counted without the parser. */
export function countDataLines(text: string): number {
  return (
    text.split(/\r?\n/).filter((line) => line.trim() !== "" && !line.startsWith("#")).length - 1
  );
}

/** A golden integer field: digits only (an optional minus), so `"1e3"` or `"12.5"` fails loudly. */
export function int(value: string | undefined): number {
  if (value === undefined || !/^-?\d+$/.test(value)) {
    throw new Error(`Golden field is not an integer: ${JSON.stringify(value)}`);
  }
  return Number(value);
}

/** Whole ETB in a golden file → santim (test code only; the app gets santim from the API). */
export function etbToSantim(value: string): number {
  return int(value) * 100;
}
