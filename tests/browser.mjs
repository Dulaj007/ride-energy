// Uses the finished site in a real Chrome, the way a visitor does.
//   npm run build && npm run test:browser
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { after, afterEach, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const port = Number(process.env.PORT ?? 4173);
const site = `http://localhost:${port}/`;
// The machines of the pipeline have no graphics card.
const args = process.env.CI ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] : ["--ignore-gpu-blocklist"];
// What Chrome and three.js say about that, it is not about the site.
const NO_GRAPHICS_CARD = /GPU stall|swiftshader|KHR_parallel_shader_compile/i;
const NAMES = ["Classic", "Red Berry", "Sugar Free", "Glow Apple"];

let server;
let browser;
const open = [];

before(async () => {
  server = spawn(process.execPath, [fileURLToPath(new URL("../scripts/serve.mjs", import.meta.url))], { env: { ...process.env, PORT: String(port) }, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("exit", () => reject(new Error("The preview server did not start")));
  });
  browser = await chromium.launch({ channel: "chrome", args });
});

after(async () => {
  await browser?.close();
  server?.kill();
});

// One 3D page at a time, also after a test that failed: two of them can be too much for a small computer.
afterEach(() => Promise.all(open.splice(0).map((context) => context.close())));

/** Opens the site and collects everything that goes wrong on the way. */
async function visit({ path = "", from = browser, prepare, ...options } = {}) {
  const context = await from.newContext({ viewport: { width: 900, height: 600 }, ...options });
  open.push(context);
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && !NO_GRAPHICS_CARD.test(message.text()) && problems.push(message.text()));
  page.on("response", (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`));
  await prepare?.(page);
  await page.goto(site + path);
  const ready = () => page.locator('.site[data-ready="true"]').waitFor({ timeout: 180_000 });
  const chapter = async (i) => {
    try {
      await page.waitForFunction((i) => document.querySelector(".site").dataset.stage === String(i), i, { timeout: 45_000 });
    } catch (error) {
      const state = await page.evaluate(() => `chapter ${document.querySelector(".site").dataset.stage} at ${Math.round(scrollY)} px, focus on ${document.activeElement.outerHTML.slice(0, 80)}`);
      throw new Error(`Waited for chapter ${i}, the page is in ${state}`, { cause: error });
    }
  };
  const isFlat = () => page.locator(".site.flat").count().then(Boolean);
  return { page, problems, ready, chapter, isFlat };
}

/** Everything of the flat version that people need */
async function readable(page) {
  assert.equal(await page.locator(".loader").isVisible(), false, "the loading screen is gone");
  for (const name of NAMES) assert.equal(await page.getByRole("heading", { name: `${name}.` }).isVisible(), true, name);
  assert.equal(await page.locator(".flavour .still").first().isVisible(), true, "every flavour shows its can");
  assert.equal(await page.getByAltText("Four RIDE cans").isVisible(), true);
  assert.equal(await page.getByText("Drag the can").isVisible(), false, "nothing to drag here");
}

describe("the site", { timeout: 900_000 }, () => {
  it("tells its story in 3D, and links work like links", async () => {
    const { page, problems, ready, chapter, isFlat } = await visit({ viewport: { width: 1000, height: 640 } });
    await ready();
    assert.equal(await isFlat(), false);

    await page.locator(".bar").getByRole("link", { name: "The road" }).click();
    await chapter(6);
    assert.equal(new URL(page.url()).hash, "#road");
    assert.equal(await page.evaluate(() => document.activeElement.id), "road", "Tab goes on from there");
    await page.goBack();
    await chapter(0);
    assert.equal(new URL(page.url()).hash, "");

    assert.deepEqual(problems, []);
  });

  it("can be used with the keyboard and with a screen reader", async () => {
    const { page, ready, chapter } = await visit();
    await ready();
    for (const name of [...NAMES, "Crack it open", "around the pearl", "Sri Lanka Cricket", "Pick your RIDE"]) assert.equal(await page.getByRole("heading", { name }).count(), 1, `"${name}" is there for screen readers`);

    await page.locator(".hero .btn").focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Classic", "the names in the line-up come next");
    await chapter(8);
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".lineup .pin")).opacity === "1");

    // From the end of the page back to the menu: it has to come out from under the lower sections.
    await page.locator(".foot a").last().focus();
    await page.keyboard.press("Shift+Tab");
    await page.locator(".bar .brand").focus();
    await page.waitForFunction(() => {
      const link = document.activeElement, box = link.getBoundingClientRect();
      return link.closest(".bar") && getComputedStyle(link.closest(".bar")).opacity === "1" && link.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
  });

  it("fits on a phone, for people who want less motion", async () => {
    const { page, problems, ready, isFlat } = await visit({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
    await ready();
    assert.equal(await isFlat(), false);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "nothing sticks out to the side");
    await page.getByText("Who makes RIDE?").tap();
    assert.equal(await page.getByText("part of Cargills (Ceylon) PLC").isVisible(), true);
    assert.deepEqual(problems, []);
  });

  it("shows pictures where 3D is not available", async () => {
    const plain = await chromium.launch({ channel: "chrome", args: ["--disable-3d-apis"] });
    try {
      const { page, ready, isFlat } = await visit({ from: plain });
      await ready();
      assert.equal(await isFlat(), true);
      await readable(page);
      await page.getByRole("link", { name: "See the flavours" }).click();
      assert.equal(new URL(page.url()).hash, "#classic");
    } finally {
      await plain.close();
    }
  });

  it("shows pictures when a label does not arrive", async () => {
    const { page, ready, isFlat } = await visit({ prepare: (page) => page.route(/tex\/red-/, (route) => route.abort()) });
    await ready();
    assert.equal(await isFlat(), true);
    await readable(page);
  });

  it("gives people with a mouse a drop of RIDE instead of the arrow", async () => {
    // Without the 3D scene, because software that draws it is so slow that the arrow stays.
    const plain = await chromium.launch({ channel: "chrome", args: ["--disable-3d-apis"] });
    try {
      const { page, ready } = await visit({ from: plain, viewport: { width: 1200, height: 760 } });
      await ready();
      const held = (page) => page.evaluate(() => document.documentElement.hasAttribute("data-pointer"));
      const liquid = () => page.evaluate(() => document.querySelector(".pointer").style.getPropertyValue("--liquid"));
      assert.equal(await held(page), false, "the arrow stays until the mouse moves");
      await page.mouse.move(500, 200);
      await page.mouse.move(520, 220);
      assert.equal(await held(page), true);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("main")).cursor), "none");
      const { x, y } = await page.evaluate(() => document.querySelector(".hand").getBoundingClientRect());
      assert.deepEqual([x, y], [520, 220], "the middle of the drop is where people click");
      const blue = await liquid();

      await page.locator(".cols a").nth(1).hover();
      assert.equal(await page.locator(".pointer[data-over]").count(), 1, "a ring shows what can be clicked");
      assert.notEqual(await liquid(), blue, "it is the drink of the can under it");

      const touch = await visit({ from: plain, viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
      await touch.ready();
      await touch.page.touchscreen.tap(200, 300);
      assert.equal(await held(touch.page), false);
    } finally {
      await plain.close();
    }
  });

  it("has an icon for every browser and home screen", async () => {
    const { page, problems } = await visit({ javaScriptEnabled: false });
    const links = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').evaluateAll((all) => all.map(({ rel, href }) => ({ rel, href })));
    assert.deepEqual(links.map(({ rel }) => rel).sort(), ["apple-touch-icon", "icon", "icon", "manifest"]);
    for (const { href } of links) assert.equal((await fetch(href)).status, 200, href);

    const { href } = links.find(({ rel }) => rel === "manifest");
    const manifest = await (await fetch(href)).json();
    assert.equal((await fetch(new URL(manifest.start_url, href))).status, 200);
    for (const { src, sizes } of manifest.icons) {
      const file = Buffer.from(await (await fetch(new URL(src, href))).arrayBuffer());
      // Width and height stand at the start of every PNG file.
      assert.equal(`${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`, sizes, src);
    }
    assert.deepEqual(problems, []);
  });

  it("can be read without JavaScript", async () => {
    const { page } = await visit({ javaScriptEnabled: false });
    await readable(page);
  });
});
