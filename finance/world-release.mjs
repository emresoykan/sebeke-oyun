import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { strFromU8, unzipSync } from "fflate";
const base = process.argv[2] || "http://localhost:4188/sebeke-oyun/";
const out = resolve(process.argv[3] || "../world-qa/release");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
async function run(width, lang) {
  const t = lang === "tr";
  const p = await browser.newPage({
    viewport: { width, height: 900 },
    isMobile: width < 600,
    hasTouch: width < 600,
  });
  const errors = [];
  p.setDefaultTimeout(30000);
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(base) || ["fetch", "xhr", "ping"].includes(r.resourceType()))
      errors.push(r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const click = (key) => p.locator(`[data-w="${key}"]:visible`).first().click();
  const act = (key) => p.locator(`[data-act="${key}"]:visible`).last().click();
  const read = (s) => p.locator(s).first().innerText();
  const snap = async (name) => {
    const over = await p.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll("dialog[open]")].some(
        (n) => n.scrollWidth > n.clientWidth + 1,
      ),
    );
    assert.equal(over, false, name);
    await p.screenshot({ path: resolve(out, `${width}-${name}.png`) });
  };
  const download = async (trigger, file) => {
    const [d] = await Promise.all([p.waitForEvent("download"), trigger()]);
    const path = resolve(out, width + "-" + file);
    await d.saveAs(path);
    return path;
  };
  try {
    await p.goto(base + "?lang=" + lang + "#professional");
    await p.waitForSelector("#world .sphere");
    await p.evaluate(async () => {
      await document.fonts.ready;
      await document.querySelector(".sphere").decode();
    });
    await snap("world");
    await p.click('[data-zoom="1"]');
    await p.click('[data-zoom="0"]');
    await p.selectOption("#market", "10");
    await click("mode:career");
    await snap("career");
    await click("start");
    await p.fill("#launch input[name=company]", "Aurora Renewables");
    await p.click("#launch button");
    await p.waitForSelector("#district");
    await click("package:growth");
    assert.equal(await p.inputValue("[name=term]"), "15");
    await click("package:safe");
    assert.equal(await p.inputValue("[name=term]"), "10");
    await p.fill("[name=term]", "12");
    if (width !== 320) {
      await click("tool:clear");
      for (const i of [46, 47, 38, 29, 20]) await p.click(`[data-cell="${i}"]`);
      await click("tool:line");
      for (const i of [17, 26, 25, 24, 23, 22, 21, 20]) await p.click(`[data-cell="${i}"]`);
      await click("tool:houses");
      await p.click('[data-cell="30"]');
    }
    await snap("build");
    await p.click("#buildForm button[type=submit]");
    await p.waitForSelector("#sheet:not([open])", { state: "attached" });
    assert.match(await read("h1"), /Aurora/);
    assert.match(await read(".sites"), /Madrid/);
    const original = await read(".dashboard");
    await click("mode:professional");
    assert.equal(await read(".dashboard"), original);
    await click("projection");
    assert.equal(await p.locator("#years tbody tr").count(), 25);
    const old = await read("#years .duo");
    await p.fill('[name="growth"]', "4");
    assert.notEqual(await read("#years .duo"), old);
    const x = await download(() => click("export"), "25y.xlsx");
    assert.match(strFromU8(unzipSync(readFileSync(x))["xl/worksheets/sheet1.xml"]), /A26/);
    await p.click("#trajectory button.primary");
    await click("mode:career");
    await click("year");
    await click("settle");
    await act("close");
    assert.notEqual(await read(".dashboard"), original);
    await click("mode:ceo");
    await click("crisis");
    await snap("ceo");
    await click("decide:1");
    await act("close");
    const metrics = await read(".dashboard");
    await click("mode:professional");
    assert.equal(await read(".dashboard"), metrics);
    await click("timeline");
    assert.equal(await p.locator("tbody tr").count(), 2);
    await act("close");
    const session = await download(() => act("save"), "two-years.json");
    const state = JSON.parse(readFileSync(session));
    assert.equal(state.world.years.length, 2);
    assert.equal(state.assets[0].term, 10);
    assert.equal(state.assets[0].plan.houses.length, 1);
    await act("portfolio");
    await act("detail-0");
    await p.waitForSelector(".gridSummary");
    await act("close");
    await act("options");
    await p.fill('[name="cover"]', "95");
    await p.fill('[name="offer"]', "80");
    await act("execute-ppa");
    await p.waitForSelector("#portfolio");
    await act("options");
    assert.equal(await p.inputValue('[name="cover"]'), "95");
    await act("execute-0");
    await p.waitForSelector("#portfolio");
    await act("manage");
    await p.setInputFiles("#restore", session);
    await p.waitForSelector("#portfolio");
    await act("world");
    assert.equal(await read(".dashboard"), metrics);
    await click("mode:ceo");
    await click("weekly");
    for (const n of [1, 2, 0]) await click("match:" + n);
    const png = readFileSync(await download(() => click("card"), "score.png"));
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 628);
    const invite = await p.inputValue("#invite");
    assert.doesNotMatch(invite, /Aurora|Madrid/);
    assert.match(invite, /match=\d+\.120#ceo/);
    const link = invite.split(" ").at(-1);
    await act("close");
    assert.equal(await read(".dashboard"), metrics);
    await p.goto(link);
    await p.waitForSelector("dialog[open]");
    await p.click("dialog [data-w=weekly]");
    await p.waitForSelector(".crisis");
    await act("close");
    assert.deepEqual(errors, []);
    console.log("PASS", width, lang, "career / pro / CEO / invite / session");
  } catch (e) {
    console.error(
      width,
      p.url(),
      await p.locator("#notice").textContent(),
      await p.locator("#error").allTextContents(),
      errors.slice(0, 3),
    );
    await p.screenshot({ path: resolve(out, "problem.png") });
    throw e;
  } finally {
    await p.close();
  }
}
try {
  for (const [w, l] of [
    [390, "tr"],
    [1440, "en"],
    [320, "en"],
  ])
    await run(w, l);
} finally {
  await browser.close();
}
