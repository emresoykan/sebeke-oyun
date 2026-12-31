// Run against a production build under its actual Pages subpath.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { sites } from "./cases.js";
const base = process.argv[2] || "http://localhost:4186/sebeke-oyun/";
const out = resolve(process.argv[3] || "../fin-qa/release");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const pageErrors = [];
async function test(width, language) {
  const mobile = width < 600;
  const p = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 960 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  const requestLog = [];
  p.setDefaultTimeout(12000);
  p.on("request", (r) => {
    if (
      ["fetch", "xhr", "websocket", "ping", "eventsource"].includes(r.resourceType()) ||
      !r.url().startsWith(base)
    )
      requestLog.push(r.url());
  });
  p.on("pageerror", (e) => pageErrors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") pageErrors.push(m.text());
  });
  const act = (k) => p.locator(`[data-act="${k}"]:visible`).last().click();
  const fill = (k, v) => p.fill(`[name="${k}"]`, String(v));
  const read = (s) => p.locator(s).first().innerText();
  const save = async (k, path) => {
    const [d] = await Promise.all([p.waitForEvent("download"), act(k)]);
    const file = resolve(out, width + "-" + path);
    await d.saveAs(file);
    return file;
  };
  async function layout(view) {
    const overflow = await p.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll("dialog[open]")].some(
        (el) => el.scrollWidth > el.clientWidth + 1,
      ),
    );
    assert.equal(overflow, false, "overflow " + width + " " + view);
    await p.screenshot({
      path: resolve(out, width + "-" + view + ".png"),
      fullPage: !(await p.locator("dialog[open]").count()),
    });
  }
  await p.goto(base + (language === "tr" ? "?lang=tr" : ""));
  assert.ok(await p.locator("#portfolio").count());
  await p.waitForSelector("#portfolio");
  await p.evaluate(() => document.fonts.ready);
  assert.equal(await p.getAttribute("html", "lang"), language);
  assert.equal(await p.locator(".brand img").evaluate((el) => el.naturalWidth > 0), true);
  assert.match(
    await p.getAttribute('meta[http-equiv="Content-Security-Policy"]', "content"),
    /connect-src 'none'/,
  );
  assert.equal((await read(".big")).replace(/\D/g, ""), "233957");
  assert.equal(await p.locator(".breach").count(), 1);
  await layout("home");
  await act("preset-base");
  assert.equal(await read("#o-price"), "0%");
  await act("tile-12");
  assert.equal(await read("#o-output"), "-10%");
  await act("preset-downside");
  await act("detail-1");
  await p.locator("#sheet summary").click();
  assert.equal(await p.locator("tbody tr").count(), 12);
  await layout("project");
  await act("close");
  await act("mask");
  assert.ok(!(await read("#desk")).includes("Bergama"));
  if (width !== 320) {
    const file = await save("memo", language + ".pdf");
    const pdf = readFileSync(file).toString("latin1");
    assert.ok(pdf.startsWith("%PDF-1.4") && pdf.includes("/Count 1") && pdf.includes("%%EOF"));
    const excel = unzipSync(readFileSync(await save("xlsx", "masked.xlsx")));
    const text = strFromU8(excel["xl/worksheets/sheet3.xml"]);
    assert.ok(!text.includes("Bergama") && text.includes("SPV 02"));
  }
  await act("mask");
  await act("options");
  await fill("offer", 75);
  assert.match(await read("#ppaResult"), /78[.,]17/);
  assert.match(await read("#ppaResult"), /270[.,]316/);
  await fill("eligible", 100);
  await fill("newCash", 122500);
  assert.match(await read("#cureResult"), /1[.,]050/);
  await fill("term0", 0);
  assert.ok((await read("#refiResult")).includes("50"));
  await fill("term0", 9);
  await act("lang");
  await p.click("[data-hub=lang-"+(language==="tr"?"en":"tr")+"]");
  assert.equal(await p.inputValue("[name=term0]"), "9");
  await act("lang");
  await p.click("[data-hub=lang-"+language+"]");
  await layout("deals");
  if (width === 1440) {
    const excel = unzipSync(readFileSync(await save("dealsheet", "comparison.xlsx")));
    assert.ok(strFromU8(excel["xl/worksheets/sheet7.xml"]).includes("122500"));
  }
  await act("cases");
  assert.equal(await p.locator(".case").count(), 6);
  await layout("cases");
  for (const site of sites) {
    await act("load-" + site.id);
    assert.ok((await read(".heading")).includes(site.currency));
    assert.equal(await p.locator("[data-act^=detail]").count(), 1);
    await act("cases");
  }
  await act("method");
  await layout("method");
  await act("portfolio");
  await act("manage");
  await act("new");
  await p.selectOption("#currency", "EUR");
  await act("first");
  assert.match(await read("#asset"), /EUR/);
  for (const [k, v] of Object.entries({
    project: "A & B <Wind>",
    mw_ac: 2,
    net_mwh: 3000,
    merchant_price: 40,
    cash_costs: 20000,
    debt_service: 80000,
    test: "1,4",
    lock: 1.2,
  }))
    await fill(k, v);
  await p.click("#asset button");
  assert.ok((await read("#error")).length > 0);
  await fill("test", 1.1);
  await p.click("#asset button");
  await p.waitForSelector("#sheet:not([open])", { state: "attached" });
  assert.match(await read(".identity"), /A & B <Wind>/);
  assert.equal(await read("#o-price"), "0%");
  assert.match(await read(".big"), /20[.,]000/);
  await act("hold");
  await fill("opening", 5000);
  await fill("costs", 20000);
  await p.click("#parent button");
  assert.match(await read("#holding"), /5[.,]000/);
  await act("manage");
  const session = await save("save", "session.json");
  await act("close");
  await act("cases");
  await act("load-fr");
  await act("manage");
  await act("own");
  assert.match(await read(".identity"), /A & B <Wind>/);
  p.on("dialog", (d) => d.accept());
  await act("manage");
  await act("new");
  await act("bulkstart");
  const template = await save("template", "template.xlsx");
  await p.setInputFiles("#bulk", template);
  await p.waitForSelector("[data-act=detail-2]");
  await act("manage");
  await p.setInputFiles("#bulk", {
    name: "projects.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "project,mw_ac,net_mwh,ppa_pct,ppa_price,merchant_price,cash_costs,debt_service\nSouth,5,6000,0,0,60,45000,23000\n",
    ),
  });
  await p.waitForSelector("[data-act=detail-3]");
  await act("manage");
  await p.setInputFiles("#restore", session);
  await p.waitForSelector("#sheet:not([open])", { state: "attached" });
  assert.match(await read("#holding"), /5[.,]000/);
  assert.equal(await p.locator(".identity").count(), 1);
  assert.equal(new URL(p.url()).hash, "#portfolio");
  assert.deepEqual(requestLog, []);
  await p.close();
  console.log("PASS", width, language);
}
try {
  for (const [width, lang] of [
    [390, "tr"],
    [1440, "en"],
    [320, "en"],
  ])
    await test(width, lang);
  assert.deepEqual(pageErrors, []);
} finally {
  await browser.close();
}
