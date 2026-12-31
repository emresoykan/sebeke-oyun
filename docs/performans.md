# Performans raporu

Tarih: 31.12.2026. Ortam: 4 çekirdekli sanal sunucu, 2,3 GHz Xeon, **ekran kartı yok** (yazılımla çizim). Bu yüzden gerçek telefon ve bilgisayarlarda kare hızı **ölçülmedi**; 60/30 kare hedefinin tuttuğu iddia edilemez.

Ölçüm: `node scripts/bench_core.mjs`.

## Hesap

| İş | Süre |
| --- | --- |
| Dallanan ağ, 100 / 1.000 / 10.000 düğüm | 0,8 / 5,7 / 66 ms |
| Halkalı ağ (Newton-Raphson), 100 / 1.000 / 10.000 düğüm | 1,8 / 69 / 4.390 ms |
| Şehrin bir saati (50–62 yapı) | 0,6–1,5 ms |
| Stüdyo: dört seçenek, 8.760 saat | 70 ms |
| Stüdyo: 480 denemelik risk | 830 ms (arayüzde parça parça, ekran donmaz) |

10.000 düğümlü halkalı ağ gerçek zamanlı değildir. Oyundaki şehirler birkaç yüz düğümün altında kalır. Büyük bölge şebekesi için hesap işçiye taşınmalı ve eleme iyileştirilmelidir.

## Görüntü (işlemci tarafı)

| | Konya | İstanbul |
| --- | --- | --- |
| Sahne hazırlığı (kare başına) | 0,7–0,8 ms | 0,7–0,8 ms |
| Çizim çağrısı | 53 | 85 |
| Üçgen | 172 bin | 251 bin |

"Hafif grafik" ayarı gölge ve çözünürlüğü düşürür. 100, 1.000 ve 10.000 binalı sahne denemesi yapılmadı; şehir alanı 28 × 28 hücreyle sınırlıdır.

## Yükleme

| Parça | Sıkıştırılmış |
| --- | --- |
| Ana paket (dünya haritası) | 1,2 MB |
| three.js | 144 KB |
| Şehir | 111 KB |
| Stüdyo | 18 KB |

Şehir, three.js ve stüdyo ilk açılışta inmez. Bir şehrin saatlik havası 88 KB'tır. Başla düğmesinden ilk ışığa yönlendirmeli akışla 25 saniye.

Ana paketin büyüklüğü bu çalışmadan önce de vardı ve en önemli yükleme sorunudur.
