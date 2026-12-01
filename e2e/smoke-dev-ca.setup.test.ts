// F12g (security SEC2, F44's SEC4): the smoke trusts drop-backend's dev CA only when every certificate in the file is
// limited to this machine by critical name constraints. Node trusts every certificate in the file it is given, so a
// bundle is refused whatever its first certificate says. The certificates are made here with openssl.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { untrustable } from "./smoke-dev-ca.setup";

const dir = mkdtempSync(join(tmpdir(), "drop-dev-ca-"));

/** A self-signed CA with these extra extensions (openssl's `-addext`); its path, or null when openssl can't make it. */
function ca(name: string, ...extensions: string[]): string | null {
  const out = join(dir, `${name}.pem`);
  const made = spawnSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:P-256",
      "-nodes",
      "-keyout",
      join(dir, `${name}.key`),
      "-out",
      out,
      "-days",
      "1",
      "-subj",
      `/CN=${name}`,
      "-addext",
      "basicConstraints=critical,CA:TRUE",
      ...extensions.flatMap((extension) => ["-addext", extension]),
    ],
    { encoding: "utf8" },
  );
  return made.status === 0 ? out : null;
}

const LOOPBACK_ONLY =
  "nameConstraints=critical,permitted;DNS:localhost,permitted;IP:127.0.0.1/255.255.255.255";
const loopback = ca("loopback", LOOPBACK_ONLY);
const open = ca("open");
const nonCritical = ca(
  "non-critical",
  "nameConstraints=permitted;DNS:localhost,permitted;IP:127.0.0.1/255.255.255.255",
);
const elsewhere = ca("elsewhere", "nameConstraints=critical,permitted;DNS:example.com");

afterAll(() => rmSync(dir, { recursive: true, force: true }));

// Without an openssl that makes certificates (`-addext`), there is nothing to check against.
describe.skipIf(loopback === null)("the dev CA the smoke may trust (F44 SEC4)", () => {
  test("a CA whose critical name constraints permit localhost and loopback alone is trusted", () => {
    expect(untrustable(loopback!)).toBeNull();
  });

  test.each([
    ["no name constraints", () => open],
    ["constraints that aren't critical", () => nonCritical],
    ["constraints that permit another host", () => elsewhere],
  ])("refused: %s", (_, path) => {
    expect(untrustable(path()!)).toMatch(/isn't limited to this machine/);
  });

  test("refused: a bundle whose first CA is limited and a second isn't (Node trusts every one in the file)", () => {
    const bundle = join(dir, "bundle.pem");
    writeFileSync(bundle, readFileSync(loopback!, "utf8") + readFileSync(open!, "utf8"));
    expect(untrustable(bundle)).toMatch(/one certificate/);
  });

  test("refused: no file", () => {
    expect(untrustable(join(dir, "missing.pem"))).toMatch(/no dev CA/);
  });
});
