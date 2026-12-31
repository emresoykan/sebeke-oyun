// Package a self-contained offline file. No third party services, keys or project uploads.
import { build } from "vite";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
const here = fileURLToPath(new URL(".", import.meta.url));
const read = (path) => readFileSync(resolve(here, path));
const bin = (p) => read(p).toString("base64");
const data = {
  wind: { 2014: bin("data/wind-2014.bin"), 2015: bin("data/wind-2015.bin") },
  site: JSON.parse(read("../public/data/wx/index.json")).sites.konya,
  wx: bin("../public/data/wx/konya.bin"),
  logo: "data:image/png;base64," + bin("../public/icons/icon-192.png"),
};
const [bundle] = await build({
  configFile: false,
  publicDir: false,
  logLevel: "silent",
  define: { __WATTLAS_DATA__: JSON.stringify(data) },
  build: {
    write: false,
    lib: { entry: resolve(here, "main.js"), name: "WattlasCase", formats: ["iife"] },
    minify: true,
    target: "es2020",
  },
});
const fonts = ["latin", "latin-ext"]
  .map(
    (k) =>
      `@font-face{font-family:Board;font-style:normal;font-weight:200 800;src:url(data:font/woff2;base64,${bin("fonts/bricolage-grotesque-" + k + "-wght-normal.woff2")}) format("woff2");${k === "latin-ext" ? "unicode-range:U+0100-024F,U+1E00-1EFF;" : ""}}`,
  )
  .join("");
const out = resolve(process.argv[2] || "dist/investment");

const title = "Wattlas | Investment Lab";
const file = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'">
<title>${title}</title><meta name="theme-color" content="#092e31"><link rel="icon" href="${data.logo}">
<meta name="description" content="Stress-test renewable energy projects, grid limits and debt service on your own device. Türkçe / English.">
<meta property="og:title" content="Wattlas | Investment Lab">
<meta property="og:image" content="https://emresoykan.github.io/sebeke-oyun/icons/wattlas-1024.png">
<meta property="og:description" content="Can the project cover its debt? Explore historical wind measurements or test your own portfolio.">
<!-- fflate
${read("../node_modules/fflate/LICENSE")} -->
<!-- Bricolage Grotesque license
${read("fonts/LICENSE")} -->
<style>${fonts}${read("screen.css")}</style></head><body>
<header id="mast"></header><main id="app"></main><footer id="foot"></footer>
<dialog id="info" aria-labelledby="infoTitle"></dialog>
<noscript>Open this offline file in a browser with JavaScript enabled. / Dosyayı JavaScript destekli bir tarayıcıda açın.</noscript>
<script>${bundle.output[0].code.replaceAll("</script", "<\\/script")}</script></body></html>`;
if (process.argv[2] === "--stdout") process.stdout.write(file);
else {
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, "index.html"), file);
  console.log("Built", out, Buffer.byteLength(file), "bytes");
}
