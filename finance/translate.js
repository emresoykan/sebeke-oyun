import copy from "./locales.json";
export const langs = ["de", "es", "fr", "ar", "it"];
export function locale(input) {
  let stored;
  try {
    stored = localStorage.getItem("wattlas.language");
  } catch {}
  return [input, stored, "en"].find((l) => ["en", "tr", ...langs].includes(l));
}
export function translate(text, lang) {
  if (lang === "en") return text;
  if (Array.isArray(text)) return text.map((key) => translate(key, lang));
  const value = copy[text]?.[langs.indexOf(lang)];
  if (!value) return text;
  return text.match(/^\s*/)[0] + value + text.match(/\s*$/)[0];
}
