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
