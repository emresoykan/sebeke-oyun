// Gerçek dünyadan haberler: oyun takviminde tarihi gelince haber bandında bir kez görünür (news.js realNews). Yalnızca
// kamuya açık, kaynağı belli gelişmeler; kaynaklar ve doğrulama notu docs/guncellemeler.md'de.
// d: gelişmenin tarihi (YYYY-AA-GG), i: simge, t: metin, en: İngilizce metin (yoksa İngilizcede de Türkçesi görünür)
export const REAL_NEWS=[
  // Oyunun parası dolar: sterlin tutarlar haberin tarihindeki resmî kurla çevrildi, asıl tutar parantezde. Kur: FRED DEXUSUK
  // (Federal Reserve H.10, New York öğle alış kuru), 14.01.2026: 1 £ = 1,3445 $ → £91,20 ≈ 122,6 $, £216,49 ≈ 291,1 $.
  // Sağlama: ECB referans kurlarının çaprazı aynı gün 1,3441 (122,6 ve 291,0 $). Oyundaki fark sözleşmesi fiyatı (support.js
  // CFD) 23.10.2026 kuruyla (1,3375) 122,0 $/MWh.
  {id:"2026-01-14-cfd-ar7",d:"2026-01-14",i:"🌊",
    t:"Britanya'nın 7. fark sözleşmesi turunda (AR7) sabit tabanlı deniz üstü rüzgâr 8,2 GW ile rekor kırdı: sözleşme fiyatı ≈ 122,6 $/MWh (£91,20; 2024 fiyatlarıyla, 20 yıl). Yüzer rüzgârda iki proje (192,5 MW) ≈ 291,1 $/MWh (£216,49) aldı.",
    en:"In Britain's 7th contract for difference round (AR7), fixed-bottom offshore wind set a record with 8.2 GW: strike price ≈ 122.6 $/MWh (£91.20; in 2024 prices, 20 years). Two floating wind projects (192.5 MW) won ≈ 291.1 $/MWh (£216.49)."},
  {id:"2026-03-02-lisanssiz",d:"2026-03-02",i:"🔌",
    t:"TEİAŞ 2026 lisanssız üretim kapasitesini duyurdu: yeni RES ve GES için 3.500 MW (iletim 1.500, dağıtım 2.000 MW; EPDK'nın 26 Şubat 2026 tarihli 14353 sayılı kararı). Bir şirket iletimden en çok 75, dağıtımdan 10 MW alabilecek.",
    en:"TEİAŞ announced the 2026 capacity for unlicensed generation: 3,500 MW for new wind and solar (1,500 MW transmission, 2,000 MW distribution; EPDK decision no. 14353 of 26 February 2026). A single company can get at most 75 MW from transmission and 10 MW from distribution."},
  {id:"2026-06-01-hidro",d:"2026-06-01",i:"🌊",
    t:"Türkiye'de Nisan ve Mayıs'ta gün öncesi fiyatı (PTF) ortalaması 20,7 ve 13,0 $/MWh'e indi; bir yıl önce 64,6 ve 63,6'ydı. Aynı aylarda HES üretimi ayda ~11,7 TWh ile 2025'in %58–59 üstündeydi. Saatlerin yarısında fiyat Nisan'da 8,1, Mayıs'ta 4,2 $/MWh'in altındaydı; akşam 19–21'de ise TL fiyat bir yıl öncesine yakın kaldı (Nisan'da %4, Mayıs'ta %26 düşük; EPİAŞ, TEİAŞ).",
    en:"In Türkiye the average day-ahead price (PTF) fell to 20.7 and 13.0 $/MWh in April and May, from 64.6 and 63.6 a year earlier. In the same months hydro generation, at ~11.7 TWh a month, was 58–59% above 2025. In half of all hours the price was below 8.1 $/MWh in April and 4.2 $/MWh in May; in the evening (19–21), however, the TL price stayed close to a year earlier (4% lower in April, 26% lower in May; EPİAŞ, TEİAŞ)."},
  {id:"2026-08-12-offshore-yeka",d:"2026-08-12",i:"🌬️",
    t:"Türkiye'nin ilk deniz üstü rüzgâr YEKA ihalesi 2027'nin ilk çeyreğine planlandı: Saros, Gökçeada, Bozcaada ve Edremit açıklarında dört saha; taslak şartnamede 1.000 MW, alım fiyatı tavanı 11, tabanı 7 ABD sent/kWh, %25 yerlilik. 2035 hedefi 5 GW.",
    en:"Türkiye's first offshore wind YEKA tender is planned for the first quarter of 2027: four sites off Saros, Gökçeada, Bozcaada and Edremit; the draft specification sets 1,000 MW, a purchase price ceiling of 11 and a floor of 7 US cents/kWh, and 25% local content. The 2035 target is 5 GW."},
  {id:"2026-09-30-lisanssiz",d:"2026-09-30",i:"🔌",
    t:"Lisanssız RES ve GES için iletim seviyesinde açılan 1.500 MW'ın yalnızca 38,3 MW'ı kaldı; 15 bölgeden 4'ünde kapasite var (Erzincan 14,1, Elazığ 13,8, Konya 5,4, Eskişehir 5 MW). Dağıtım seviyesindeki 2.000 MW'ın 16 Temmuz'da 833,6 MW'ı kalmıştı.",
    en:"Of the 1,500 MW opened at transmission level for unlicensed wind and solar, only 38.3 MW is left; 4 of 15 regions still have capacity (Erzincan 14.1, Elazığ 13.8, Konya 5.4, Eskişehir 5 MW). Of the 2,000 MW at distribution level, 833.6 MW was left on 16 July."},
  {id:"2026-11-02-yeka-res",d:"2026-11-02",i:"🌬️",
    t:"YEKA RES-2026: 7 yarışmada 1.500 MWe rüzgâr kapasitesi tahsis edildi. Yarışmaların hepsi taban fiyatta (3,50 €c/kWh) kapandı; kazananı MW başına katkı payı belirledi (0–154 bin €/MW, toplam 62,9 milyon €, KDV hariç). Sözleşmeden sonraki 72 ay serbest piyasa, ardından 20 yıl bu fiyattan alım.",
    en:"YEKA RES-2026: 1,500 MWe of wind capacity was allocated in 7 competitions. All of them closed at the floor price (3.50 €c/kWh); the winner was decided by the contribution fee per MW (0–154 thousand €/MW, 62.9 million € in total, excluding VAT). 72 months on the open market after the contract, then 20 years of purchase at this price."},
  {id:"2026-11-03-yeka-ges",d:"2026-11-03",i:"☀️",
    t:"YEKA GES-2026: 11 yarışmada 785 MWe güneş kapasitesi tahsis edildi (3 yarışma iptal edildi). Taban fiyat 3,25 €c/kWh; katkı payları MW başına 16–91 bin €, toplam 37,9 milyon € (KDV dahil). Sözleşmeden sonraki 60 ay serbest piyasa, ardından 20 yıl bu fiyattan alım.",
    en:"YEKA GES-2026: 785 MWe of solar capacity was allocated in 11 competitions (3 competitions were cancelled). Floor price 3.25 €c/kWh; contribution fees of 16–91 thousand € per MW, 37.9 million € in total (including VAT). 60 months on the open market after the contract, then 20 years of purchase at this price."},
  {id:"2026-11-03-ilke157",d:"2026-11-03",i:"🏞️",
    t:"Nitelikli doğal koruma alanlarında rüzgâr santralleri için 50 MWm güç sınırı kaldırıldı; türbin sayısı en çok 18 (önceden 20). Projeler koruma amaçlı imar planına göre değerlendirilecek (157 sayılı İlke Kararı, Resmî Gazete 33419). Karar milli parkları kapsamıyor; oyundaki korunan alanlar milli parktır.",
    en:"The 50 MWm capacity limit for wind farms in qualified natural protected areas was lifted; the number of turbines is capped at 18 (previously 20). Projects will be assessed under conservation zoning plans (Principle Decision No. 157, Resmî Gazete 33419). The decision does not cover national parks; the protected areas in the game are national parks."},
];
