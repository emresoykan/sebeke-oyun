// --- Ülkeye özgü metinler: teklif bölgesi, gün öncesi borsası, izin makamı ---
// Fiyatı oyundaki piyasa belirler (config.js REG); burada yalnızca o piyasadaki ülkenin gerçek adları var. Tanımı olmayan
// ülkede genel metin kullanılır. Adlar birincil kaynaktan doğrulandı (30.11.2026; kaynak her satırın yanında).
import { REG } from "./config.js";
import { S } from "./state.js";

// z: gerçek teklif bölgesi (gün öncesi fiyatın oluştuğu bölge), x: gün öncesi borsası, g: oyunda hangi fiyata ayarlı (z'den
// farklıysa). Avrupa piyasası Almanya'ya, İberya İspanya'ya, İtalya Güney bölgesine, İskandinavya İsveç SE3'e göre ayarlı.
const DELU={z:"Almanya–Lüksemburg teklif bölgesi",x:"EPEX SPOT"};
const ZONE={
  TUR:{z:"Türkiye",x:"EPİAŞ"}, // GÖP'ü EPİAŞ işletir: https://www.epias.com.tr/gun-oncesi-piyasasi/giris/
  // DE/LU tek bölge; EPEX SPOT Almanya ve Fransa'da gün öncesi ihalesi yapar: https://www.epexspot.com/sites/default/files/download_center_files/Day-Ahead%20MRC%20Processes%20%2802.07.2019%29.pdf
  DEU:DELU,LUX:DELU,
  FRA:{z:"Fransa teklif bölgesi",x:"EPEX SPOT"}, // aynı kaynak (Core bölgesi: FR, DE/LU, AT, BE, NL, PL)
  // OMIE İspanya ve Portekiz için ayrı fiyat yayımlar (MIBEL; bölgeler çoğu saat birleşir): https://www.omie.es/en/market-results/daily/daily-market/day-ahead-price
  ESP:{z:"İspanya teklif bölgesi (MIBEL)",x:"OMIE"},PRT:{z:"Portekiz teklif bölgesi (MIBEL)",x:"OMIE"},
  // GME'nin gün öncesi piyasası (MGP) bölgeleri: Nord, Centro Nord, Centro Sud, Sud, Calabria, Sicilia, Sardegna: https://gme.mercatoelettrico.org/
  ITA:{z:"İtalya (yedi teklif bölgesi)",x:"GME",g:"Güney bölgesinin fiyatı"},
  // Nord Pool gün öncesi bölgeleri DK1–DK2, FI, NO1–NO5, SE1–SE4: https://data.nordpoolgroup.com/
  SWE:{z:"İsveç (dört teklif bölgesi, SE1–SE4)",x:"Nord Pool",g:"SE3 fiyatı"},
  NOR:{z:"Norveç (beş teklif bölgesi, NO1–NO5)",x:"Nord Pool",g:"İsveç SE3 fiyatı"},
  FIN:{z:"Finlandiya teklif bölgesi",x:"Nord Pool",g:"İsveç SE3 fiyatı"},
  DNK:{z:"Danimarka (iki teklif bölgesi, DK1–DK2)",x:"Nord Pool",g:"Almanya fiyatı"}
};
// Panel: noktanın elektriğini nereye sattığı. Türkiye ve tanımı olmayan ülkede oyundaki piyasanın adı
export function saleTxt(t){
  const n=REG[t.mreg].n,z=t.mreg!=="T"&&ZONE[t.a3];if(!z)return `${n} piyasasına satar`;
  const game=z.z.startsWith(n)&&!z.g?"":` (oyunda ${n} piyasası${z.g?", "+z.g:""})`;
  return `Satış: ${z.z}, ${z.x}${game}`;
}
// Noktanın gün öncesi borsası (bilinmiyorsa null)
export const exchangeOf=t=>(t&&ZONE[t.a3]||{}).x||null;

// İzin makamı ve izin adı (panel: "Satın aldıktan sonra izin gerekir: …"). Oyunda izin sahaya bir kez verilir; metin sahada
// kurulabilecek ana teknolojileri (rüzgâr, güneş) kapsar.
const PERMIT={
  // ÇED kararı Çevre, Şehircilik ve İklim Değişikliği Bakanlığı'nın (ÇED Yönetmeliği, tanımlar; RG 29.07.2022/31907): https://www.lexpera.com.tr/resmi-gazete/metin/cevresel-etki-degerlendirmesi-yonetmeligi-31907
  // orman izni Tarım ve Orman Bakanlığı'nın (Orman Kanunu md. 17/3 yönetmeliği): https://www.tarimorman.gov.tr/DKMP/Belgeler/MEVZUAT/2873%20Say%C4%B1l%C4%B1%20Milli%20Parklar%20Kanunu/4-)%20Orman%20Kanununun%2017%20Nci%20Maddesinin%20%C3%9C%C3%A7%C3%BCnc%C3%BC%20F%C4%B1kras%C4%B1n%C4%B1n%20Uygulanmas%C4%B1%20Hakk%C4%B1nda%20Y%C3%B6netmelik.pdf
  TUR:t=>`Çevre, Şehircilik ve İklim Değişikliği Bakanlığı (ÇED kararı)${t.ter==="f"?" ve Tarım ve Orman Bakanlığı (orman izni)":""}`,
  // rüzgâr: 50 m'den yüksek türbin BImSchG izni ister (4. BImSchV Ek 1, 1.6): https://igsvtu.lanuk.nrw.de/VTUP=6/dokus/601026.pdf
  // yetkili makam eyalet hukukuna göre (ör. Bavyera: Landratsamt ya da kreisfreie Stadt, Art. 1 BayImSchG): https://www.umweltpakt.bayern.de/luft/fachwissen/373/genehmigungsverfahren-nach-bimschg
  // güneş parkı: imar planı (Bebauungsplan) gerekir: https://www.ml.niedersachsen.de/download/189442 ; deniz (MEB): BSH https://www.bsh.de/DE/THEMEN/Offshore/Offshore-Vorhaben/Windparks/windparks.html
  DEU:t=>t.sea?"münhasır ekonomik bölgede BSH'nin (Federal Denizcilik ve Hidrografi Dairesi) onayı"
    :"rüzgâr türbininde eyaletin (Land) yetkili makamından BImSchG izni (Federal İmisyon Kontrol Yasası; 50 m'den yüksek türbin), güneş parkında belediyenin imar planı (Bebauungsplan) ve yapı izni",
  // ≤50 MW özerk topluluk, üstü ve karasuları devlet (MITECO): https://www.miteco.gob.es/es/energia/renovables/preguntas-frecuentes.html
  ESP:t=>t.sea?"Ekolojik Dönüşüm Bakanlığı'nın (MITECO) idari izni":"özerk topluluğun (comunidad autónoma) idari izni (50 MW'a kadar; üstünde Ekolojik Dönüşüm Bakanlığı, MITECO)",
  // DGEG lisans makamı; 1 MW üstü yenilenebilirde üretim lisansı: https://www.dgeg.gov.pt/pt/areas-setoriais/energia/energia-eletrica/producao-de-energia-eletrica/
  PRT:t=>t.sea?null:"DGEG'nin (Enerji ve Jeoloji Genel Müdürlüğü) üretim lisansı (licença de produção; 1 MW üstü)",
  // rüzgâr: valinin (préfet) çevre izni: https://www.ecologie.gouv.fr/politiques-publiques/eolien-terrestre ; güneş parkı: yapı izni
  // https://www.ecologie.gouv.fr/sites/default/files/documents/Guide%20instruction%20demandes%20autorisation%20urbanisme%20-%20PV%20au%20sol.pdf
  FRA:t=>t.sea?null:"rüzgârda valinin (préfet) çevre izni (autorisation environnementale), güneş parkında yapı izni (permis de construire)",
  // D.Lgs. 190/2024: büyük projede bölgenin tek izni, küçükte belediyede PAS: https://www.regione.toscana.it/-/autorizzazioni-rinnovabili-1
  ITA:t=>t.sea?null:"bölge yönetiminin (Regione) tek izni (autorizzazione unica), küçük projede belediyede basitleştirilmiş izin (PAS; D.Lgs. 190/2024)",
  // büyük rüzgâr parkı: miljöbalken izni (länsstyrelse) ve belediye onayı: https://www.lansstyrelsen.se/download/18.8cd5a1b19362fb4fc23914/1732539669359/Bilaga%201.pdf
  SWE:t=>t.sea?null:"büyük rüzgâr parkında il yönetiminin (länsstyrelse) çevre izni (miljöbalken) ve belediye onayı (kommunens tillstyrkan)",
  // 1 MW üstü karada rüzgâr NVE imtiyazı ister (energiloven), önce belediyenin imar planı: https://www.nve.no/konsesjon/konsesjonsbehandling-av-vindkraft-paa-land/soeke-om-konsesjon-for-vindkraftverk-paa-land/
  NOR:t=>t.sea?null:"rüzgârda NVE'nin (Norveç Su Kaynakları ve Enerji Müdürlüğü) imtiyaz izni (konsesjon, energiloven) ve belediyenin imar planı",
  // imar ve izinlere belediye karar verir; türbin yapı izni ister: https://www.ymparisto.fi/fi/rakennettu-ymparisto/kaavoitus-ja-alueidenkaytto/tuulivoimatietoa
  FIN:t=>t.sea?null:"belediyenin (kunta) imar planı ve yapı izni (rakennuslupa)",
  // karada rüzgârda plan ve çevre makamı belediye (miljøvurderingsloven izni): https://ens.dk/energikilder/vindmoeller-paa-land/saadan-opstiller-du-landvindmoeller
  DNK:t=>t.sea?null:"belediyenin (kommune) yerel imar planı ve çevresel değerlendirme izni (miljøvurderingsloven)",
  // federal arazide BLM geçiş hakkı izni: https://www.blm.gov/programs/lands-and-realty/rights-way
  USA:t=>t.sea?null:"eyalet ve yerel (county) izinleri; federal arazide BLM'nin geçiş hakkı izni (right-of-way grant)"
};
export function permitOf(t){
  const f=PERMIT[t.a3],x=f&&f(t);if(x)return x;
  return t.sea?"deniz alanı kullanım izni ve çevresel etki değerlendirmesi":"çevre izni (çevresel etki değerlendirmesi) ve yerel imar izni";
}

// Oyuncunun piyasaları: santrallerin sahaları, santral yoksa sahalar
const own=()=>{const ps=S.plants.map(p=>S.sites[p.t]).filter(Boolean);return ps.length?ps:Object.values(S.sites);};
// Gün öncesi masasının adı: hepsi Türkiye'deyse GÖP masası, değilse genel ad. Borsalar masanın etiketinde ayrıca yazılır
export const gopOnly=()=>{const o=own();return o.length>0&&o.every(t=>t.mreg==="T");};
export const deskName=()=>gopOnly()?"GÖP masası":"Gün öncesi masası";
export const deskExchanges=()=>[...new Set(own().map(exchangeOf).filter(Boolean))];
// Bir piyasaya özgü haber ve kartlar oyuncu için geçerli mi: o piyasada sahası var. none: hiç sahası yokken de geçerli say
// (oyunun açılışı; Türkiye haberleri yeni oyunda görünür)
export const hasMkt=m=>Object.values(S.sites).some(o=>o.mreg===m);
export const mktOn=m=>hasMkt(m)||!Object.keys(S.sites).length;
