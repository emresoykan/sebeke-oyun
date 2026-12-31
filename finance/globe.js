import { markets, point } from "./world.js";
import { icon } from "./art.js";
const pos = ({ lat, lon }) => [
  ((lon + 180) * 1000) / 360,
  500 - (1000 * Math.asinh(Math.tan((lat * Math.PI) / 180))) / (2 * Math.PI),
];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const labels = [
  ["CANADA", "KANADA", 57, -105],
  ["BRAZIL", "BREZİLYA", -9, -52],
  ["SOUTH AFRICA", "G. AFRİKA", -28, 25],
  ["AUSTRALIA", "AVUSTRALYA", -24, 133],
  ["CHINA", "ÇİN", 35, 102],
  ["INDIA", "HİNDİSTAN", 22, 77],
  ["ALGERIA", "CEZAYİR", 27, 2],
  ["NORTH PACIFIC", "KUZEY PASİFİK", 13, -141],
  ["ATLANTIC", "ATLAS OKYANUSU", 5, -31],
  ["INDIAN OCEAN", "HİNT OKYANUSU", -23, 78],
  ["RUSSIA", "RUSYA", 59, 91],
];
export function atlas(el, { s, focus, market, L, label, esc, select }) {
  const w = el.clientWidth,
    h = el.clientHeight;
  if (!w || !h) return;
  const sites = s.assets.map((a, i) => ({ a, site: point(a), i })).filter((m) => m.site);
  const chosen =
    focus >= 0 ? sites.find((m) => m.i === focus)?.site : focus === -1 ? markets[market] : null;
  const start = chosen ? pos(chosen) : [500, 478];
  let [x, y] = chosen ? start : [500, 466],
    zoom = chosen ? 2.8 : 1;
  const map = el.querySelector(".surface");
  let dim = 0;
  function paint() {
    const scale = (w / 1000) * zoom;
    const dx = w / scale,
      dy = h / scale;
    x = clamp(x, dx / 2, 1000 - dx / 2);
    y = clamp(y, dy / 2, 1000 - dy / 2);
    dim = 1 / scale;
    const originX = x - dx / 2,
      originY = y - dy / 2;
    const screen = (p) => {
      const [u, v] = pos(p);
      return [(u - originX) * scale, (v - originY) * scale];
    };
    const outside = (u, v) => u < 3 || u > w - 3 || v < 3 || v > h - 3;
    const assetMarks = sites.map(({ a, site, i }) => ({
      id: "asset",
      n: i,
      site,
      title: label(a, i),
      active: i === focus,
      kind: a.kind,
    }));
    const pins = markets.map((m, i) => ({
      site: m,
      id: "site",
      n: i,
      active: i === market && focus === -1,
      title: L(m.n, m.en),
    }));
    const arr = [...assetMarks, ...pins].sort((a, b) => +b.active - +a.active);
    const used = [],
      tags = [];
    const nodes = arr.map(({ site, id, n, title, active, kind }) => {
      const [u, v] = screen(site);
      if (outside(u, v)) return "";
      const own = id === "asset";
      const big = own || active;
      if (
        !active &&
        (used.some(([a, b]) => Math.hypot(u - a, v - b) < (big ? 34 : 19)) ||
          tags.some(([a, b, c]) => u > a - 8 && u < c + 8 && Math.abs(v - (b - 30)) < 17))
      )
        return "";
      used.push([u, v]);
      const f =
        active ||
        own ||
        [
          "losangeles",
          "madrid",
          "dubai",
          "capetown",
          "sidney",
          "tokyo",
          "saopaulo",
          "konya",
          "newyork",
        ].includes(site.id) ||
        zoom > 2;
      const box = Math.min(165, Math.max(51, title.length * 6.5 + 17));
      const aligned = u + box / 2 > w - 3 ? "end" : u - box / 2 < 3 ? "start" : "";
      const left = aligned === "start" ? u : aligned === "end" ? u - box : u - box / 2;
      const show =
        (u < w - 62 || v > 160) &&
        f &&
        (active ||
          (!tags.some(([a, b, c]) => left < c + 7 && a < left + box + 7 && Math.abs(b - v) < 36) &&
            !used.some(([a, b]) => a > left - 6 && a < left + box + 6 && Math.abs(b - (v - 30)) < 16)));
      if (show) tags.push([left, v, left + box]);
      return `<button class="pin ${own ? "owned" : ""} ${active ? "current" : ""}" data-pin="${id}" data-n="${n}" aria-label="${esc(title)}" title="${esc(title)}" style="left:${u}px;top:${v}px">${big ? icon(kind || "add", 16) : "<i></i>"}${show ? `<span class="${aligned} ${v < 46 ? "under" : ""}">${esc(title)}</span>` : ""}</button>`;
    });
    const captions = (w < 500 ? [] : labels)
      .map(([en, tr, lat, lon]) => {
        const [u, v] = screen({ lat, lon });
        if (
          outside(u, v) ||
          tags.some(([a, b, c]) => u > a - 22 && u < c + 22 && Math.abs(b - v - 30) < 20) ||
          used.some(([a, b]) => Math.abs(a - u) < 56 && Math.abs(b - v) < 38)
        )
          return "";
        return `<small style="left:${u}px;top:${v}px">${L(tr, en)}</small>`;
      })
      .join("");
    const lines =
      sites.length > 1
        ? sites
            .slice(1, 12)
            .map(({ site }) => {
              const [a, b] = screen(sites[0].site),
                [u, v] = screen(site);
              const mid = Math.min(b, v) - Math.min(100, Math.abs(a - u) * 0.21);
              return `<path d="M${a} ${b} Q${(a + u) / 2} ${mid} ${u} ${v}"/>`;
            })
            .join("")
        : "";
    const size = 1000 * scale;
    map.innerHTML = `<img draggable="false" alt="" class="sphere" src="${import.meta.env.BASE_URL}textures/atlas-world.webp" style="width:${size}px;height:${size}px;left:${-originX * scale}px;top:${-originY * scale}px">
 <svg class="threads" width="${w}" height="${h}" aria-hidden="true">${lines}</svg>${captions}${nodes.join("")}`;
  }
  paint();
  const pointers = new Map();
  let moved = false,
    distance = 0;
  map.onpointerdown = (e) => {
    if (!pointers.size) moved = false;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    distance = 0;
  };
  map.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const dx = e.clientX - old[0],
      dy = e.clientY - old[1];
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    map.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (distance > 0) zoom = clamp((zoom * d) / distance, 1, 15);
      distance = d;
    } else {
      x -= dx * dim;
      y -= dy * dim;
    }
    paint();
  };
  map.onpointerup =
    map.onpointerleave =
    map.onpointercancel =
      (e) => {
        pointers.delete(e.pointerId);
        distance = 0;
      };
  map.onclick = (e) => {
    const b = e.target.closest("[data-pin]");
    if (b && (!moved || !e.detail)) select(b.dataset.pin, +b.dataset.n);
  };
  el.querySelectorAll("[data-zoom]").forEach(
    (b) =>
      (b.onclick = () => {
        const n = Number(b.dataset.zoom);
        if (!n) {
          zoom = 1;
          x = 500;
          y = 466;
        } else zoom = clamp(zoom * (n > 0 ? 1.6 : 1 / 1.6), 1, 15);
        paint();
      }),
  );
}
