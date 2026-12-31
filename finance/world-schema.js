// Save only plain data. Never persist a private portfolio in browser storage.
function range(n, min, max, whole = false) {
  if (!Number.isFinite(n) || n < min || n > max || (whole && !Number.isInteger(n))) throw Error("snapshot");
  return n;
}
export function locationTerms(input, a) {
  if (input.lat != null || input.lon != null) {
    a.lat = range(input.lat, -85, 85);
    a.lon = range(input.lon, -180, 180);
  }
  if (input.term != null) a.term = range(input.term, 0, 60, true);
  if (input.contractYears != null) a.contractYears = range(input.contractYears, 0, 60, true);
  if (input.plan != null) {
    const { road, line, houses } = input.plan;
    if (![road, line, houses].every((p) => Array.isArray(p) && p.length <= 54)) throw Error("snapshot");
    a.plan = {
      road: road.map((i) => range(i, 0, 53, true)),
      line: line.map((i) => range(i, 0, 53, true)),
      houses: houses.map((i) => range(i, 0, 53, true)),
    };
  }
}
export const defaultWorld = () => ({
  company: "",
  years: [],
  inflation: 2,
  growth: 1.5,
  decay: 0.5,
  discount: 8,
  share: 100,
  listed: false,
  spent: 0,
  raised: 0,
  distressed: false,
});
export function readWorld(raw) {
  if (raw == null) return undefined;
  if (
    typeof raw.company !== "string" ||
    raw.company.length > 48 ||
    !Array.isArray(raw.years) ||
    raw.years.length > 100
  )
    throw Error("snapshot");
  const w = defaultWorld();
  Object.assign(w, { company: raw.company, listed: !!raw.listed, distressed: !!raw.distressed });
  for (const k of ["inflation", "growth", "decay", "discount"])
    w[k] = range(raw[k], k === "growth" || k === "inflation" ? -10 : 0, k === "decay" ? 10 : 25);
  w.share = range(raw.share, 0, 100);
  for (const k of ["spent", "raised"]) w[k] = range(raw[k], 0, 1e16);
  w.years = raw.years.map((v) => ({
    cash: range(v.cash, -1e16, 1e16),
    sales: range(v.sales, 0, 1e16),
    fail: range(v.fail, 0, 100, true),
    dscr: v.dscr == null ? null : range(v.dscr, -1e18, 1e18),
    choice: range(v.choice, -1, 2, true),
    mode: ["career", "professional", "ceo"].includes(v.mode) ? v.mode : "professional",
  }));
  return w;
}
