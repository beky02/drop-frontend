// F12e (F39 S6): `nginx -t` on deploy/nginx/render.mjs's output, in nginx 1.27 under Docker. The pure parts always run;
// the real nginx runs when Docker has the image here (`docker image inspect`), and says so when it skips.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  IMAGE,
  SERVED_ROOT,
  TEST_ORIGINS,
  dockerReady,
  nginxTest,
  originsFor,
  renderConf,
  serveArgs,
  testArgs,
} from "./nginx-syntax.mjs";

const dirs = [];
const tmp = () => {
  const dir = mkdtempSync(join(tmpdir(), "nginx-syntax-"));
  dirs.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A live build's smallest out/: render.mjs needs index.html with an inline script (and no mock code). */
function liveOut() {
  const out = join(tmp(), "out");
  mkdirSync(join(out, "drop"), { recursive: true });
  writeFileSync(join(out, "index.html"), "<html><script>self.__next_f=[]</script></html>");
  writeFileSync(join(out, "404.html"), "<html><script>self.__next_f=[1]</script></html>");
  writeFileSync(join(out, "drop/index.html"), "<html><script>self.__next_f=[2]</script></html>");
  return out;
}

describe("the docker commands", () => {
  it("test: the conf and out/ mounted read-only where the template expects them, no pull, no network", () => {
    expect(testArgs({ conf: "/tmp/a.conf", out: "/tmp/out" })).toEqual([
      "run",
      "--rm",
      "--pull",
      "never",
      "--network",
      "none",
      "-v",
      "/tmp/a.conf:/etc/nginx/conf.d/default.conf:ro",
      "-v",
      `/tmp/out:${SERVED_ROOT}:ro`,
      IMAGE,
      "nginx",
      "-t",
    ]);
    expect(SERVED_ROOT).toBe("/srv/drop/miniapp/out");
  });

  it("serve: the same mounts, published on this machine only", () => {
    const args = serveArgs({ conf: "/tmp/a.conf", out: "/tmp/out", port: 4181, name: "drop-n" });
    expect(args).toEqual(expect.arrayContaining(["--pull", "never", "--name", "drop-n", IMAGE]));
    expect(args[args.indexOf("-p") + 1]).toBe("127.0.0.1:4181:80");
    expect(args).not.toContain("nginx");
  });

  it("the origins: a deployment's four when all are set, else the stated test origins", () => {
    const four = {
      DROP_API_ORIGIN: "https://api.drop.et",
      DROP_WS_ORIGIN: "wss://live.drop.et",
      DROP_IMAGE_ORIGINS: "https://img.drop.et",
      DROP_FRAME_ANCESTORS: "'none'",
    };
    expect(originsFor({ ...four, PATH: "/bin" })).toEqual({ origins: four, test: false });
    const three = { ...four, DROP_WS_ORIGIN: " " }; // one blank: not all four set
    expect(originsFor(three)).toEqual({ origins: TEST_ORIGINS, test: true });
  });

  it("no docker: a reason, never a pass", () => {
    const missing = dockerReady(() => ({ status: null, error: new Error("spawn docker ENOENT") }));
    expect(missing).toEqual({ ok: false, reason: expect.stringMatching(/docker isn't installed/) });
    const noImage = dockerReady(() => ({ status: 1, stderr: "No such image" }));
    expect(noImage).toEqual({ ok: false, reason: expect.stringContaining(`docker pull ${IMAGE}`) });
    expect(dockerReady(() => ({ status: 0 }))).toEqual({ ok: true });
  });
});

const ready = dockerReady();
describe.skipIf(!ready.ok)(`nginx -t in ${IMAGE}`, () => {
  it("render.mjs's output for a live out/ passes", () => {
    const out = liveOut();
    const conf = renderConf({ out, env: { ...process.env, ...TEST_ORIGINS }, dir: tmp() });
    expect(readFileSync(conf, "utf8")).toContain("'sha256-");
    const result = nginxTest({ conf, out });
    expect(result.output).toMatch(/syntax is ok/);
    expect(result.ok).toBe(true);
  }, 30_000);

  it("a broken conf fails, with nginx's own reason", () => {
    const out = liveOut();
    const conf = renderConf({ out, env: { ...process.env, ...TEST_ORIGINS }, dir: tmp() });
    writeFileSync(
      conf,
      readFileSync(conf, "utf8").replace(
        "server_tokens off;",
        "server_tokens off;\n    no_such_directive on;",
      ),
    );
    const result = nginxTest({ conf, out });
    expect(result.ok).toBe(false);
    expect(result.output).toMatch(/unknown directive "no_such_directive"/);
  }, 30_000);
});
if (!ready.ok) console.warn(`nginx -t tests skipped: ${ready.reason}`);
