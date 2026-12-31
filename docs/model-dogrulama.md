# Model doğrulama raporu

Tarih: 31.12.2026. Ham sonuçlar: [model-dogrulama.json](model-dogrulama.json). Testler: `scripts/test_core.mjs`, `test_citysim.mjs`, `test_studio.mjs`; hepsi `npm test` ile çalışır.

Karşılaştırma "aynı girdiyle aynı sonuç" sorusunu yanıtlar. **Sahada ölçülmüş üretimle karşılaştırma yapılmadı.** Gerçek bir santralin verisi elde olmadığı için mutlak doğruluk bilinmiyor.

## Referans yazılımlarla fark

| Model | Referans | Nokta | En büyük fark |
| --- | --- | --- | --- |
| Güneş başucu açısı | pvlib 0.16.2 (SPA) | 194 | 0,014° |
| Güneş azimutu (sin z ağırlıklı) | pvlib | 177 | 0,012° |
| Erbs ayrıştırması | pvlib | 480 | 0,00013 W/m² |
| Panel düzlemi: izotropik, Hay-Davies, Perez | pvlib | 240'ar | 0,00001 W/m² |
| Geliş açısı, sıra gölgesi, maske, izleyici, hücre sıcaklığı, evirici | pvlib | 24–240 | 0,00001'in altında |
| Yoğunluk düzeltmeli güç eğrisi | windpowerlib 0.2.2 | 60 | 0,0000014 MW |
| AC güç akışı: gerilim, kayıp, yüklenme | pandapower 3.5.6 | 464'er | 0,0000005 |
| DC güç akışı | pandapower | 232 | 0,0000004 MW |
| İç verim oranı | numpy-financial 1.1.0 | 12 | 0,00004 puan |

### Yıllık güneş üretimi, NREL PVWatts V8 (PySAM 8.0.0)

Aynı saatlik hava dosyası, aynı santral. Artı işaret Wattlas'ın fazla bulduğu yüzdedir.

| Yer | Sabit | İzleyicili |
| --- | --- | --- |
| Konya | +0,30 | +1,09 |
| Balıkesir | +0,15 | +1,01 |
| Helsinki | +0,23 | +1,20 |
| Dubai | +1,07 | +1,80 |
| Berlin | +0,53 | +1,48 |
| Singapur | +2,60 | +2,71 |

Panel düzlemi ışınımı farkı +1,9 ile +3,6 arasındadır; yani üretimdeki yakınlık kısmen birbirini götüren farklardan gelir. Test sınırı ±%3'tür.

### Sentetik yıl ile tipik yıl

Haritada seçilen noktada saatlik hava, aylık ortalamadan üretilir. GES üretimine etkisi: Konya −3,7; Balıkesir −1,6; Berlin −6,6; Dubai +3,6; Helsinki −8,0; Singapur **+11,0** yüzde. Ekvator kuşağında sentetik yılı karar için kullanma.

## Talimattaki el denetimleri

| | Beklenen | Sonuç |
| --- | --- | --- |
| A | 5 MWdc, 800 W/m², 25 °C, %96 → 3,84 MW AC | Geçti |
| B | 10 MWh + 5 MW × 1 sa × 0,95 → 14,75 MWh | Geçti |
| C | 4 MW × 30 dk → 2 MWh | Geçti |
| D | 100 MWh × 50 $/MWh → 5.000 $ | Geçti |
| E | 10 = 8 + 1 + 0,5 + 0,5 | Geçti |
| F | Tek besleme kopunca mahalle söner, yedek hat geri getirir | Geçti (çekirdekte ve şehirde) |
| G | Normal ve yüksek hızda aynı sonuç | Geçti (kayıt-yükleme dahil) |

## Korunum

- Şehir: 40 gün, krizler ve ihaleler açıkken saatlik enerji farkı 0,00001 MW'ın altında; defter dengede.
- Stüdyo: yıllık enerji farkı 5·10⁻¹¹ MWh'in altında. Batarya aynı saatte hem şarj hem deşarj olmaz.
- Çözülemeyen ağda sonuç üretilmez, neden döner.
- Dışa aktarılan Excel dosyasında saatlik satışın toplamı özetteki yıllık değerle aynıdır (19.327,24 MWh).

## Bilinen sınırlar

- Hava verisi 0,5–1° çözünürlüktedir. Tepe, vadi, kıyı ve yerel gölge etkisini göstermez. Rüzgâr için saha ölçümü şarttır.
- Rüzgârda yön verisi yoktur; iz kaybı tüm yönlerin ortalamasıdır.
- Şehirdeki sırt çarpanı fiziksel bir akış modeli değildir ve iyimserdir (bkz. [formüller](formuller.md)).
- Batarya yaşlanması ve P90 belirsizliği varsayılan katsayılarla hesaplanır.
- Fiyat serisi sentetiktir.
