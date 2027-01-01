import policy from "./privacy.html?raw";
import { newCode, unlock, remote, onlineAvailable } from "./vault.js";
import { restoreState, saveState } from "./model.js";
import { currencies } from "../investment/files.js";
import { weekIndex, contest } from "./world.js";
import { icon } from "./art.js";

const VAULT = "wattlas.private.1",
  STATS = "wattlas.results.1",
  USER = "wattlas.player.1";
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
export function createHub({ get, accept, leave, L, lang, choose, modal, toast, num }) {
  const $ = (s) => document.querySelector(s),
    sheet = $("#sheet");
  const b = (id, text, css = "") =>
    `<button type="button" class="${css}" data-hub="${id}">${text}</button>`;
  const note = (text) => `<p class="hint">${text}</p>`;
  const warn = (text) => {
    if (sheet.open && $("#error")) $("#error").textContent = text;
    else toast(text);
  };
  let vault = null,
    code = "",
    sequence = 0,
    lastText = "",
    task = Promise.resolve(),
    device = null;
  const local = () => read(VAULT);
  const profile = () => read(STATS) || {};
  const langs = {
    en: "English",
    tr: "Türkçe",
    de: "Deutsch",
    es: "Español",
    fr: "Français",
    it: "Italiano",
    ar: "العربية",
  };
  function languages() {
    modal(
      L("Dil", "Language"),
      `<div class="hubLang">${Object.entries(langs)
        .map(([k, n]) => b("lang-" + k, n, k === lang() ? "primary" : ""))
        .join("")}</div>`,
    );
  }
  function draw(visible = document.body.dataset.page==="world") {
    document.body.classList.toggle("withHub",visible);
    const nav = $("#hub");
    const saved = local();
    nav.hidden=!visible;
    nav.innerHTML =
      b("world", icon("globe", 20) + L("Dünya", "World")) +
      b("vault", icon("shield", 20) + L("Kasa", "Vault") + (saved ? " •" : "")) +
      b("ranks", icon("bank", 20) + L("Sezon", "Season")) +
      b("settings", icon("gear", 20) + L("Ayarlar", "Settings"));
    nav.querySelector("[data-hub=vault]").classList.toggle("unlocked", Boolean(vault));
    document.querySelectorAll("#desk [data-hub=vault]").forEach(n=>n.classList.toggle("unlocked",Boolean(vault)));
    if (vault && get().private) persist();
  }
  function persist(force = false) {
    if (!vault || (!force && !get().private)) return task;
    const next = saveState(get().private ? get().s : { ...get().s, illustrative: true });
    if (next === lastText && !force) {
      sequence++;
      return Promise.resolve();
    }
    const n = ++sequence,
      session = vault;
    task = session
      .seal(next)
      .then((data) => {
        if (n !== sequence || session !== vault) return;
        const prev = local();
        if ((prev?.version ?? null) !== device) throw Error("conflict");
        const version = newCode();
        localStorage.setItem(
          VAULT,
          JSON.stringify({ ...data, revision: prev?.revision || 0, version, at: Date.now() }),
        );
        device = version;
        lastText = next;
      })
      .catch(() => {
        if (n === sequence) warn(L("Kayıt başarısız. JSON indir.", "Save failed. Export JSON."));
      });
    return task;
  }
  function editor() {
    const data = local();
    const prompt = L("32 karakterli anahtar", "32-character key");
    modal(
      L("Şifreli kasa", "Encrypted vault"),
      `<div class="vault">
 ${note(L("Bu cihazda bir şifreli kayıt bulunabilir. Kasa açıkken özel dünyandaki değişiklikler otomatik kaydedilir. Anahtarı sakla. Unutulursa geri alınamaz.", "One encrypted save per device. While unlocked, private world changes save automatically. Keep your key. A lost key cannot be recovered."))}
 ${data ? note(new Date(data.at).toLocaleString(lang())) : ""}
 ${
   vault
     ? `<div class="actions">${b("lock", L("Kilitle ve çık", "Lock & leave"), "primary")}</div>`
     : `${!data ? b("generate", L("Yeni anahtar üret", "Generate key"), "primary") : ""}
 <label>${prompt}<input type="password" id="key" maxlength="32" dir="ltr" autocomplete="off" spellcheck="false"></label>
 <div class="actions">${b("reveal", L("Göster / gizle", "Show / hide"))}${b(data ? "open" : "create", data ? L("Kilidi aç", "Unlock") : L("Anahtarı sakladım, kaydet", "Key saved, enable"), "primary")}</div>`
 }
 ${onlineAvailable ? `<h3>${L("Cihazlar arası eşitleme", "Device sync")}</h3>${note(L("Yalnızca şifreli kaydı gönder. Diğer cihazdan çekmek bu cihazdaki kaydı değiştirir.", "Send only an encrypted snapshot. Pulling from another device replaces this save."))}<div class="actions">${vault ? b("push", L("Yükle", "Push")) : ""}${b("pull", L("Diğer cihazdan al", "Pull"))}${b("remoteDelete", L("Sunucudan sil", "Delete remote"))}</div>` : ""}
 ${data ? b("erase", L("Yerel kaydı sil", "Erase local save"), "danger") : ""}
 </div>`,
    );
  }
  function lock() {
    vault = null;
    device = null;
    lastText = "";
    code = "";
    sequence++;
  }
  function log() {
    const { s } = get(),
      w = s.world;
    const week = weekIndex(),
      season = Math.floor(week / 13);
    const seasonStart = new Date((season * 13 * 7 - 3) * 86400000).toLocaleDateString(lang(), {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    const own = Object.entries(profile()).filter(
      ([k, v]) => Math.floor(+k / 13) === season && typeof v === "string" && /^[012]{1,3}$/.test(v),
    );
    const points = own.reduce((n, [k, v]) => n + contest(+k, v).points, 0);
    const goals = [
      [s.assets.length && !!w?.spent, L("İlk santral", "First plant")],
      [new Set(s.assets.map((a) => a.country).filter(Boolean)).size >= 2, L("İki pazar", "Two markets")],
      [w?.years.some((y) => !y.fail && y.cash > 0), L("Temiz bilanço", "No breaches")],
      [w?.listed, L("Halka arz", "IPO")],
      [w?.years.filter((y) => y.mode === "ceo").length >= 3, L("Üç kriz", "Three crises")],
      [own.length > 0, L("Düellocu", "Challenger")],
      [points >= 3000, L("3.000 puan", "3,000 points")],
      [own.length >= 4, L("Dört hafta", "Four weeks")],
    ];
    const won = goals.filter(([v]) => v).length;
    modal(
      L("Başarılar", "Achievements"),
      `<div class="leaguePanel">
 <div class="duo"><div class="datum"><small>${seasonStart} · <bdi>${(week % 13) + 1}/13</bdi></small><b>${num(points)} ${L("puan", "pts")}</b></div><div class="datum"><small>${L("Kupalar", "Trophies")}</small><b>${won} / 8</b></div></div>
 <div class="badges">${goals.map(([on, k]) => `<span class="${on ? "lit" : ""}">${icon(on ? "tick" : "shield", 19)}${k}</span>`).join("")}</div>
 ${note(L("13 haftalık sezonda yalnızca her haftanın en iyi sonucu sayılır.", "Your best score each week counts toward a 13-week season."))}
 ${b("play", L("Haftalık dünya düellosu", "Weekly world duel"), "primary")}
 ${onlineAvailable ? `<div class="actions">${b("board", L("Dünya sıralaması", "World standings"))}${profile()[week] ? b("send", L("Skorumu gönder", "Submit score")) : ""}${read(USER) ? b("remove", L("Skorlarımı sil", "Delete my scores")) : ""}</div><div id="board"></div>` : note(L("Yerel sezon. Dünya sıralaması için sunucu bağlantısı gerekir.", "Local season. Global standings require the service."))}</div>`,
    );
  }
  function record(week, path) {
    if (!path || week !== weekIndex()) return;
    const p = profile();
    if (!p[week] || contest(week, path).points > contest(week, p[week]).points) p[week] = path;
    for (const k of Object.keys(p)) if (+k < week - 26) delete p[k];
    try {
      localStorage.setItem(STATS, JSON.stringify(p));
    } catch {}
  }
  async function leaderboard(k) {
    const week = weekIndex();
    let user = read(USER);
    if (k === "send") {
      if (
        !confirm(
          L(
            "Sadece haftayı, örnek kararları ve rastgele oyuncu kimliğini paylaş?",
            "Share the week, sample choices and a random player identity?",
          ),
        )
      )
        return;
      if (!user) {
        user = newCode();
        localStorage.setItem(USER, JSON.stringify(user));
      }
    }
    if (k === "remove") {
      if (confirm(L("Sunucudaki skorlarını sil?", "Delete your server scores?"))) {
        await remote("board", "DELETE", user);
        localStorage.removeItem(USER);
        log();
      }
      return;
    }
    const data = await remote(
      "board",
      k === "send" ? "PUT" : "GET",
      user,
      k === "send" ? { week, path: profile()[week] } : null,
    );
    if (!$("#board")) return;
    if (onlineAvailable && k === "send") log();
    const table = (title, list) =>
      `<h3>${title}</h3>` +
      list
        .filter((v) => /^[0-9a-f]{8}$/.test(v.alias) && Number.isFinite(v.total))
        .map(
          ({ alias, total }, i) =>
            `<div class="pair"><span>${i + 1} · ${alias === data.me ? L("Sen", "You") : alias}</span><strong>${num(total)}</strong></div>`,
        )
        .join("");
    $("#board").innerHTML =
      table(L("Sezon", "Season"), data.leaders) + table(L("Hafta", "Week"), data.weekly);
  }
  const settings = () =>
    modal(
      L("Ayarlar", "Settings"),
      `<div class="actions">${b("languages", L("Dil", "Language") + " · " + langs[lang()])}${b("vault", L("Kasa", "Vault"))}${b("reset", L("Sezonu temizle", "Clear season"))}</div>
 <h3>${L("Gizlilik", "Privacy")}</h3>
 ${note(L("Varsayılan işlem cihazdadır. Kasa isteğe bağlıdır. JSON, Excel ve PDF dosyaları şifresizdir. Paylaşmadan önce gözden geçir.", "Local processing by default. Vault is optional. JSON, Excel and PDF files are unencrypted. Review before sharing."))}
 ${note(L("Kasa anahtarını paylaşma. Verilerini silmek için kasa ve sezon kontrollerini kullan.", "Keep your key private. Use vault and season controls to delete your data."))}
 ${note(L("Örnekler eğitim amaçlıdır. Yatırım tavsiyesi değildir.", "Educational simulations. No investment advice."))}
 ${!onlineAvailable && import.meta.env.WATTLAS_NATIVE ? b("policy", L("Gizlilik", "Privacy") + " · EN") : ""}
 <p class="hint">VIRTENS Energy Finance · 1.0 · Natural Earth · NASA POWER · ENGIE</p>`,
    );
  async function run(k) {
    if (k.startsWith("lang-")) {
      sheet.close();
      choose(k.slice(5));
      return;
    }
    switch (k) {
      case "world":
        sheet.close();
        $("nav [data-act=world]").click();
        return;
      case "languages":
        languages();
        return;
      case "vault":
        editor();
        return;
      case "settings":
        settings();
        return;
      case "policy":
        modal(
          L("Gizlilik", "Privacy"),
          '<article lang="en" dir="ltr">' +
            policy.split("<article>")[1].split("</article>")[0] +
            "</article>",
        );
        return;
      case "ranks":
        log();
        return;
      case "play":
        sheet.close();
        $("nav [data-act=world]").click();
        $('[data-w="mode:ceo"]').click();
        $('[data-w="weekly"]').click();
        return;
      case "send":
      case "board":
      case "remove":
        await leaderboard(k);
        return;
      case "reset":
        if (confirm(L("Yerel sezon geçmişini sil?", "Erase local season history?"))) {
          localStorage.removeItem(STATS);
          settings();
        }
        return;
      case "generate":
        $("#key").value = newCode();
        $("#key").type = "text";
        $("#key").select();
        return;
      case "reveal":
        $("#key").type = $("#key").type === "text" ? "password" : "text";
        return;
      case "lock":
        await persist();
        if (get().private && lastText !== saveState(get().s)) return;
        lock();
        sheet.close();
        leave();
        return;
      case "erase":
        if (confirm(L("Şifreli yerel kopyayı sil?", "Delete this encrypted copy?"))) {
          lock();
          localStorage.removeItem(VAULT);
          sheet.close();
          leave();
        }
        return;
    }
    const input = $("#key")?.value || code;
    const session = vault || (await unlock(input));
    const data = local();
    if (k === "create" && !data) {
      vault = session;
      code = input;
      device = null;
      await persist(true);
      if (!device || vault !== session) {
        lock();
        throw Error("failed");
      }
      if (!get().private) {
        const copy = restoreState(lastText, currencies);
        if (!accept(copy)) {
          lock();
          localStorage.removeItem(VAULT);
          return;
        }
      }
    }
    if (k === "open" || k === "pull") {
      const source = k === "pull" ? await remote("vault", "GET", session.token) : data;
      const plain = await session.open(source);
      if (!sheet.open || !$(".vault") || local()?.version !== data?.version) return;
      const s = restoreState(plain, currencies);
      if (k === "pull" && !confirm(L("Yerel kayıt değiştirilsin mi?", "Replace this local save?"))) return;
      if (!accept(s)) return;
      vault = session;
      code = input;
      device = source.version || newCode();
      lastText = plain;
      if (k === "pull")
        localStorage.setItem(
          VAULT,
          JSON.stringify({
            iv: source.iv,
            box: source.box,
            revision: source.revision,
            version: device,
            at: Date.now(),
          }),
        );
    }
    if (k === "push") {
      await persist();
      const d = local();
      if (!vault || device !== d.version || lastText !== saveState(get().s)) throw Error("stale");
      const res = await remote("vault", "PUT", session.token, {
        revision: d.revision,
        iv: d.iv,
        box: d.box,
      });
      if (vault === session && local()?.version === device)
        localStorage.setItem(VAULT, JSON.stringify({ ...local(), revision: res.revision }));
    }
    if (k === "remoteDelete" && confirm(L("Sunucudaki kaydı sil?", "Delete your cloud save?"))) {
      await remote("vault", "DELETE", session.token);
      if (vault && data && local()?.version === device)
        localStorage.setItem(VAULT, JSON.stringify({ ...local(), revision: 0 }));
    }
    sheet.close();
    draw();
    toast(L("Tamamlandı", "Done"));
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-hub]");
    if (!b) return;
    b.disabled = true;
    run(b.dataset.hub)
      .catch((error) =>
        warn(
          error.message === "409"
            ? L("Daha yeni kayıt var. Önce indir.", "A newer save exists. Pull first.")
            : L("Anahtarı veya bağlantıyı kontrol et.", "Check your key or connection."),
        ),
      )
      .finally(() => (b.disabled = false));
  });
  return {
    draw,
    persist,
    languages,
    record,
    available: onlineAvailable,
    lang,
    async background() {
      if (vault) {
        await persist();
        if (get().private && lastText !== saveState(get().s)) return;
        lock();
        sheet.close();
        leave();
      }
    },
  };
}
