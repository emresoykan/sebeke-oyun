// Verify a served Pages build, including deep links and device-local round trips.
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
import { xlsx } from "../src/core/workbook.js";
import { columns } from "./portfolio.js";
import { unzipSync } from "fflate";
const base = process.argv[2] || "http://127.0.0.1:4181/sebeke-oyun/";
const out = resolve(process.argv[3] || "../executive-qa/release");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
try {
  for (const [width, height, lang] of [
    [390, 844, "tr"],
    [1440, 930, "en"],
    [320, 640, "tr"],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: width < 500,
      hasTouch: width < 500,
      locale: lang,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(24000);
    const go = (k) =>
      p
        .locator('[data-go="' + k + '"]')
        .first()
        .click();
    const act = (k) =>
      p
        .locator('[data-act="' + k + '"]')
        .first()
        .click();
    const shot = async (name, fullPage = true) => {
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({ path: resolve(out, name + "-" + width + ".png"), fullPage });
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width, name);
      assert.deepEqual(errors, []);
    };
    const file = async (fn) => {
      const [dl] = await Promise.all([p.waitForEvent("download"), fn()]);
      const path = resolve(out, width + "-" + dl.suggestedFilename());
      await dl.saveAs(path);
      return readFileSync(path);
    };
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.isNavigationRequest()) errors.push(r.url());
    });
    await p.goto(base + "investment/?lang=" + lang + "#field");
    await p.waitForSelector("#comparison h2");
    await shot("field");
    assert.match(await p.innerText("#comparison"), /2[.,]460/);
    assert.match(await p.innerText("#comparison"), /3[.,]002/);
    await p.click('[data-wind="2014"]');
    assert.match(await p.innerText("#comparison"), /93[.,]493/);
    await p.click('[data-wind="reset"]');
    await p.locator('[data-field="debt"]').fill("500000");
    assert.equal(await p.locator(".warn").count(), 0);
    await go("info");
    await go("close");
    await go("capital");
    await p.click('[data-cap="2"]');
    await p.click('[data-cap="overrun"]');
    await p.click('[data-cap="delay"]');
    await shot("capital");
    assert.equal(await p.locator(".comparebars button").count(), 4);
    if (width !== 320) {
      const book = unzipSync(await file(() => p.click('[data-cap="excel"]')));
      assert(book["xl/worksheets/sheet4.xml"]);
    }
    await go("case");
    await go("board");
    await p.click('[data-move="2"]');
    await shot("board");
    for (let i = 1; i < 10; i++) await p.click('[data-move="1"]');
    assert.equal(await p.locator(".turns .past").count(), 10);
    await go("fleet");
    await shot("home", false);
    if (width === 390) {
      const tpl = await file(() => act("xtpl"));
      const put = (data) =>
        p.setInputFiles("#fleetFile", {
          name: "input.xlsx",
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          buffer: Buffer.from(data),
        });
      await put(tpl);
      await p.waitForSelector("#stats");
      assert.equal(await p.locator(".asset").count(), 3);
      await act("wipe");
      await put(xlsx([{ n: "Assets", r: [columns, ["TEST-124", 10, 16400, 50, 81, 75, 280000, 690000]] }]));
      await act("row-0");
      await act("edit-0");
      await p.locator("details").last().locator("summary").click();
      await p.fill("[name=floating]", "4000000");
      await p.fill("[name=fx]", "70");
      await p.fill("[name=schedule]", "690000;0;0;0;0;0;0;0;0;0;0;0");
      await p.selectOption("[name=contract]", "fixed");
      await p.click("#assetForm [type=submit]");
      await p.click("details.imports > summary >> nth=0");
      await act("credit");
      await shot("credit");
      const snap = await file(() => act("snapshot"));
      assert.equal(JSON.parse(snap).projects[0].fx, 70);
      const report = unzipSync(await file(() => act("book")));
      assert.match(new TextDecoder().decode(report["xl/worksheets/sheet5.xml"]), /TEST-124/);
      await p.reload();
      await p.setInputFiles("#restore", { name: "local.json", mimeType: "application/json", buffer: snap });
      await p.waitForSelector(".asset");
      assert.match(await p.innerText(".asset"), /TEST-124/);
      assert.equal(await p.inputValue('[data-shock="rate"]'), "300");
      assert.equal(await p.evaluate(() => localStorage.length + sessionStorage.length), 0);
      assert(!p.url().includes("TEST-124"));
      await act("wipe");
      await p.fill("[name=project]", "W-1");
      await p.fill("[name=mw_ac]", "10");
      await p.fill("[name=cash_costs]", "20000");
      await p.setInputFiles("#hours", {
        name: "wind.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(
          "timestamp,available_mwh,market_price\n" +
            Array.from({ length: 35040 }, (_, i) =>
              [
                new Date(Date.UTC(2025, 0, 1, 0, i * 15)).toISOString().slice(0, 16),
                i % 2 ? 1 : 2,
                62,
              ].join(","),
            ).join("\n"),
        ),
      });
      await p.fill("[name=grid]", "6");
      await p.click("#assetForm [type=submit]");
      await p.waitForSelector(".asset .decision");
      await shot("intervals");
    }
    assert.deepEqual(errors, []);
    console.log("PASS", width, lang);
    await p.close();
  }
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
  await p.route(/^https:/, (r) => r.abort());
  await p.goto(base + "play.html?lang=tr");
  const a = p.locator(".launch .investment-link");
  await a.waitFor({ timeout: 60000 });
  await p.screenshot({ path: resolve(out, "launch.png") });
  assert.equal(await a.evaluate((el) => el.href), base + "?lang=tr");
  const [tab] = await Promise.all([p.waitForEvent("popup"), a.click()]);
  // The investment link now opens Finance directly, with the simulator in the main navigation.
  await tab.waitForSelector("nav [data-act=plants]");
  await tab.waitForSelector("#portfolio");
  assert.equal(new URL(tab.url()).hash, "#portfolio");
  assert.equal(await tab.locator("#world").count(), 0);
  assert.equal(await tab.getAttribute("html", "lang"), "tr");
  await p.close();
  console.log("PASS launch");
} finally {
  await browser.close();
}
