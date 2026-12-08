import { existsSync } from "node:fs";
import { test as plain, type Page, type TestInfo } from "@playwright/test";
import { BEST_PRACTICE, RULES, checkScreen, type CheckScreenOptions } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { portsFor } from "../scripts/ports.mjs";
import type { Locale } from "./routes";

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

  test("cut-off text: a label its box cuts, an ellipsis and a line clamp fail; text that fits, scrolls or is fixed passes (F39)", async ({
    page,
  }, testInfo) => {
    const LONG = "A label much longer than the box it sits in";
    for (const [style, why] of [
      ["width:100px;overflow:hidden;white-space:nowrap", "cut"],
      ["width:100px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis", "ellipsis"],
      [
        "width:120px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden",
        "clamp",
      ],
      ["width:100px;height:24px;overflow-y:clip", "clipped below"],
    ]) {
      await page.setContent(html(`<p style="${style}">${LONG}</p>`));
      expect(await failures(page, testInfo), why).toEqual(only("cutoff", `"${LONG.slice(0, 40)}"`));
    }
    // Positioned text is cut when the clip reaches it (F42, F39 review Q4): an absolute one in a positioned clip, a
    // fixed one held by a transformed box inside the clip; nested clips report it once.
    for (const [body, why] of [
      [
        `<div style="position:relative;overflow:hidden;width:100px;height:30px"><p style="position:absolute;top:0;left:0;margin:0;white-space:nowrap">${LONG}</p></div>`,
        "absolute in a positioned clip",
      ],
      [
        `<div style="overflow:hidden;width:100px;height:30px"><div style="transform:translateX(0)"><p style="position:fixed;top:0;left:0;margin:0;white-space:nowrap">${LONG}</p></div></div>`,
        "fixed under a transform inside the clip",
      ],
      [
        `<div style="overflow:hidden;width:100px;height:30px"><div style="translate:0 0"><p style="position:fixed;top:0;left:0;margin:0;white-space:nowrap">${LONG}</p></div></div>`,
        "fixed under Tailwind's separate translate inside the clip",
      ],
      [
        `<div style="overflow:hidden;width:100px;height:30px"><div style="rotate:0deg"><p style="position:fixed;top:0;left:0;margin:0;white-space:nowrap">${LONG}</p></div></div>`,
        "fixed under Tailwind's separate rotate inside the clip",
      ],
      [
        `<div style="overflow:hidden;width:100px;height:30px"><div style="scale:1"><p style="position:fixed;top:0;left:0;margin:0;white-space:nowrap">${LONG}</p></div></div>`,
        "fixed under Tailwind's separate scale inside the clip",
      ],
      [
        `<div style="overflow:hidden;width:100px;height:30px"><div style="backdrop-filter:blur(1px)"><p style="position:fixed;top:0;left:0;margin:0;white-space:nowrap">${LONG}</p></div></div>`,
        "fixed under a backdrop filter inside the clip",
      ],
      [
        `<div style="overflow:hidden;width:120px"><div style="overflow:hidden;width:100px"><p style="white-space:nowrap">${LONG}</p></div></div>`,
        "nested clips: once",
      ],
      // A clip under a scale (F93's desktop hero stage) still cuts what overflows it.
      [
        `<div style="width:120px;transform:scale(1.65);transform-origin:0 0"><p style="width:100px;overflow:hidden;white-space:nowrap;margin:0">${LONG}</p></div>`,
        "a scaled clip",
      ],
    ]) {
      await page.setContent(html(body));
      expect(await failures(page, testInfo), why).toEqual(only("cutoff", `"${LONG.slice(0, 40)}"`));
    }
    // Nested clips name the box that cuts the text, the innermost (F12f, quality Q5 on F42 Q4).
    await page.setContent(
      html(
        `<div style="overflow:hidden;width:120px"><div data-inner style="overflow:hidden;width:100px"><p style="white-space:nowrap">${LONG}</p></div></div>`,
      ),
    );
    expect(await failures(page, testInfo), "nested clips: the inner one named").toEqual(
      only("cutoff", '" in <div data-inner'),
    );
    // A scroller is the text's to scroll, but the scroller itself can be cut.
    await page.setContent(
      html(
        `<div style="overflow:hidden;width:100px;height:80px"><div tabindex="0" role="region" aria-label="Scroller" style="overflow-x:auto;width:300px;min-height:48px"><p>Fits</p></div></div>`,
      ),
    );
    expect(await failures(page, testInfo), "a scroller wider than its clip").toEqual(
      only("cutoff", 'aria-label="Scroller"'),
    );
    for (const [body, why] of [
      [`<p style="width:340px;overflow:hidden;white-space:nowrap">Fits</p>`, "fits"],
      [
        `<div style="overflow:hidden;width:200px"><div tabindex="0" role="region" aria-label="Scroller" style="overflow-x:auto;min-height:48px"><p style="white-space:nowrap;width:400px">${LONG}</p></div></div>`,
        "in a scroller",
      ],
      [
        `<div style="overflow:hidden;width:100px;height:30px"><p style="position:fixed;top:300px;left:0;white-space:nowrap">${LONG}</p></div>`,
        "fixed",
      ],
      // An absolute text in a clip that isn't positioned: positioned by a box outside the clip, which doesn't reach it.
      [
        `<div style="overflow:hidden;width:100px;height:30px"><p style="position:absolute;top:300px;left:0;white-space:nowrap">${LONG}</p></div>`,
        "absolute, held outside the clip",
      ],
      // A fixed text whose holder (a transform) is above the clip: the clip doesn't reach it.
      [
        `<div style="transform:translateX(0)"><div style="overflow:hidden;width:100px;height:30px"><p style="position:fixed;top:300px;left:0;white-space:nowrap">${LONG}</p></div></div>`,
        "fixed, held above the clip",
      ],
      // An absolute text held by an absolute box inside the clip, itself held outside it: out of reach too.
      [
        `<div style="overflow:hidden;width:100px;height:30px"><div style="position:absolute;top:300px;left:0"><p style="position:absolute;top:0;left:0;margin:0;white-space:nowrap">${LONG}</p></div></div>`,
        "absolute in an absolute box held outside the clip",
      ],
      // A scroller inside a fixed panel in a clip: the panel takes it out of the clip's reach (review Q2).
      [
        `<div style="overflow:hidden;width:100px;height:30px"><div style="position:fixed;top:300px;left:0;width:300px"><div tabindex="0" role="region" aria-label="Panel list" style="overflow-x:auto;min-height:48px"><p>Fits</p></div></div></div>`,
        "a scroller in a fixed panel",
      ],
      // Text that fits a clip under a scale: its rects are scaled on screen, and so is the clip it's judged against (F93).
      [
        `<div style="width:180px;transform:scale(1.65);transform-origin:0 0"><p style="width:160px;overflow:hidden;white-space:nowrap;margin:0;font:16px/1.5 monospace">Fits in the box</p></div>`,
        "fits a scaled clip",
      ],
      // `overflow` doesn't apply to an inline box: it cuts nothing (the bid log's "Verified · number hidden").
      [
        `<p style="width:340px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Verified · number hidden</span></p>`,
        "an inline box",
      ],
    ]) {
      await page.setContent(html(body));
      expect(await failures(page, testInfo), why).toEqual([]);
    }
  });

  test("labels: a button, a link drawn as one or a nav link over two lines fails; two lines pass; a card link isn't a label (F39)", async ({
    page,
  }, testInfo) => {
    const LONG = "Join this drop for the price shown here";
    for (const [body, why] of [
      [`<button style="width:80px">${LONG}</button>`, "button"],
      [
        `<button style="display:inline-flex;justify-content:center;width:80px;min-height:48px">${LONG}</button>`,
        "the kit's centred button",
      ],
      [
        `<button style="display:flex;flex-direction:column;align-items:center;width:80px;min-height:48px"><span aria-hidden="true">★</span>${LONG}</button>`,
        "an icon over its label",
      ],
      [
        `<label style="display:inline-flex;justify-content:center;width:80px;min-height:48px"><input type="radio" name="c" style="width:1px;height:1px;opacity:0">${LONG}</label>`,
        "a radio chip",
      ],
      [
        `<button style="display:grid;place-items:center;text-align:start;width:80px;min-height:48px">${LONG}</button>`,
        "a grid-centred button",
      ],
      [
        `<a href="/x" style="display:flex;justify-content:center;width:80px;min-height:48px">${LONG}</a>`,
        "a link drawn as a button",
      ],
      [
        `<nav aria-label="Main"><a href="/x" style="display:block;width:70px;min-height:48px">${LONG}</a></nav>`,
        "nav",
      ],
      [
        `<div role="tablist" aria-label="Tabs"><div role="tab" tabindex="0" aria-selected="true" style="width:80px;min-height:48px">${LONG}</div></div>`,
        "tab",
      ],
    ]) {
      await page.setContent(html(body));
      expect(await failures(page, testInfo), why).toEqual(only("labelLines", "lines"));
    }
    // A link in a centred sentence isn't a label, however it wraps (only the touch-target rule speaks of it).
    await page.setContent(
      html(`<p style="text-align:center;width:120px">Read <a href="/x">${LONG}</a> first.</p>`),
    );
    expect(
      (await failures(page, testInfo)).filter((line) => line.startsWith(RULES.labelLines)),
      "a link in a sentence",
    ).toEqual([]);
    // Exactly three lines fail, and say so.
    await page.setContent(html(`<button style="width:200px">Join<br>this<br>drop</button>`));
    expect(await failures(page, testInfo), "three lines").toEqual(
      only("labelLines", "takes 3 lines"),
    );
    for (const [body, why] of [
      [`<button style="width:200px">Join this drop now</button>`, "one line"],
      // Exactly two lines pass: rows from several text nodes on one line count once (the limit is 2, not 1).
      [
        `<button style="width:200px"><span>Join</span> <span>· ETB 10</span><br>now</button>`,
        "two lines",
      ],
      [
        `<a href="/x" style="display:block;width:150px"><h2>Title</h2><p>${LONG}, and it wraps over several lines inside a card.</p></a>`,
        "a card link",
      ],
      // A row that is a button (H2's folded rows, Help's chat card): content from the start, not a centred label.
      [
        `<button style="display:flex;width:200px;min-height:48px;align-items:center"><span><b>Bids #1–4 · Galaxy A17</b><br>Yesterday, 12:08 AM<br>four bids</span></button>`,
        "a row button (flex)",
      ],
      [
        `<button style="display:block;width:200px;min-height:48px;text-align:start"><b>Bids #1–4 · Galaxy A17</b><br>Yesterday, 12:08 AM<br>four bids</button>`,
        "a row button (block)",
      ],
    ]) {
      await page.setContent(html(body));
      expect(await failures(page, testInfo), why).toEqual([]);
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
        `<img alt="Call 0911555142" style="width:10px;height:10px" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`,
      ),
    );
    expect(await failures(page, testInfo)).toEqual(only("phone", "0911555142"));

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
    "+251911555142",
    "251911555142", // telebirr's own form (SMS, receipts)
    "251 911 555 142",
    "+251 911 555 142",
    "+251-911-555-142",
    "0911 555 142",
    "0911555142",
    "911555142",
  ];
  const NOT_A_NUMBER = [
    "+251 9•• ••• 142", // the mask
    "a3f9c2e1b0d4f6a8c7e5b3d1f0a2c4e6b8d0f1a3c5e7b9d2f4a6c8e0b1d3f5a7", // a 64-character hex hash
    "c0ffee0911555142beef", // a 10-digit run inside a longer alphanumeric string
    "seed 09115551428", // eleven digits
    "DR-4P7ZK", // a drop code
    "DR-0911555142", // a drop code with digits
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
      expect(await failures(page, testInfo, { ownPhone: "0911555142" }), number).toEqual([]);
    }
    await page.setContent(html(`<p>We'll call +251 911 555 142</p>`));
    expect(await failures(page, testInfo, { ownPhone: "+251911555142" })).toEqual([]);
    expect(await failures(page, testInfo, { ownPhone: "+251911000000" })).toEqual(
      only("phone", "+251 911 555 142"),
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

  test("Amharic: a button over two lines and a cut-off label fail as in English (F39)", async ({
    page,
  }, testInfo) => {
    const LONG = "ጨረታውን ይቀላቀሉ ዋጋው በአዝራሩ ላይ ተጽፏል";
    await page.setContent(html(`<button style="width:80px">${LONG}</button>`, "am"));
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(only("labelLines", "lines"));
    await page.setContent(
      html(`<p style="width:100px;overflow:hidden;white-space:nowrap">${LONG}</p>`, "am"),
    );
    expect(await failures(page, testInfo, { locale: "am" })).toEqual(
      only("cutoff", `"${LONG.slice(0, 40)}"`),
    );
  });

  test("Amharic line-height: no class lets a pair under 1.5 off (V1's exemptions left with V1, F36)", async ({
    page,
  }, testInfo) => {
    // The apps' Tailwind isn't loaded here: the fixture gives each element the pair V1's utility gave.
    for (const [cls, size, line, text] of [
      ["text-title", 18, 24, "ርዕስ"],
      ["text-display", 26, 34, "ማሳያ"],
    ] as const) {
      await page.setContent(
        html(
          `<h2 class="${cls}" style="font-size:${size}px;line-height:${line}px">${text}</h2>`,
          "am",
        ),
      );
      expect(await failures(page, testInfo, { locale: "am" })).toEqual(
        only("amharicLineHeight", `"${text}" is ${size}px/${line}px`),
      );
    }
  });

  test("the mock demo tab passes the target rule; another label, or the label outside the panel, fails (F20e)", async ({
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

plain("a page not from e2e/fixtures.ts is refused", async ({ page }, testInfo) => {
  await page.setContent(html(`<p>Hello</p>`));
  await plain
    .expect(
      checkScreen(page, testInfo, { name: "fixture", locale: "en", dir: testInfo.outputPath() }),
    )
    .rejects.toThrow("import { test, expect } from './fixtures'");
});

test.describe("the owner's best-practice axe rules (F24b): on every page since V1 left (F36)", () => {
  test("the four rules", () => {
    expect([...BEST_PRACTICE]).toEqual([
      "aria-dialog-name",
      "empty-heading",
      "heading-order",
      "landmark-unique",
    ]);
  });

  test("an empty heading fails in the shell's chrome and in a screen's own content", async ({
    page,
  }, testInfo) => {
    await page.setContent(html(`<div data-shell="header"><h2></h2></div>`));
    expect(await failures(page, testInfo)).toEqual(only("bestPractice", "empty-heading"));
    await page.setContent(html(`<h2></h2><div data-shell="nav"><p>Nav</p></div>`));
    expect(await failures(page, testInfo)).toEqual(only("bestPractice", "empty-heading"));
  });

  test("on any URL, not only a routes.ts row", async ({ page }, testInfo) => {
    await page.route("http://drop.test/settings/", (route) =>
      route.fulfill({ contentType: "text/html", body: html(`<h2></h2>`) }),
    );
    await page.goto("http://drop.test/settings/");
    expect(await failures(page, testInfo)).toEqual(only("bestPractice", "empty-heading"));
  });
});
