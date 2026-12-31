# Geliştirme durumu

Son güncelleme: 31.12.2026. 31.12.2026'da ana dala birleştirildi; önceki yayın sürümü `e70dab3`. Yayın, GitHub Actions içindeki "GitHub Pages" işiyle yapılır.

İlgili belgeler: [mimari](mimari.md) · [formüller](formuller.md) · [veri kaynakları](veri-kaynaklari.md) · [doğrulama](model-dogrulama.md) · [performans](performans.md) · [ekran görüntüleri](gorseller/)

## Tamamlanan

- **Mühendislik çekirdeği**: saatlik güneş, rüzgâr, hidro, batarya, AC ve DC güç akışı, N-1, proje finansmanı, çift taraflı defter. Referans yazılımlarla karşılaştırıldı.
- **Gerçek veri**: 29 şehrin saatlik tipik yılı (NASA POWER), 5 bölümün 30 m yükseklik haritası (Copernicus).
- **Yaşayan şehir**: Konya, Balıkesir, Helsinki, İzmir, İstanbul. Kapsam: yol ve hat çizimi (önizleme, eğim, maliyet, geri alma), 10 santral ve tesis türü, saatlik yük, büyüme, 8 kriz türü (her birinde en az 3 çözüm), ihale, 3 rakip, kredi, 3 yıldız, görevler, kural tabanlı danışman, 3 gerçekçilik düzeyi.
- **Enerji merkezi**: anlık denge, 24 saat grafiği, tek hat şeması, hat tablosu, çözücü ayrıntısı.
- **Fizibilite stüdyosu**: dört seçenek, saatlik model, borç, duyarlılık, risk dağılımı, başabaş fiyat. Çıktı: PDF (yazdırma), Excel, CSV, saatlik CSV, JSON, SVG. Kendi hava ve fiyat dosyan yüklenebilir.
- **Dünya haritasında şehirler**: konum, nüfus, güç, kesinti durumu; dokununca şehir açılır.
- Türkçe ve İngilizce, açık ve koyu tema, klavye, dokunma, 11 ekran boyutu.

## Kısmen tamamlanan

| Konu | Var | Eksik |
| --- | --- | --- |
| Birleşik dünya (4) | Harita işaretleri, ortak saat durdurma | Şehir ile dünya ekonomisi ayrı; ülke ve bölge şebekesi yok |
| Oyun modları (23) | Şehir, dünya, kariyer, yarış, stüdyo | Hepsi aynı motoru kullanmıyor |
| Teknolojiler (10–14) | GES, RES, batarya, biyogaz | Şehirde hidro, hidrojen, jeotermal, nükleer yok |
| Hava modları (15) | Tipik yıl, sentetik, dosya | Tarihsel yıl seçimi ve tahmin modu arayüzde yok |
| Piyasalar (18) | Gün öncesi, PPA, dünya modunda dengesizlik | Şehirde gün içi ve yan hizmet yok |
| Personel, teknoloji ağacı (19, 22) | Dünya modunda uzmanlık ve ekipman | Şehirde yok |
| Ses (34) | Kısa olay sesleri | Müzik ve ortam sesi yok |

## Yapılmayan

- 30 bölümün 25'i. Adı, sırası ve (28 şehir için) havası hazır; arazi, denge ve görevler yok. Oyunda "hazırlanıyor" diye görünür, açılmaz.
- Dijital ikiz (31): gerçek santral verisi içe aktarma ve karşılaştırma.
- Bölge ve ülke ölçeğinde iletim şebekesi, büyük ağ için ayrı işçi.
- Gerçek cihazlarda kare hızı, pil ve bellek ölçümü.
- Gerçek ekran okuyucuyla deneme.

## En önemli 30 eksik (etki sırasıyla)

| # | Eksik | Durum |
| --- | --- | --- |
| 1 | Şehir saatlik ve fiziksel değildi | Kapandı |
| 2 | Hat ve trafonun elektriksel anlamı yoktu | Kapandı |
| 3 | Modeller hiçbir referansla doğrulanmamıştı | Kapandı |
| 4 | Gerçek proje hesabı ve rapor yoktu | Kapandı |
| 5 | Şehir çift taraflı defter tutmuyordu | Kapandı |
| 6 | Kriz tek seçenekliydi | Kapandı |
| 7 | Rakip farklı kurala tabiydi | Kapandı (şehirde) |
| 8 | Başarısızlık nedeni görünmüyordu | Kapandı (ret nedeni, danışman, harita vurgusu) |
| 9 | Şehir görüntüsü yatay ve küçüktü | Kapandı (3B maket) |
| 10 | Gerçek arazi yoktu | Kapandı (5 bölüm) |
| 11 | Şehir kayıtları tek yuvalı ve yedeksizdi | Kapandı |
| 12 | Şehirler haritada görünmüyordu | Kapandı |
| 13 | Şehir ve dünya iki ayrı ekonomi | Açık, en büyük iş |
| 14 | 25 bölüm eksik | Açık |
| 15 | Bölge ve ülke şebekesi yok | Açık |
| 16 | Dünya haritası oyunu yeni çekirdeği kullanmıyor | Açık |
| 17 | Gerçek cihazda performans bilinmiyor | Açık |
| 18 | Ana paket 1,2 MB (sıkıştırılmış) | Açık |
| 19 | Maliyet kalemlerinin çoğu varsayım | Açık |
| 20 | Rüzgârda yön ve yerel akış yok | Açık |
| 21 | Saha ölçümüyle doğrulama yok | Açık |
| 22 | Dijital ikiz yok | Açık |
| 23 | Tahmin ve tarihsel hava modu yok | Açık |
| 24 | Şehirde hidro ve diğer teknolojiler yok | Açık |
| 25 | Şehirde personel ve teknoloji ağacı yok | Açık |
| 26 | Gün içi ve yan hizmet piyasası yok | Açık |
| 27 | Trafik ve yaya yalnızca süs | Açık |
| 28 | Müzik ve ortam sesi yok | Açık |
| 29 | Halkalı büyük ağda çözücü yavaş (10.000 düğüm 4,4 sn) | Açık |
| 30 | Bağımsız oyuncu denemesi yapılmadı | Açık ([plan](oyuncu-denemesi.md)) |

## Testler

31.12.2026 sonuçları, sunucuda yazılımla çizim yapan Chromium ile:

| Grup | Sonuç |
| --- | --- |
| `npm test` (tarayıcısız) | 63/63 |
| Şehir, tarayıcıda: ilk ışık, çizim, panel, kriz, dünya, 11 boyut | 6/6 |
| Stüdyo, tarayıcıda: düzen, çıktı, nokta, giriş, 11 boyut | 5/5 |
| Önceki oyunun testleri (kurallar, arayüz, görsel) | 36/37 |
| Çevrimdışı kullanım (derlenmiş sürüm) ve Apple haritası (taklit) | 2/2 |
| Üretim derlemesi | Başarılı |

Geçmeyen tek test `wxfx`: yağış ve fırtına çiziminin ana iş parçacığına yükü 60 ms/sn sınırını aşıyor (bu sunucuda 69–204). **Ana daldaki sürüm de aynı ortamda aynı testi geçmiyor**; ekran kartı olan bir makinede yeniden denenmeli. Sınır gevşetilmedi.

Bu çalışmada eski arayüze göre yazılmış dört test bugünkü arayüze uyarlandı: `grid` GES sekmesini, `country` açılır bölümü açar; `ticker` telefonda çan düğmesini denetler; `dark` görünmeyen (kırpılmış ya da simgeyle değiştirilmiş) metni ölçmez. Denetlenen kurallar değişmedi.

Bölüm dengesi: basit bir otomatik oyuncu Konya'da 12, diğer dört bölümde 6'şar başlangıcın hepsinde iki yıldıza ulaşıyor. Üçüncü yıldız Konya, Balıkesir, Helsinki ve İzmir'de otomatik oyuncuyla görüldü. İstanbul'da otomatik oyuncu tek başına ulaşamıyor (en büyük üretici olmak için yeterince türbin kurmuyor); hedefin ulaşılabilir olduğu, aynı oyunda türbin eklenerek denendi. İnsan oyuncularla denge denemesi yapılmadı.

## Teknik borç

- Dünya haritası (`src/sim.js`, `src/market.js`) ile şehir (`src/city/`) iki ayrı motor.
- `src/cityGame.js` ve `src/ui/campaign.js` yalnızca klasik kayıtlar için duruyor.
- `src/ui/city/index.js` ve `src/city/view3d.js` büyüdü; araçlar ve sahne katmanları ayrılmalı.
- Fiyat biçimleri `src/core/price.js` ve `src/city/data.js` içinde iki kez tanımlı.
- `package.json` sürümü ve sürüm notu kimliği elle yönetiliyor.

## Sıradaki işler

1. Gerçek telefon ve bilgisayarda kare hızı, ısınma ve dokunma denemesi; beş kişiyle [oyuncu denemesi](oyuncu-denemesi.md).
2. İstanbul'un üçüncü yıldızını ve bölüm sürelerini insan oyuncularla sınamak.
3. Ortak ekonomi: şehri dünya şirketinin bir iştiraki yapmak. Para yalnızca kâr payı ya da sermaye işlemiyle, tek kimlikli kayıtla geçmeli.
4. Dünya haritasındaki santralleri `src/core` ile hesaplamak; eski kayıtlar için sürüm geçişi.
5. Antalya, Erzurum ve Berlin bölümleri.
6. Maliyet kalemlerini birincil kaynaklarla değiştirmek; gerçek bir santralin üretimiyle karşılaştırma.
7. Dijital ikiz: ölçüm dosyası içe aktarma, modelle fark raporu.
