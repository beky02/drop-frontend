import { existsSync } from "node:fs";
import { test as plain, type Page, type TestInfo } from "@playwright/test";
import {
  BEST_PRACTICE,
  RULES,
  checkScreen,
  isV2Route,
  type CheckScreenOptions,
} from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { portsFor } from "../scripts/ports.mjs";
import type { Locale } from "./routes";
import { V1_EXEMPT } from "./v1-exempt";

// F20c: each of checkScreen()'s rules, proved on a page of its own (page.setContent), in a real browser. Each failing
// page breaks exactly one rule, and the test asserts that rule's line is the only one; a clean page passes.

/** A page that passes every rule, with `body` inside its <main>. */
const html = (body: string, lang: Locale = "en", head = "") =>
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">` +
  `<meta name="viewport" content="width=device-width, initial-scale=1"><title>Fixture</title>` +
  `<style>body{margin:0;font:16px/24px sans-serif} button{font:inherit;min-width:48px;min-height:48px}</style>${head}</head>` +
  `<body><main><h1>Fixture</h1>${body}</main></body></html>`;

/** checkScreen()'s failure lines for the page, after its first line; [] when it passes. */
async function failures(
  page: Page,
  testInfo: TestInfo,
  options: Partial<CheckScreenOptions> & { locale?: Locale } = {},
) {
  try {
    await checkScreen(page, testInfo, {
      name: "fixture",
      locale: "en",
      dir: testInfo.outputPath(),
      ...options,
    });
    return [];
  } catch (error) {
    const [first, ...lines] = (error as Error).message.split("\n");
    expect(first).toBe(`checkScreen(fixture-${options.locale ?? "en"}) failed:`);
    return lines;
  }
}

/** A string as a literal piece of a RegExp. */
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Exactly one problem, from `rule`, whose line contains `detail` (a string, literally) or matches it (a RegExp). */
const only = (rule: keyof typeof RULES, detail: RegExp | string = "") => [
  expect.stringMatching(
    new RegExp(
      `^${literal(RULES[rule])}: .*${detail instanceof RegExp ? detail.source : literal(detail)}`,
    ),
  ),
];

test.describe("en (motion on)", () => {
  test("a clean page passes and writes its PNG", async ({ page }, testInfo) => {
    await page.setContent(html(`<p>Hello</p><button>OK</button>`));
    expect(await failures(page, testInfo)).toEqual([]);
    expect(existsSync(testInfo.outputPath("fixture-en.png"))).toBe(true);
  });

  test("a failing page attaches its PNG and writes none", async ({ page }, testInfo) => {
    await page.setContent(html(`<button style="min-width:0;min-height:0">x</button>`));
    expect(await failures(page, testInfo)).toEqual(only("target"));
    expect(existsSync(testInfo.outputPath("fixture-en.png"))).toBe(false);
    expect(testInfo.attachments.map((a) => a.name)).toContain("fixture-en.png");
  });

  test("axe: a violation fails", async ({ page }, testInfo) => {
    await page.setContent(html(`<button aria-label=""></button>`));
    expect(await failures(page, testInfo)).toEqual(only("axe", "button-name"));
  });

  test("touch target: a visible target under 48 × 48 fails; a checkbox counts with its label", async ({
    page,
  }, testInfo) => {
    await page.setContent(
      html(`<a href="/x" style="display:inline-block;width:100px;height:40px">Link</a>`),
    );
    expect(await failures(page, testInfo)).toEqual(only("target", /<a href="\/x".* is 100×40/));

    await page.setContent(
      html(
        `<label style="display:flex;height:48px;align-items:center"><input type="checkbox" style="width:16px;height:16px">Agree</label>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual([]);

    await page.setContent(
      html(
        `<label style="display:flex;height:48px;width:200px;align-items:center">Pick <select style="height:40px"><option>A</option></select></label>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual([]);
  });

  test("touch target: one box must be 48 × 48, not a wide label beside a tall input", async ({
    page,
  }, testInfo) => {
    await page.setContent(
      html(
        `<label style="display:flex;width:300px;height:20px;align-items:center">` +
          `<input type="checkbox" style="width:20px;height:48px;margin:0">Agree</label>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(only("target", /<input type="checkbox"/));
  });

  test("touch target: a slider and a focusable tabindex=0 count", async ({ page }, testInfo) => {
    await page.setContent(
      html(
        `<div role="slider" tabindex="0" aria-label="Volume" aria-valuenow="5" aria-valuemin="0" aria-valuemax="10" style="width:20px;height:20px"></div>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(only("target", /role="slider"/));
  });

  test("touch target: in the top modal it counts; behind it, or inside [inert], it doesn't", async ({
    page,
  }, testInfo) => {
    const tiny = (label: string) =>
      `<button style="min-width:0;min-height:0;width:24px;height:30px">${label}</button>`;
    await page.setContent(
      html(
        `${tiny("behind")}<div inert>${tiny("inert")}</div>` +
          `<dialog id="a" aria-label="A"><button>Big A</button></dialog>` +
          `<dialog id="b" aria-label="B">${tiny("top")}</dialog>` +
          `<script>document.getElementById("a").showModal(); document.getElementById("b").showModal();</script>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(only("target", ">top</button>"));
  });

  test("width: an element wider than 360 fails, even where a box clips it (no scroll)", async ({
    page,
  }, testInfo) => {
    await page.setContent(
      html(`<div style="overflow:hidden"><div style="width:400px;height:10px"></div></div>`),
    );
    expect(await failures(page, testInfo)).toEqual(
      only("wide", /<div style="width:400px.* is 400 px/),
    );
  });

  test("width: a horizontal scroll fails", async ({ page }, testInfo) => {
    await page.setContent(
      html(`<div style="position:absolute;left:340px;width:100px;height:10px"></div>`),
    );
    expect(await failures(page, testInfo)).toEqual(only("scroll", "the page is 440 px wide"));
  });

  test("width: content inside a horizontal scroller passes (overflow-x set, its class, or data-scroll-x)", async ({
    page,
  }, testInfo) => {
    const track = `<div style="display:flex;width:600px"><button>One</button><button>Two</button><button>Three</button></div>`;
    for (const scroller of [
      `<div style="overflow-x:auto">`,
      `<div class="flex overflow-x-auto" style="overflow:auto">`,
      `<div data-scroll-x style="overflow:auto">`,
    ]) {
      await page.setContent(html(`${scroller}${track}</div>`));
      expect(await failures(page, testInfo), scroller).toEqual([]);
    }
  });

  test("width: content inside a vertical scroller is still checked (its overflow-x computes to auto too)", async ({
    page,
  }, testInfo) => {
    await page.setContent(
      html(
        `<div style="overflow-y:auto;height:200px"><div style="width:400px;height:10px"></div></div>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(
      only("wide", /<div style="width:400px.* is 400 px/),
    );
  });

  test("width: content inside an open Sheet (a modal <dialog>, overflow-y: auto) is still checked", async ({
    page,
  }, testInfo) => {
    await page.setContent(
      html(
        `<dialog id="sheet" aria-label="Sheet" style="overflow-y:auto;width:300px;padding:0">` +
          `<div style="width:420px;height:10px"></div><button>Close</button></dialog>` +
          `<script>document.getElementById("sheet").showModal()</script>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(
      only("wide", /<div style="width:420px.* is 420 px/),
    );
  });

  test("console error: fails", async ({ page }, testInfo) => {
    await page.setContent(html(`<script>console.error("boom")</script>`));
    expect(await failures(page, testInfo)).toEqual(only("consoleError", "boom"));
  });

  test("page error: an uncaught exception fails", async ({ page }, testInfo) => {
    const thrown = page.waitForEvent("pageerror");
    await page.setContent(
      html(`<script>setTimeout(() => { throw new Error("kaboom"); })</script>`),
    );
    await thrown;
    expect(await failures(page, testInfo)).toEqual(only("pageError", "kaboom"));
  });

  test("missing message: use-intl's MISSING_MESSAGE fails as its own rule", async ({
    page,
  }, testInfo) => {
    // use-intl's default onError: console.error(new IntlError("MISSING_MESSAGE", …)).
    await page.setContent(
      html(
        `<script>console.error(new Error("MISSING_MESSAGE: Could not resolve \`home.nope\` in messages for locale \`en\`."))</script>`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(only("missingMessage", "home.nope"));
  });

  test("console: a mock API answer or a fake-live refusal is a chosen state; an asset's or another socket's is not", async ({
    page,
  }, testInfo) => {
    await page.route("https://api.drop.test/**", (route) =>
      route.fulfill({ status: 403, json: {}, headers: { "Access-Control-Allow-Origin": "*" } }),
    );
    await page.route("http://assets.test/**", (route) => route.fulfill({ status: 404 }));
    await page.setContent(html(`<p>Hello</p>`));
    const logged = () => page.waitForEvent("console", (m) => m.type() === "error");

    let next = logged();
    await page.evaluate(() => fetch("https://api.drop.test/v1/drops"));
    await next;
    next = logged();
    await page.evaluate(
      (url) =>
        new Promise((done) => {
          const socket = new WebSocket(url);
          socket.onclose = done;
        }),
      `ws://127.0.0.1:${portsFor().fakeLive}/no-such-socket`,
    );
    await next;
    expect(await failures(page, testInfo)).toEqual([]);

    next = logged();
    await page.evaluate(() => {
      const img = new Image();
      img.alt = "";
      img.src = "http://assets.test/photo.png";
      document.querySelector("main")!.append(img);
    });
    await next;
    expect(await failures(page, testInfo)).toEqual(
      only("consoleError", /Failed to load resource: .*404/),
    );
  });

  test("console: MSW's warning (no handler, or a handler that threw) fails, though its 500 is filtered", async ({
    page,
  }, testInfo) => {
    await page.route("https://api.drop.test/**", (route) =>
      route.fulfill({ status: 500, json: {}, headers: { "Access-Control-Allow-Origin": "*" } }),
    );
    await page.setContent(html(`<p>Hello</p>`));
    const answered = page.waitForEvent("console", (m) => m.type() === "error");
    await page.evaluate(() => {
      console.warn(
        '[MSW] Uncaught exception in the request handler for "GET https://api.drop.test/v1/me"',
      );
      return fetch("https://api.drop.test/v1/me");
    });
    await answered;
    expect(await failures(page, testInfo)).toEqual(
      only("consoleError", "[MSW] Uncaught exception"),
    );
  });

  test("console: from the mock API a network failure the test chose passes; one that escaped the mocks fails", async ({
    page,
  }, testInfo) => {
    await page.route("https://api.drop.test/v1/chosen", (route) => route.abort("failed"));
    await page.route("https://api.drop.test/v1/escaped", (route) => route.abort("namenotresolved"));
    await page.setContent(html(`<p>Hello</p>`));
    const logged = () => page.waitForEvent("console", (m) => m.type() === "error");

    let next = logged();
    await page.evaluate(() => fetch("https://api.drop.test/v1/chosen").catch(() => null));
    await next;
    expect(await failures(page, testInfo)).toEqual([]);

    next = logged();
    await page.evaluate(() => fetch("https://api.drop.test/v1/escaped").catch(() => null));
    await next;
    expect(await failures(page, testInfo)).toEqual(only("consoleError", "ERR_NAME_NOT_RESOLVED"));
  });

  test("copy: a screen reader's text counts too (aria-label, alt, title, placeholder)", async ({
    page,
  }, testInfo) => {
    await page.setContent(html(`<button aria-label="TODO(am): Close">X</button>`));
    expect(await failures(page, testInfo)).toEqual(only("todo", "TODO(am): Close"));

    await page.setContent(
      html(
        `<img alt="Call 0911234142" style="width:10px;height:10px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(only("phone", "0911234142"));

    await page.setContent(html(`<p title="common.nav.drops">Drops</p>`));
    expect(await failures(page, testInfo)).toEqual(only("rawKey", "common.nav.drops"));

    await page.setContent(
      html(`<label>Name <input style="height:48px" placeholder="TODO(am): Your name"></label>`),
    );
    expect(await failures(page, testInfo)).toEqual(only("todo", "TODO(am): Your name"));

    // Hidden from everyone: not read.
    await page.setContent(
      html(`<div aria-hidden="true"><span aria-label="TODO(am): x">x</span></div>`),
    );
    expect(await failures(page, testInfo)).toEqual([]);
  });

  test("visible TODO(am) fails; hidden text doesn't", async ({ page }, testInfo) => {
    await page.setContent(html(`<p>TODO(am): Sign in</p>`));
    expect(await failures(page, testInfo)).toEqual(only("todo", "TODO(am): Sign in"));

    await page.setContent(
      html(`<p hidden>TODO(am): later</p><p style="display:none">TODO(am): never</p>`),
    );
    expect(await failures(page, testInfo)).toEqual([]);
  });

  test("raw key: a namespace's dotted key fails; a domain or an abbreviation passes", async ({
    page,
  }, testInfo) => {
    await page.setContent(html(`<p>common.nav.drops</p>`));
    expect(await failures(page, testInfo)).toEqual(only("rawKey", '"common.nav.drops"'));

    await page.setContent(html(`<p>Error: common.nav.drops.</p>`));
    expect(await failures(page, testInfo)).toEqual(only("rawKey", '"common.nav.drops"'));

    await page.setContent(html(`<p>See drop.et, e.g. example.com or v1.2.</p>`));
    expect(await failures(page, testInfo)).toEqual([]);
  });

  const FULL = [
    "+251911234142",
    "251911234142", // telebirr's own form (SMS, receipts)
    "251 911 234 142",
    "+251 911 234 142",
    "+251-911-234-142",
    "0911 234 142",
    "0911234142",
    "911234142",
  ];
  const NOT_A_NUMBER = [
    "+251 9•• ••• 142", // the mask
    "a3f9c2e1b0d4f6a8c7e5b3d1f0a2c4e6b8d0f1a3c5e7b9d2f4a6c8e0b1d3f5a7", // a 64-character hex hash
    "c0ffee0911234142beef", // a 10-digit run inside a longer alphanumeric string
    "seed 09112341428", // eleven digits
    "DR-4P7ZK", // a drop code
    "DR-0911234142", // a drop code with digits
    "0912 345 678", // the example in claim.phoneInvalid's copy
  ];

  for (const number of FULL) {
    test(`phone: "${number}" fails`, async ({ page }, testInfo) => {
      await page.setContent(html(`<p>Call ${number} today</p>`));
      expect(await failures(page, testInfo)).toEqual(only("phone", number));
    });
  }

  test("phone: the user's own number passes as ownPhone, however it is written; another still fails", async ({
    page,
  }, testInfo) => {
    for (const number of FULL) {
      await page.setContent(html(`<p>We'll call ${number}</p>`));
      expect(await failures(page, testInfo, { ownPhone: "0911234142" }), number).toEqual([]);
    }
    await page.setContent(html(`<p>We'll call +251 911 234 142</p>`));
    expect(await failures(page, testInfo, { ownPhone: "+251911234142" })).toEqual([]);
    expect(await failures(page, testInfo, { ownPhone: "+251911000000" })).toEqual(
      only("phone", "+251 911 234 142"),
    );
  });

  test("phone: a mask, a hash, an alphanumeric run, DR- codes and the copy's example pass", async ({
    page,
  }, testInfo) => {
    await page.setContent(
      html(NOT_A_NUMBER.map((text) => `<p style="overflow-wrap:anywhere">${text}</p>`).join("")),
    );
    expect(await failures(page, testInfo)).toEqual([]);
  });

  test("motion: a running animation passes with motion on", async ({ page }, testInfo) => {
    await page.setContent(html(SPINNER));
    expect(await failures(page, testInfo)).toEqual([]);
  });

  test("viewport: a page that isn't 360 × 800 fails", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.setContent(html(`<p>Hello</p>`));
    expect(await failures(page, testInfo)).toEqual(only("viewport", "400×800"));
  });

  test("page language: a page not in the test's locale fails", async ({ page }, testInfo) => {
    await page.setContent(html(`<p>ሰላም</p>`, "am"));
    expect(await failures(page, testInfo)).toEqual(only("lang", '<html lang="am">, not en'));
  });

  test("Amharic without reduced motion fails", async ({ page }, testInfo) => {
    await page.setContent(html(`<p>ሰላም</p>`, "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(only("motionSetup"));
  });
});

/** An infinite spin, a transform transition and a colour fade, each running when checkScreen() looks. */
const SPINNER =
  `<style>@keyframes spin{to{transform:rotate(360deg)}} .spin{animation:spin 1s linear infinite;width:10px;height:10px}</style>` +
  `<div class="spin"></div>`;
const transitions = (property: "transform" | "background-color") =>
  `<div id="t" style="width:10px;height:10px;background:white;transition:${property} 60s linear"></div>` +
  `<script>{ const t = document.getElementById("t"); getComputedStyle(t).${property === "transform" ? "transform" : "backgroundColor"};` +
  `t.style.${property === "transform" ? "transform = 'translateX(100px)'" : "background = 'black'"} }</script>`;

test.describe("am (reduced motion)", () => {
  test.use(screenUse("am"));

  test("a clean Amharic page passes", async ({ page }, testInfo) => {
    await page.setContent(
      html(
        `<p style="font-size:15px;line-height:23px">ሰላም፣ እንኳን ደህና መጡ</p><button>እሺ</button>`,
        "am",
      ),
    );
    expect(await failures(page, testInfo, { locale: "am" })).toEqual([]);
    expect(existsSync(testInfo.outputPath("fixture-am.png"))).toBe(true);
  });

  test("Amharic under 13 px fails", async ({ page }, testInfo) => {
    await page.setContent(html(`<p style="font-size:12px;line-height:20px">ሰላም</p>`, "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(
      only("amharicSize", '"ሰላም" is 12px'),
    );
  });

  test("Amharic line-height under 1.5 fails at any size; digits and Latin words aren't held to it", async ({
    page,
  }, testInfo) => {
    await page.setContent(html(`<p style="font-size:20px;line-height:24px">ሰላም</p>`, "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(
      only("amharicLineHeight", '"ሰላም" is 20px/24px'),
    );

    await page.setContent(
      html(
        `<p style="font-size:56px;line-height:56px">00:12</p><p style="font-size:12px">DROP</p>`,
        "am",
      ),
    );
    expect(await failures(page, testInfo, { locale: "am" })).toEqual([]);
  });

  test("visually hidden Amharic text isn't held to the size rules", async ({ page }, testInfo) => {
    const label = (hidden: boolean) =>
      `<span style="font-size:56px;line-height:56px;${hidden ? "position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap" : ""}">የቀረው ጊዜ</span>`;
    await page.setContent(html(label(true), "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual([]);

    await page.setContent(html(label(false), "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(
      only("amharicLineHeight", "56px/56px"),
    );
  });

  test("motion: a running animation fails under reduced motion", async ({ page }, testInfo) => {
    await page.setContent(html(SPINNER, "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(
      only("motion", 'spin on <div class="spin">'),
    );
  });

  test("motion: inside [data-essential-motion] it passes", async ({ page }, testInfo) => {
    await page.setContent(html(`<div data-essential-motion>${SPINNER}</div>`, "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual([]);
  });

  test("motion: a transform transition fails, a colour fade passes", async ({ page }, testInfo) => {
    await page.setContent(html(transitions("transform"), "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(
      only("motion", 'transform on <div id="t"'),
    );

    await page.setContent(html(transitions("background-color"), "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual([]);
  });

  test("V1: a heading in a listed V1 utility passes; the same pair without it fails; V2's pair inside it is checked", async ({
    page,
  }, testInfo) => {
    // The apps' Tailwind isn't loaded here: the fixture gives each element the pair its utility would.
    await page.setContent(
      html(
        `<h2 class="text-title" style="font-size:18px;line-height:24px">ርዕስ</h2>` +
          `<h2 class="text-display" style="font-size:26px;line-height:34px">ማሳያ</h2>`,
        "am",
      ),
    );
    expect(await failures(page, testInfo, { locale: "am" })).toEqual([]);

    await page.setContent(html(`<h2 style="font-size:18px;line-height:24px">ርዕስ</h2>`, "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(
      only("amharicLineHeight", '"ርዕስ" is 18px/24px'),
    );

    // Inside a V1 Title, only Title's own pair is let off: another size, or another line-height, is checked.
    for (const [size, line] of [
      [26, 34], // V1 Display's pair, but not in .text-display
      [20, 24], // Title's line-height at another size
      [18, 26], // Title's size at another line-height
    ]) {
      await page.setContent(
        html(
          `<div class="text-title" style="font-size:18px;line-height:24px"><span style="font-size:${size}px;line-height:${line}px">ማሳያ</span></div>`,
          "am",
        ),
      );
      expect(await failures(page, testInfo, { locale: "am" })).toEqual(
        only("amharicLineHeight", `"ማሳያ" is ${size}px/${line}px`),
      );
    }
  });

  test("V1: the mock demo tab passes the target rule; another label, or the label outside the panel, fails (F20e)", async ({
    page,
  }, testInfo) => {
    const tab = (label: string) =>
      `<button type="button" aria-label="${label}" style="position:fixed;top:96px;right:0;width:16px;height:64px;min-width:0;min-height:0;padding:0;border:0"><span aria-hidden="true">DEMO</span></button>`;
    await page.setContent(
      html(`<div data-drop-demo="x">${tab("Live room demo (mock mode)")}</div>`),
    );
    expect(await failures(page, testInfo, { locale: "en" })).toEqual([]);

    // Another control of the panel (its name keeps the visible "DEMO", as axe's label-in-name rule asks).
    await page.setContent(html(`<div data-drop-demo="x">${tab("Demo settings")}</div>`));
    expect(await failures(page, testInfo, { locale: "en" })).toEqual(
      only("target", 'aria-label="Demo settings"'),
    );

    // Outside the panel's root, or not its direct child: the same label is checked.
    for (const body of [
      `<div>${tab("Live room demo (mock mode)")}</div>`,
      `<div data-drop-demo="x"><div>${tab("Live room demo (mock mode)")}</div></div>`,
    ]) {
      await page.setContent(html(body));
      expect(await failures(page, testInfo, { locale: "en" })).toEqual(
        only("target", 'aria-label="Live room demo (mock mode)"'),
      );
    }
  });
});

plain(
  "V1_EXEMPT is pinned: each entry added on purpose, with its reason (F36 deletes the list)",
  () => {
    expect(
      V1_EXEMPT.map(({ rule, selector, fontSize, lineHeight }) => ({
        rule,
        selector,
        fontSize,
        lineHeight,
      })),
    ).toEqual([
      { rule: "amharic-line-height", selector: ".text-display", fontSize: 26, lineHeight: 34 },
      { rule: "amharic-line-height", selector: ".text-title", fontSize: 18, lineHeight: 24 },
      {
        rule: "target",
        selector: '[data-drop-demo] > button[aria-label="Live room demo (mock mode)"]',
        fontSize: undefined,
        lineHeight: undefined,
      },
    ]);
    for (const entry of V1_EXEMPT) {
      expect(entry.why).toMatch(/V1.*F(23|28|36)/);
      // A V1-only utility, which packages/ui/src/tokens.test.ts keeps out of every V2 file: the class is V1 code. Or
      // a target on the mock build's demo panel's own control (`[data-drop-demo] > …`, lib/live-demo), which no live
      // build renders (F20e).
      const demoTarget =
        entry.rule === "target" && entry.selector.startsWith("[data-drop-demo] > ");
      if (!demoTarget) expect(entry.selector).toMatch(/\.text-(title|display|body)\b/);
    }
  },
);

plain("a page not from e2e/fixtures.ts is refused", async ({ page }, testInfo) => {
  await page.setContent(html(`<p>Hello</p>`));
  await plain
    .expect(
      checkScreen(page, testInfo, { name: "fixture", locale: "en", dir: testInfo.outputPath() }),
    )
    .rejects.toThrow("import { test, expect } from './fixtures'");
});

test.describe("the owner's best-practice axe rules (F24b): V2 routes and the shell only", () => {
  test("the four rules, and which routes are V2", () => {
    expect([...BEST_PRACTICE]).toEqual([
      "aria-dialog-name",
      "empty-heading",
      "heading-order",
      "landmark-unique",
    ]);
    expect(isV2Route("http://drop.test/drops/")).toBe(true);
    expect(isV2Route("http://drop.test/me/wallet/")).toBe(true);
    expect(isV2Route("http://drop.test/")).toBe(false); // V1 Home until F26
    expect(isV2Route("http://drop.test/settings/")).toBe(false);
    expect(isV2Route("about:blank")).toBe(false);
  });

  test("an empty heading in the shell's chrome fails, on a V1 page too", async ({
    page,
  }, testInfo) => {
    await page.setContent(html(`<div data-shell="header"><h2></h2></div>`));
    expect(await failures(page, testInfo)).toEqual(only("bestPractice", "empty-heading"));
  });

  test("the same in a V1 screen's own content passes (V1 exempt until F36)", async ({
    page,
  }, testInfo) => {
    await page.setContent(html(`<h2></h2><div data-shell="nav"><p>Nav</p></div>`));
    expect(await failures(page, testInfo)).toEqual([]);
  });

  test("on a V2 route the whole page is checked", async ({ page }, testInfo) => {
    await page.route("http://drop.test/drops/", (route) =>
      route.fulfill({ contentType: "text/html", body: html(`<h2></h2>`) }),
    );
    await page.goto("http://drop.test/drops/");
    expect(await failures(page, testInfo)).toEqual(only("bestPractice", "empty-heading"));
  });
});
