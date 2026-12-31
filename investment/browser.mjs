// Offline browser acceptance checks. The runner reads the built file into memory.
// No web server, external URLs, real project inputs, or production site required.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { readFleet, readSeries } from "./portfolio.js";
const source = readFileSync(resolve(process.argv[2] || "dist/investment/index.html"), "utf8");
const out = resolve(process.argv[3] || "dist/investment-checks");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [width, height, locale] of [
    [1440, 900, "en"],
    [390, 844, "tr"],
    [320, 690, "en"],
  ]) {
    const p = await browser.newPage({ locale, viewport: { width, height }, offline: true });
    const errors = [];
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(12000);
    const act = (id) => p.click('[data-act="' + id + '"]');
    const go = (id) =>
      p
        .locator('[data-go="' + id + '"]')
        .first()
        .click();
    const check = async (label) => {
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width, label);
      assert.deepEqual(errors, []);
    };
    const snap = async (label, fullPage = true) => {
      await check(label);
      await p.mouse.move(1, 1);
      await p.screenshot({ path: resolve(out, label + "-" + width + ".png"), fullPage });
    };
    const download = async (fn, name) => {
      const [file] = await Promise.all([p.waitForEvent("download"), fn()]);
      const path = resolve(out, name + ".csv");
      await file.saveAs(path);
      return readFileSync(path, "utf8");
    };
    const fill = async (values) => {
      for (const [field, value] of Object.entries(values))
        await p.fill('[name="' + field + '"]', String(value));
    };
    const slide = async (selector, n) =>
      p.locator(selector).evaluate((el, v) => {
        el.value = v;
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, n);
    const send = () => p.click("#assetForm [type=submit]");
    await p.setContent(source);
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator("html").getAttribute("lang"), locale);
    await snap("start", false);
    await snap("form");
    await go("info");
    assert(await p.locator("dialog").isVisible());
    await go("close");
    await act("sample");
    await snap("portfolio");
    const currencyAmount = locale === "en" ? "239,138" : "239.138";
    assert.match(await p.locator(".callout").innerText(), new RegExp(currencyAmount));
    assert.equal(await p.locator(".asset.risk").count(), 1);
    assert.equal(await p.locator(".heat button").count(), 25);
    if (width === 1440)
      await p.pdf({ path: resolve(out, "example.pdf"), format: "A4", printBackground: true });
    await act("cell-24");
    assert.equal(await p.locator('[data-shock="output"]').inputValue(), "-20");
    assert.equal(await p.locator(".asset.risk").count(), 2);
    await act("base");
    assert.equal(await p.locator(".asset.risk").count(), 0);
    await act("bear");
    await act("down");
    await act("row-1");
    await check("detail");
    await act("edit-1");
    await check("edit");
    await act("cancel");
    await act("empty");
    await p.selectOption("#currency", "EUR");
    await fill({
      project: "North <i>demo</i>",
      mw_ac: 10,
      net_mwh: 16000,
      ppa_pct: 100,
      ppa_price: 60,
      cash_costs: 120000,
      debt_service: 350000,
    });
    assert(await p.locator('[name="merchant_price"]').isDisabled());
    await send();
    await check("single asset");
    assert.equal(await p.locator(".asset i").count(), 0);
    assert.match(await p.locator(".asset").innerText(), /North <i>demo<\/i>/);
    await go("lang");
    await act("edit-0");
    await fill({ ppa_pct: "40,5", merchant_price: "40,5" });
    await send();
    await go("lang");
    await act("edit-0");
    assert.equal(await p.locator('[name="ppa_price"]').inputValue(), "60");
    await act("cancel");
    await act("add");
    await fill({
      project: "North <i>demo</i>",
      mw_ac: 5,
      net_mwh: 2000,
      merchant_price: 35,
      cash_costs: 10000,
    });
    await send();
    assert(await p.locator("#err").isVisible());
    await act("cancel");
    await act("wipe");
    await p.selectOption("#currency", "USD");
    if (width === 1440) {
      const doc = await download(() => act("tpl"), "portfolio-template");
      assert.equal(readFleet(doc).length, 3);
      const upload = (id, data) =>
        p.setInputFiles(id, { name: "example.csv", mimeType: "text/csv", buffer: Buffer.from(data) });
      await upload("#fleetFile", "project,fake\nbad,12");
      await p.locator("#err").waitFor();
      await upload("#fleetFile", doc);
      await p.locator(".asset").first().waitFor();
      assert.equal(await p.locator(".asset").count(), 3);
      assert.equal(await download(() => act("save"), "inputs"), doc);
      await act("add");
      await p.click("details summary");
      const hours = await download(() => act("ht"), "hourly-template");
      assert.equal(readSeries(hours).n, 8760);
      await fill({ project: "Hourly", mw_ac: 10, cash_costs: 350000, debt_service: 0 });
      await upload("#hours", hours);
      await fill({ grid: 5 });
      await send();
      await check("mixed portfolio");
      await slide('[data-shock="limit"]', -50);
      assert.equal(await p.locator(".asset").count(), 4);
      const results = await download(() => act("export"), "scenario");
      const [header, ...rows] = results
        .trim()
        .split(/\r?\n/)
        .map((l) => l.replaceAll('"', "").split(","));
      assert.equal(rows.length, 4);
      assert.equal(rows[0][header.indexOf("stress_spill")], "");
      assert(+rows[3][header.indexOf("stress_spill")] > +rows[3][header.indexOf("base_spill")]);
      await act("edit-3");
      await act("detach");
      await act("cancel");
      await act("remove-3");
      assert.equal(await p.locator(".asset").count(), 3);
      await act("wipe");
    }
    await go("case");
    await snap("challenge");
    await p.click('[data-bid="0"]');
    await check("second");
    await p.click('[data-bid="1"]');
    await snap("result");
    if (width === 1440) {
      assert.match(await p.locator("#dynamic .callout").innerText(), /299,151/);
      await slide("#grid", 3);
      await slide("#peak", 0);
      await p.waitForSelector("#app:not([aria-busy])");
      assert.match(await p.locator("#dynamic .callout").innerText(), /negative/);
      await go("reset");
      assert.equal(
        (await download(() => go("hourly"), "challenge-hours")).trim().split("\n").length,
        8761,
      );
      assert.equal((await download(() => go("cash"), "challenge-finance")).trim().split("\n").length, 27);
    }
    await go("again");
    await go("fleet");
    assert.equal(await p.locator('[name="project"]').inputValue(), "");
    await check("finish");
    await p.close();
    console.log("OK", width, locale, "offline, no requests");
  }
} finally {
  await browser.close();
}
