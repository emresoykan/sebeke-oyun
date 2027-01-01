// Each text must exist in every language and keep the figures of the English source.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const copy = JSON.parse(readFileSync(new URL("./locales.json", import.meta.url)));
const langs = JSON.parse(
  readFileSync(new URL("./translate.js", import.meta.url), "utf8").match(/langs = (\[.*?\])/)[1],
);
const figures = (s) => new Set(s.replace(/(?<=\d)[.,\s](?=\d{3}(?!\d))/g, "").match(/\d+/g));
// Written out as words in Arabic.
const words = new Set([
  "ar|Term 1–50 years.",
  "ar|Produce in 2 countries",
  "ar|Costs at inception, distributions after month 12. Excludes bridge loans.",
]);

test("every text is translated into every language", () => {
  for (const [key, values] of Object.entries(copy)) {
    assert.equal(values.length, langs.length, key);
    for (const v of values) assert.ok(v.trim(), key);
  }
});
test("translations keep the figures of the source", () => {
  for (const [key, values] of Object.entries(copy))
    values.forEach((v, i) => {
      if (words.has(langs[i] + "|" + key)) return;
      for (const n of figures(key)) assert.ok(figures(v).has(n), langs[i] + " lacks " + n + ": " + key);
    });
});

test("Arabic text keeps figures with their sign and unit", async () => {
  const { isolate } = await import("./bidi.js");
  const on = (s) => isolate(s).replaceAll("\u2066", "[").replaceAll("\u2069", "]");
  assert.equal(on("\u200f-239,138\u00a0US$"), "[-239,138\u00a0US$]");
  assert.equal(on("-20%"), "[-20%]");
  assert.equal(on("0.902\u00d7"), "[0.902\u00d7]");
  assert.equal(on("70.19 US$/MWh"), "[70.19 US$/MWh]");
  assert.equal(on("8.2 MW AC"), "[8.2 MW AC]");
  assert.equal(on("السعر -20%  ·  الإنتاج -10%"), "السعر [-20%]  ·  الإنتاج [-10%]");
  assert.equal(on("1 / 3"), "[1 / 3]");
  assert.equal(on("12 شهرًا"), "[12] شهرًا");
  assert.equal(isolate(isolate("5%")), isolate("5%"));
});
test("no screen falls back to English", () => {
  const dir = new URL("./", import.meta.url);
  const pair = /\bL\(\s*"(?:[^"\\]|\\.)*",\s*("(?:[^"\\]|\\.)*"),?\s*\)/g;
  let n = 0;
  for (const file of readdirSync(dir).filter((f) => /^[a-z-]+\.js$/.test(f)))
    for (const [, text] of readFileSync(new URL(file, dir), "utf8").matchAll(pair)) {
      n++;
      assert.ok(copy[JSON.parse(text)], file + ": " + text);
    }
  assert.ok(n > 400);
});
