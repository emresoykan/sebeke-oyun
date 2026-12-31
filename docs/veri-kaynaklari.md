# Veri kaynakları ve lisanslar

Tarih: 31.12.2026. Dünya haritasının kaynakları için [README, Kaynaklar ve lisanslar](../README.md#kaynaklar-ve-lisanslar) bölümüne de bak.

## Ölçüm ve model verisi

| Veri | Kaynak | Dönem | Lisans | Kullanım |
| --- | --- | --- | --- | --- |
| Saatlik GHI, DNI, DHI (1°) | NASA POWER, CERES SYN1deg | 2013–2020 | CC BY 4.0 | `public/data/wx/*.bin`, 29 şehir |
| Saatlik sıcaklık, 50 m rüzgâr (0,5° × 0,625°) | NASA POWER, MERRA-2 | 2013–2020 | CC BY 4.0 | aynı dosyalar |
| Aylık iklim ızgarası (2°) | NASA POWER | 2013–2020 | CC BY 4.0 | `climate.bin`, sentetik yıl |
| Yükseklik (30 m) | Copernicus DEM GLO-30 | 2011–2015 (TanDEM-X) | Ücretsiz, kaynak gösterilir | `src/data/cityterrain.js`, 5 bölüm |

Copernicus atfı: © DLR e.V. 2010–2014 ve © Airbus Defence and Space GmbH 2014–2018, COPERNICUS kapsamında Avrupa Birliği ve ESA tarafından sağlanmıştır; tüm hakları saklıdır. GLO-30 bir yüzey modelidir, ağaç ve bina yüksekliği içerebilir.

### Tipik yıl nasıl kuruldu

Her ay için 2013–2020 arasından, günlük dağılımı uzun döneme en yakın gerçek ay seçildi (Finkelstein-Schafer; ağırlık: GHI 0,50, DNI 0,25, rüzgâr 0,15, sıcaklık 0,10). Seçilen yıllar `public/data/wx/index.json` içinde yazar. Yeniden üretmek için: `python3 scripts/build_weather.py`, `python3 scripts/build_cityterrain.py`.

### Oyunda veri etiketleri

| Etiket | Anlamı |
| --- | --- |
| Tipik yıl | Uydu ve yeniden analizden seçilmiş gerçek aylar. Saha ölçümü değildir |
| Sentetik yıl | Aylık ortalamadan üretilmiş saatler. Haritada seçilen her nokta için kullanılır |
| Kullanıcı verisi | Yüklenen CSV |
| Tahmin | Yakın saatlerin hatalı tahmini. Çekirdekte tanımlı, arayüzde henüz yok |

Fiyatlar: stüdyonun ve şehrin saatlik fiyatı **sentetiktir**, gerçek piyasa kaydı değildir. Biçimi oyunun Türkiye ve Finlandiya ayarından gelir.

## Teknik ve maliyet verisi

| Değer | Kaynak | Durum |
| --- | --- | --- |
| GES 691 $/kWp, kara RES 1.041 $/kW, batarya 192 $/kWh | IRENA, 2024 küresel ortalamaları | İkincil kaynaktan alındı, birincil raporla karşılaştırılmadı |
| ACSR direnci | Türk kataloğu, TS EN 50182, TEDAŞ MYD 96-014 | Kaynaklı |
| Reaktans, sığa, akım sınırı | pandapower 3.5 standart türleri (BSD-3) | 20 kV'dan 34,5 kV'a taşındı: varsayım |
| Dağıtım trafosu kayıpları | AB 548/2014 Kademe 2 mertebesi | Birincil metinle yeniden denetlenmedi |
| 34,5 ve 154 kV kademeleri | Türkiye şebeke uygulaması | Kaynaklı |
| Hat, trafo, yol, imar, okul, park bedelleri | – | Varsayım |
| Hane ve işyeri yükleri, saatlik profiller | – | Varsayım, ölçüm değil |
| Emisyon katsayıları (TR 0,42, FI 0,05 t/MWh) | – | Varsayım, yıl ve kaynak doğrulanmadı |

Rakip şirketler ve türbin modelleri kurgudur. Oyun gerçek bir şebekenin topolojisini göstermez ve hiçbir operasyonel sisteme bağlanmaz.

## Yazılım

three.js (MIT), MapLibre GL JS (BSD-3-Clause), CesiumJS (Apache 2.0), Firebase JS SDK (Apache 2.0), Vite (MIT). Doğrulamada kullanılan ve oyuna girmeyen araçlar: pvlib, pandapower, windpowerlib, numpy-financial, NREL PySAM.
