// --- Oyun dengesi: tempoyu belirleyen ayarlar tek yerde ---
// config.js bunları dışa verir; oyunun geri kalanı config.js'ten alır. Değiştirince botla yeniden ölç:
//   npx vite --port 5182 &  sonra  node scripts/econ_bot.cjs --s base --seeds 3 --days 120 --url http://localhost:5182/
// Ölçüm (16.12.2026, bot iyi bir oyuncudur: krediye girmez, kazancını beklemeden yeniden yatırır; 3 tohum × 2 koşunun
// ortancası, oyun günü): 0,5 M$ 14, 1 M$ ~24,5, 2 M$ 38, 5 M$ ~66,5 (koşular 63–72). Hedef: iyi oyuncu ilk basamağa 10–15,
// oyunun hedefine 60–90 günde.
// Sonuçlar ve önceki değerler: docs/kalibrasyon.md "Oyun temposu".
import { L2, bi } from "./i18n.js";
// yalnızca denge botu (scripts/econ_bot.cjs --k, --fity, --fitp) için: sayfa açılmadan konan deneme değerleri
const O=globalThis.__BAL||{};

// Başlangıç nakdi: arazi + izinden sonra bir RES ve bir GES kurmaya yeter. START_TOPUP: başlangıç nakdi artırılmadan
// önceki kayıtlara bir kez eklenen fark (state.js)
export const START_MONEY=250000, START_TOPUP=100000;

// Gelir çarpanı: bir oyun günü kaç günlük üretim ve gelir sayılır. Saat saat simüle edilen gün aynı kalır (fiyat,
// hava, üretim profili); gün sonunda üretim, satış geliri, destekler ve giderler bu katsayıyla çarpılır. Takvim bir oyun
// gününde 3 gün ilerler (calendar.js CAL_STEP); çarpan takvimden bağımsızdır. Deneme (bot, 3 tohum): K=1,5'te 5 M$ ~74.,
// K=2'de ~59. günde; 1,75 hedef bandının ortasına düşer.
// Yatırım maliyetleri gerçeğin ~1/63'ü olduğu için ekonomik zaman da bu oranla kısalır: 1 yıl ≈ 5,8 ÷ GELIR_K oyun günü
// (loans.js ECON_YEAR). Destek ve kredi süreleri ekonomik yılla ölçülür; proje ekonomisi (finance.js) gerçek ölçekte kalır.
export const GELIR_K=O.k??1.75;

// İlk projeye alım garantisi (başlangıç desteği, oyun dengesi için; gerçek YEKDEM config.js'te): ilk yenilenebilir
// santralin kurulduğu saha, p $/MWh'nin altında kalan saatlerde farkı alır; süre ekonomik yıl cinsinden (~33 oyun günü).
// Eski değer 5 yıldı (~29 oyun günü, gelir çarpanı yokken); eski kayıtlar yeni süreye geçer (state.js econV)
export const FIT={p:O.fitp??90,years:O.fity??10};

// Kademeli hedefler: portföy değeri her basamağa ulaşınca unvan ekranı açılır; sonuncusu oyunun hedefidir (config.js GOAL).
// Eski kayıt: S.win1 (eski 1 M$ ara zaferi) 1 M$'a kadarki basamakları geçilmiş sayar
export const MILESTONES=[{v:5e5,n:L2("Yerel üretici","Local producer")},{v:1e6,n:L2("Bölgesel oyuncu","Regional player")},{v:1.5e6,n:L2("Ulusal oyuncu","National player")},{v:2.5e6,n:L2("Uluslararası oyuncu","International player")},{v:5e6,n:L2("Enerji devi","Energy giant")}];
MILESTONES.forEach(m=>bi(m,"n"));

// Görev ödülü (eğitimden sonraki görevler): son 7 günün ortalama net kazancının bu kadar günlüğü, en az REWARD_MIN $
export const REWARD_DAYS=2, REWARD_MIN=1000;
