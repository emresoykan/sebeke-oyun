// The notice for the web edition. Update every language in locales.json with the English text.
const updated = Date.UTC(2027, 0, 1);

export function privacy(L, lang) {
  const p = (...text) => `<p>${text.join(" ")}</p>`;
  const date = new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(updated);
  const removal = L(
    "Şifreli kopyayı silmek için Kasa’daki “{vault}”, haftalık sonuçları silmek için Wattlas Academy ayarlarındaki “{season}” düğmesini kullanın. Tarayıcınızda bu sitenin verilerini temizlemek, Wattlas Play oyun kayıtları dahil burada saklanan her şeyi siler. İndirdiğiniz dosyaları kaydettiğiniz yerden ayrıca silin.",
    "Use “{vault}” in Vault to delete the encrypted copy and “{season}” in Wattlas Academy settings to delete weekly results. Clearing this site’s data in your browser removes everything stored here, including Wattlas Play saves. Delete downloaded files separately wherever you saved them.",
  )
    .replace("{vault}", L("Yerel kaydı sil", "Erase local save"))
    .replace("{season}", L("Sezonu temizle", "Clear season"));
  return `<article class="policy">
<p class="hint">VIRTENS Energy Finance · ${L("Güncelleme", "Updated")}: ${date}</p>
<h2>${L("Proje verileri", "Project data")}</h2>
${p(L("Tüm simülasyonları hesap açmadan kullanabilirsiniz. Hesaplamalar ve içe aktardığınız projeler cihazınızda kalır. Reklam, analiz hizmeti, bulut yedeği veya çevrimiçi sıralama yoktur. Uygulama hiçbir projeyi ya da puanı sunucuya göndermez.", "You can use every simulation without an account. Calculations and imported projects stay on your device. There is no advertising, analytics service, cloud backup or online leaderboard. The app never uploads a project or score."))}
${p(L("Site GitHub Pages üzerinde barındırılır. GitHub, ziyaretçilerin IP adreslerini güvenlik amacıyla kaydeder. Tarayıcınız, uygulama çevrimdışı da çalışsın diye dosyalarını önbelleğe alır. Paylaşılan vaka bağlantıları yalnızca herkese açık vakayı ve stres ayarlarını içerir.", "The site is hosted on GitHub Pages. GitHub logs visitors’ IP addresses for security. Your browser caches application files so the app also works offline. Shared case links contain only the public case and its stress settings."))}
<h2>${L("Projeyi saklama", "Keeping a project")}</h2>
${p(L("Kasa kapalıysa sayfayı kapatmak veya yenilemek çalışmanızı silebilir. Kasa, bu cihazda tek bir özel portföyü şifreli saklar ve açık olduğu sürece değişiklikleri otomatik kaydeder.", "Without Vault, closing or reloading the page can lose your work. Vault keeps one encrypted private portfolio on this device and saves changes automatically while unlocked."))}
${p(L("32 karakterli anahtarı bir parola yöneticisinde saklayın. Kaybolursa biz de kurtaramayız. Cihazınızı birine vermeden önce kasayı kilitleyin. Kasa, ele geçirilmiş veya kilidi açık bir cihazı korumaz. Dil seçiminiz ve haftalık örnek sonuçlarınız ayrıca şifresiz saklanır.", "Keep the 32-character key in a password manager. We cannot recover a lost key. Lock Vault before lending your device. Vault does not protect a compromised or unlocked device. Your language and weekly sample results are stored separately without encryption."))}
<h2>${L("Paylaşım ve bağlantılar", "Sharing and links")}</h2>
${p(L("JSON dosyaları projelerin gerçek adlarını içerir. PDF, Excel, JSON ve görsel dosyaları şifresizdir. Her dosyayı paylaşmadan önce gözden geçirin. Düello bağlantıları yalnızca örnek haftayı ve kararları içerir.", "JSON files include the original project names. PDF, Excel, JSON and image files are unencrypted. Review each file before sharing it. Duel links contain only the sample week and decisions."))}
${p(L("Dış bağlantılar başka siteleri açar. Bu sitelerin işletmecileri IP adresinizi ve girdiğiniz bilgileri görebilir.", "External links open other sites. Their operators can see your IP address and any details you submit."))}
<h2>${L("Verilerinizi silme", "Deleting your data")}</h2>
${p(removal)}
<h2>${L("Yardım", "Help")}</h2>
${p(L("Modelle ilgili sorular için Yöntem sayfasını açın. İçe aktarma sorunlarında Excel şablonuyla, tek para birimi ve tek yılla başlayın.", "For questions about the model, open Method. For import problems, start with the Excel template, one currency and one year."), L("Teknik konular ve gizlilik için bize yazın:", "For technical or privacy questions, write to us:"), '<a dir="ltr" href="mailto:contact@virtens.com?subject=VIRTENS%20Energy%20Finance">contact@virtens.com</a>')}
${p(L("Yalnızca uygulama sürümünü ve cihaz modelini ekleyin. Anahtar, gizli dosya veya hassas finansal veri göndermeyin.", "Include only the app version and device model. Never send keys, confidential files or sensitive financial data."))}
${p(L("Bu simülatör eğitim ve ön değerlendirme içindir. Hukuki temerrüdü belirlemez, temettü dağıtımına izin vermez ve yatırım tavsiyesi değildir.", "This simulator is for education and preliminary analysis. It cannot establish a legal default, authorize dividends or give investment advice."))}
</article>`;
}
