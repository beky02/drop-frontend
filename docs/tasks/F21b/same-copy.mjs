// F21b AC1: every V1 namespace folder equals main's messages/{en,am}.json at 2accc23 (the files F21b moved) (values and key order); the other folders are {}.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const dir = "packages/i18n/src/messages";
const folders = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
let bad = 0;
for (const locale of ["en", "am"]) {
  const main = JSON.parse(execFileSync("git", ["show", `2accc23:${dir}/${locale}.json`], { encoding: "utf8" }));
  for (const ns of Object.keys(main)) {
    const file = readFileSync(join(dir, ns, `${locale}.json`), "utf8");
    if (JSON.stringify(JSON.parse(file)) !== JSON.stringify(main[ns])) { bad++; console.log(`DIFFERS ${locale} ${ns}`); }
    if (file !== `${JSON.stringify(main[ns], null, 2)}\n`) console.log(`layout differs (prettier) ${locale} ${ns}`);
  }
  const extra = folders.filter((ns) => !(ns in main));
  for (const ns of extra) if (readFileSync(join(dir, ns, `${locale}.json`), "utf8").trim() !== "{}") { bad++; console.log(`NOT EMPTY ${locale} ${ns}`); }
  const leaves = (n) => (typeof n === "string" ? 1 : Object.values(n).reduce((a, v) => a + leaves(v), 0));
  console.log(`${locale}: ${Object.keys(main).length} V1 namespaces, ${leaves(main)} messages, equal to main (key order too); ${extra.length} handoff folders are {}`);
}
console.log(bad === 0 ? "SAME COPY: OK" : `SAME COPY: ${bad} differ`);
process.exitCode = bad ? 1 : 0;
