# Mimari

```
src/core/      Fizik, şebeke, batarya, finans, defter, tohumlu rastgelelik. Oyun ve arayüz bilmez.
src/city/      Şehir simülasyonu. engine.js: durum, act(), step(). Arayüzsüz çalışır.
src/studio/    Fizibilite modeli. Oyun çarpanı içermez.
src/ui/city/   Şehir arayüzü; view3d.js three.js sahnesi (src/city/view3d.js, models3d.js)
src/ui/studio/ Stüdyo arayüzü ve dosya çıktıları (CSV, Excel, JSON, SVG, yazdırma)
src/ui/cityMap.js  Kurulan şehirleri dünya haritasında gösterir (yalnızca okur)
src/*.js       Dünya haritası oyunu (önceki motor: state.js, sim.js, market.js …)
```

Bağımlılık tek yönlüdür: `ui → city | studio → core`.

## Kurallar

1. **Tek doğruluk kaynağı.** Şehir durumu düz bir JSON nesnesidir. Oyuncu kararı yalnızca `act()`, zaman yalnızca `step()` ile işler. `quote()` hiçbir şeyi değiştirmez; arayüzdeki her maliyet ve ret nedeni oradan gelir.
2. **Belirlenimcilik.** Rastgelelik tohumludur ve hava, piyasa, büyüme, olay, rakip için ayrı akışlardadır. Aynı tohum ve kararlar her hızda aynı sonucu verir.
3. **Para.** Her işlem kimliklidir ve iki tarafı toplamda sıfırdır. Aynı kimlik ikinci kez işlenmez.
4. **Uydurma sayı yok.** Güç akışı yakınsamazsa sonuç değil neden döner.
5. **Görüntü hesabı değiştirmez.** Bulut, yağmur, araç ve yaya süstür.

## Şehirde bir saat

Talep → kullanılabilir üretim → batarya, biyogaz, kısıntı ve adalar → güç akışı → kim enerjili → ana trafo ve dış alışveriş → para → kayıtlar. Gün sonunda işletme gideri, kredi, amortisman, vergi, büyüme, rakipler, ihale, kriz, yıldız.

## Kayıtlar

| Anahtar | İçerik |
| --- | --- |
| `wattlas-city-v2:<bölüm>:<yuva>` | Şehir; sürüm, sağlama ve `:bak` yedeği. Yuvalar: auto, 1, 2, 3 |
| `wattlas-city-v2:progress` | En iyi yıldızlar. Bölüm yeniden başlasa da silinmez |
| `wattlas-city-v2:atlas` | Dünya haritasının okuduğu küçük özet |
| `wattlas-studio-v1` | Stüdyo girdileri |
| `wattlas-city-v1` | Klasik şehir. Yalnızca okunur, yeni oyun buna yazmaz |
| `sebeke-…` | Dünya haritası oyunu; bu çalışmada biçimi değişmedi |

Bozuk kayıt yedeğe döner. Daha yeni sürümün kaydı açılmaz ve üstüne yazılmaz. Yeni sürüm adımı `migrate()` içine eklenir.

## Dünya ile şehir

Şehir açıkken dünya saati durur (`sebeke:hold` / `sebeke:release`). Şehrin parası ve enerjisi dünya şirketine **aktarılmaz**. Bu bilinçli bir sınırdır: iki motorun zaman ölçeği ve para tabanı farklıdır; bağlamak bedava para ya da çift gelir üretirdi. Birleştirme planı: [durum.md](durum.md).

## Kararlar

| Karar | Neden |
| --- | --- |
| Şehir motoru sıfırdan, eskisi "Klasik" olarak durur | Eski motor günlük ve sabit güçlüydü; kayıtlar ve bağlantılar bozulmadı |
| Saha verisi pakete gömülü (3 MB) | Sunucu ve anahtar gerekmez, çevrimdışı çalışır, her cihazda aynı sonuç |
| 1 gün = 1 ayın temsil günü | Bir oturumda dört mevsim; sapma ölçüldü ve testle sınırlandı |
| three.js yalnızca şehirde, isteğe bağlı yüklenir | Dünya haritasının açılışı ağırlaşmaz |
| Excel dosyası kendi yazıcımızla | Yeni bağımlılık yok |

## Yeni bölüm eklemek

1. `scripts/build_weather.py` içindeki `SITES` listesinde şehir var mı bak (30 bölümün 28'i hazır).
2. `scripts/build_cityterrain.py` içine alanı ekle, çalıştır.
3. `src/city/data.js` içinde `CHAPTERS` kaydını yaz, `PLANNED` listesinden çıkar.
4. `scripts/city_bot.mjs` içine plan ekle; `npm test` bölümün kazanılabildiğini üç başlangıçla dener.
