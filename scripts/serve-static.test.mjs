import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createStaticServer, resolveRequest } from "./serve-static.mjs";

let parent;
let root;
let server;
let base;

beforeAll(async () => {
  // The served folder sits next to a file it must never serve.
  parent = mkdtempSync(join(tmpdir(), "serve-static-"));
  root = join(parent, "out");
  mkdirSync(root);
  writeFileSync(join(parent, "secret.txt"), "secret");
  mkdirSync(join(root, "wallet"));
  mkdirSync(join(root, "_next"));
  writeFileSync(join(root, "index.html"), "<p>home</p>");
  writeFileSync(join(root, "wallet", "index.html"), "<p>wallet</p>");
  writeFileSync(join(root, "about.html"), "<p>about</p>");
  writeFileSync(join(root, "_next", "app.js"), "console.log(1)");
  writeFileSync(join(root, "404.html"), "<p>missing</p>");
  server = createStaticServer(root);
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => {
  server?.close();
  rmSync(parent, { recursive: true, force: true });
});

describe("serve-static", () => {
  it.each([
    ["/", 200, "<p>home</p>"],
    ["/wallet/", 200, "<p>wallet</p>"],
    ["/wallet", 200, "<p>wallet</p>"],
    ["/wallet/?id=42", 200, "<p>wallet</p>"],
    ["/about", 200, "<p>about</p>"],
    ["/_next/app.js", 200, "console.log(1)"],
    ["/nope", 404, "<p>missing</p>"],
  ])("answers %s with %i like nginx try_files", async (path, status, body) => {
    const res = await fetch(base + path);
    expect(res.status).toBe(status);
    expect(await res.text()).toBe(body);
  });

  it("sends the right content types", async () => {
    expect((await fetch(`${base}/`)).headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect((await fetch(`${base}/_next/app.js`)).headers.get("content-type")).toBe(
      "text/javascript; charset=utf-8",
    );
  });

  it("never serves a file outside the folder", () => {
    expect(resolveRequest(root, "/../secret.txt")).toBeNull();
    expect(resolveRequest(root, "/%2e%2e/secret.txt")).toBeNull();
    expect(resolveRequest(root, "/..%2fsecret.txt")).toBeNull();
    expect(resolveRequest(root, "/%E0%A4%A")).toBeNull();
  });
});
