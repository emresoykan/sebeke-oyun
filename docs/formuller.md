# Formüller ve varsayımlar

Bu belge simülatörün kullandığı bağıntıları, birimleri ve varsayımları listeler. Kod: `src/core/` (fizik ve finans), `src/city/engine.js` (şehir), `src/studio/model.js` (fizibilite).

İşaretler: **[K]** yayımlanmış yöntem, referans yazılımla karşılaştırıldı. **[Y]** yayımlanmış yöntem, karşılaştırılmadı ya da sadeleştirildi. **[V]** varsayım: gerçekçi mertebede seçildi, kaynakla doğrulanmadı.

Birimler: güç MW, enerji MWh, gerilim kV, akım kA, ışınım W/m², sıcaklık °C, rüzgâr m/s, para ABD doları (nominal).

## Güneş (`solar.js`)

| Adım | Bağıntı | |
| --- | --- | --- |
| Güneş konumu | NOAA/Meeus; saat ortası | [K] |
| Yayılı ve doğrudan ışınım | Veride DNI ve DHI varsa onlar; yalnızca GHI varsa Erbs 1982 | [K] |
| Panel düzlemi ışınımı | Perez 1990 (varsayılan), Hay-Davies, izotropik | [K] |
| Yansıma kaybı | Fiziksel IAM (n = 1,526; K = 4 1/m; L = 2 mm) | [K] |
| Sıra gölgesi | Geometrik gölge payı; Passias ve Källbäck maskesi | [K] |
| İzleyici | Tek eksen, geri izlemeli (Lorenzo 2011), ±60° | [K] |
| Hücre sıcaklığı | Faiman: `Tc = Ta + G / (25 + 6,84·v)` | [K] |
| DC güç | `P = G/1000 · Pdc0 · (1 + γ·(Tc − 25))`, γ ≈ −0,0035 /°C | [K] |
| Evirici | PVWatts V5 eğrisi, `Pac0` değerinde kırpma | [K] |
| Kayıplar | Kirlenme %2, uyumsuzluk %2, DC kablo %1,5, AC kablo %1, trafo %1, hazır olma %1, diğer %0,5 | [V] |

El denetimi (A): 5 MWdc × 800/1000 × 0,96 = 3,84 MW.

## Rüzgâr (`wind.js`)

- Göbek hızı: `v = v50 · (h/50)^0,14`. **[Y]** Üs tüm sahalarda aynıdır **[V]**.
- Hava yoğunluğu: `ρ = p(yükseklik) / (287,05·T)`. **[Y]**
- Güç eğrisi: `P = ½·ρ·A·Cp·v³`, anma gücünde sınırlı, %10 türbülansla yumuşatılmış. Türbinler jeneriktir, gerçek bir ürün değildir **[V]**. Yoğunluk düzeltmesi windpowerlib ile aynıdır **[K]**.
- İz kaybı: Jensen/Katic, `k = 0,075`. Yön verisi olmadığı için 24 yönün ortalaması alınır **[V]**.
- Kayıplar: elektrik %2, hazır olmama %3, diğer %2 **[V]**.
- Şehirde sırt çarpanı: hücrenin 1,1 km çevresine göre yüksekliğinden `1 + 0,0045/m`, 0,84–1,22 arası **[V]**. Bir akış modeli değildir. En iyi sırtta kapasite faktörü %49–54'e çıkar (Konya %32); gerçek filo ortalamalarından yüksektir ve iyimser sayılmalıdır. Fizibilite stüdyosunda bu çarpan yoktur.

## Hidro (`hydro.js`)

`P = ρ·g·Q·H·η`; hazne su korunumu adım adım tutulur. **[Y]** Çekirdekte ve testlerde vardır; şehirde ve stüdyoda henüz kullanılmaz. Dünya haritasındaki HES'ler eski oyun modelini kullanır.

## Batarya (`storage.js`)

`ΔE = şarj·ηş − deşarj/ηd − özdeşarj`. Aynı adımda ya şarj ya deşarj olur. Güç AC tarafında, enerji hücre tarafındadır. ηş = ηd = 0,95; kullanılabilir aralık %5–95.

- Yaşlanma: eşdeğer tam çevrim (6.000 çevrimde %18) ve takvim (15 yılda %12, karekök) **[V]**.
- Günlük plan: fiyatlar bilindiğinde dinamik programlama. Bu bir üst sınırdır; stüdyo bataryanın ek gelirini 0,9 ile çarpar **[V]**.

El denetimi (B): 10 + 5 × 1 × 0,95 = 14,75 MWh.

## Şebeke (`grid.js`, `lines.js`)

Dengeli üç faz, tek hat eşdeğeri, π modeli.

| Çözücü | Kullanım | |
| --- | --- | --- |
| Geri-ileri süpürme (Shirmohammadi 1988) | Dallanan ağ | [K] |
| Newton-Raphson (seyrek, 2×2 blok) | Halkalı ağ | [K] |
| DC | Yalnızca karşılaştırma. Kayıp, gerilim ve reaktif güç vermez | [K] |

- Yakınsamayan ada için sayı üretilmez: `ok = false` ve neden döner.
- N-1: her dal sırayla açılır; enerjisiz yük ve aşırı yüklenen dal listelenir.
- SAIFI = kesilen abone / toplam abone; SAIDI = abone·saat / toplam abone; ENS = verilemeyen enerji. Hiç bağlanmamış yapı kesinti değil, karşılanmayan talep sayılır.
- Ana trafo 34,5 kV barasını 1,03 pu tutar (yük altında kademe değiştirici) **[V]**.
- Modellenmeyenler: kısa devre, koruma koordinasyonu, frekans ve kararlılık, harmonik, faz dengesizliği.
- Direnç değerleri kataloglardandır; reaktans, sığa ve akım sınırları 34,5 kV'a taşınmış yaklaşık değerlerdir **[V]**. Hat ve trafo fiyatları **[V]**.

## Şehir

- Zaman: bir oyun günü bir ayın temsil günüdür. Enerji ve para o ayın gün sayısıyla çarpılır. Temsil günleriyle bulunan yıllık üretim 8.760 saatlik hesaptan %12'den az sapar (testli).
- Yük: `kW = ortalama · saat profili · (1 + ısıtma·max(0, 15−T) + 2,2·soğutma·max(0, T−23))`. Sanayide sıcaklık etkisi yoktur. Profiller ve katsayılar **[V]**.
- Büyüme: konut talebi iş/çalışan oranına ve memnuniyete; memnuniyet kesintiye, tarifeye, park, okul, hastane ve düşük gerilime bağlıdır **[V]**.
- Şirket hem dağıtım hem perakende yapar. Türkiye'de bu faaliyetler hukuken ayrıdır; birleşik rol oyun kurgusudur.
- Para: çift taraflı defter, her işlemin tek kimliği var. Aynı kimlik ikinci kez işlenmez. Satış sözleşmesi (PPA) fark olarak yazılır: `üretim · (sözleşme − piyasa)`, çift gelir oluşmaz.
- Kredi: borç sınırı, özkaynak payı ve taksit karşılama oranının küçüğüdür. Faiz krizi 2 puan ekler, ayda 0,25 puan geri iner, toplamda 4 puanı aşmaz; rakiplerin borcuna da işler.
- Rakipler aynı saha maliyetini, havayı ve bağlantı sınırını kullanır. Sermaye maliyetleri ve kâr payları farklıdır.
- Süs olan, hesaba girmeyenler: yağmur, kar, bulut ve rüzgâr yönü görüntüsü, araçlar, yayalar.

### Gerçekçilik düzeyleri

Fizik, maliyet ve muhasebe üç düzeyde de aynıdır. Değişen katsayılar oyunda Şirket → Gerçekçilik düzeyi altında yazar.

| | Oyuncu | Profesyonel | Mühendislik |
| --- | --- | --- | --- |
| Koruma açması | %145 yük, 5 saat | %120 yük, 3 saat | %120 yük, 3 saat |
| Krizler arası en az süre | 5 gün | 4 gün | 4 gün |
| İletken ve trafo seçimi | Sistem önerir | Oyuncu seçer | Oyuncu seçer |
| Ek görünüm | – | Hat tablosu | Çözücü ayrıntısı, AC ve DC karşılaştırması |

## Finans (`finance.js`, `studio/model.js`)

- `NPV = Σ CFt / (1+r)^t`; IRR ikiye bölmeyle, birden çok kök varsa sonuç verilmez. **[K]**
- `WACC = D·rd·(1−vergi) + E·re`. **[Y]**
- `LCOE = Σ gider/(1+r)^t ÷ Σ enerji/(1+r)^t`; `LCOS` aynı biçimde, şarj maliyeti dahil. **[Y]**
- Borç: kaldıraç sınırı ile hedef DSCR'ın izin verdiği tutarın küçüğü. Zarar ileri taşınır.
- P75/P90/P99: `P50·(1 − z·σ)`, normal dağılım. σ yıllar arası sapma, kaynak ve model belirsizliğinin karesel toplamıdır; güneş ve rüzgâr hatası tam ilişkili sayılır (temkinli) **[V]**.
- Monte Carlo: üretim, fiyat, yatırım ve gider kesilmiş normal dağılım, sabit tohum.
- Stüdyo varsayımları (arayüzde değiştirilebilir): 25 yıl, enflasyon ve fiyat artışı %2, iskonto %8, özkaynak beklentisi %12, vergi %25, borç %70, faiz %7,5, vade 12 yıl, DSCR 1,30.

Stüdyo ön fizibilite aracıdır. Banka dosyası, bağlantı görüşü, saha ölçümü ya da mevzuat incelemesi yerine geçmez.
