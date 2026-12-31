import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { viteStaticCopy } from "vite-plugin-static-copy";

// CesiumJS: npm paketinin kaynak girişi ayrı bağımlılıklar ister; bunun yerine bağımsız hazır ESM
// paketini (Build/Cesium/index.js) kullan. Cesium çalışma zamanında worker, varlık ve stil dosyalarını
// CESIUM_BASE_URL altından yükler; bunları derlemeye "cesium/" klasörüne kopyala.
// CESIUM_LITE=1: dosya sayısı sınırlı yerler (önizleme) için kullanılmayan varlıkları dışarıda bırak.
const C = "node_modules/cesium/Build/Cesium";
const lite = process.env.CESIUM_LITE === "1";
const assets = lite
  ? ["Assets/Images", "Assets/IAU2006_XYS", "Assets/approximateTerrainHeights.json", "Assets/Textures/SkyBox", "Assets/Textures/moonSmall.jpg", "Assets/Textures/waterNormals.jpg", "Assets/Textures/waterNormalsSmall.jpg"]
  : ["Assets"];

// Keep the local-only Investment Lab independent of the main game and its service clients.
function labPlugin() {
  const render = () => execFileSync(process.execPath, ["investment/build.mjs", "--stdout"], { maxBuffer: 8 * 1024 * 1024 });
  return {
    name: "wattlas-investment",
    transformIndexHtml: {
      order: "post",
      handler(html,ctx) {
        if (!ctx.bundle || !ctx.filename.endsWith("/index.html")) return html;
        return html.replace("<head>", `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; script-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; form-action 'none'; object-src 'none'; base-uri 'none'">`);
      },
    },
    writeBundle(options, bundle) {
      const files = new Set(["index.html", "finance.webmanifest", "icons/logo-64.png", "icons/icon-192.png", "icons/icon-512.png", "textures/atlas-world.webp"]);
      function visit(chunk) {
        if (!chunk || files.has(chunk.fileName)) return;
        files.add(chunk.fileName);
        if (chunk.type === "chunk") {
          for (const asset of [...chunk.viteMetadata.importedCss, ...chunk.viteMetadata.importedAssets]) files.add(asset);
          for (const ref of chunk.imports) visit(bundle[ref]);
        }
      }
      visit(Object.values(bundle).find(entry=>entry.type==="chunk" && entry.facadeModuleId?.endsWith("/index.html")));
      // Fonts referenced by the root stylesheet and compact offline photos.
      Object.keys(bundle).filter(k=>k.endsWith(".woff2")).forEach(k=>files.add(k));
      for(const id of ["wind","solar","offshore","geo","marine","wave","csp","hydro","biogas","biomass","hybrid","floating","river"])
        files.add("plants/"+id+"-sm.webp");
      const list=JSON.stringify([...files]);
      const version=createHash("sha256").update(list+bundle["index.html"].source).digest("hex").slice(0,14);
      writeFileSync(options.dir+"/sw.js",readFileSync("public/sw.js","utf8")
        .replace('"__BUILD__"',JSON.stringify(version)).replace("[/*__FINANCE__*/]",list));
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "investment/index.html", source: render() });
    },
    configureServer(server) {
      let html;
      server.watcher.on("change", () => { html = null; });
      server.middlewares.use((req, res, next) => {
        if (!/\/investment\/(?:index\.html)?$/.test(req.url.split("?")[0])) return next();
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.end(html ??= render());
      });
    },
  };
}

export default defineConfig({
  // Görsel testlerde ilk 3B isteğinin bağımlılık taramasını yeniden başlatmasını önle.
  optimizeDeps: { include: ["three", "three/examples/jsm/environments/RoomEnvironment.js"] },
  resolve: { alias: [{ find: /^cesium$/, replacement: fileURLToPath(new URL(`./${C}/index.js`, import.meta.url)) }] },
  plugins: [labPlugin(), viteStaticCopy({
    targets: [...assets, "Workers", "ThirdParty", "Widgets"].map(src => ({ src: `${C}/${src}`, dest: "cesium", rename: { stripBase: 4 } })),
  })],
  build: { chunkSizeWarningLimit: 6000, rollupOptions: { input: ["index.html", "play.html"] } },
});
