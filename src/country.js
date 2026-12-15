// --- Ülkeye özgü metinler: teklif bölgesi, gün öncesi borsası, izin makamı ---
// Fiyatı oyundaki piyasa belirler (config.js REG); burada yalnızca o piyasadaki ülkenin gerçek adları var. Tanımı olmayan
// ülkede genel metin kullanılır. Adlar birincil kaynaktan doğrulandı (30.11.2026; kaynak her satırın yanında).
import { REG } from "./config.js";
import { S } from "./state.js";
import { T } from "./i18n.js";

// z: gerçek teklif bölgesi (gün öncesi fiyatın oluştuğu bölge), x: gün öncesi borsası, g: oyunda hangi fiyata ayarlı (z'den
// farklıysa). Avrupa piyasası Almanya'ya, İberya İspanya'ya, İtalya Güney bölgesine, İskandinavya İsveç SE3'e göre ayarlı.
const DELU={z:T("Almanya–Lüksemburg teklif bölgesi","Germany–Luxembourg bidding zone"),x:"EPEX SPOT"};
const ZONE={
  TUR:{z:"Türkiye",x:"EPİAŞ"}, // GÖP'ü EPİAŞ işletir: https://www.epias.com.tr/gun-oncesi-piyasasi/giris/
  // DE/LU tek bölge; EPEX SPOT Almanya ve Fransa'da gün öncesi ihalesi yapar: https://www.epexspot.com/sites/default/files/download_center_files/Day-Ahead%20MRC%20Processes%20%2802.07.2019%29.pdf
  DEU:DELU,LUX:DELU,
  FRA:{z:T("Fransa teklif bölgesi","France bidding zone"),x:"EPEX SPOT"}, // aynı kaynak (Core bölgesi: FR, DE/LU, AT, BE, NL, PL)
  // OMIE İspanya ve Portekiz için ayrı fiyat yayımlar (MIBEL; bölgeler çoğu saat birleşir): https://www.omie.es/en/market-results/daily/daily-market/day-ahead-price
  ESP:{z:T("İspanya teklif bölgesi (MIBEL)","Spain bidding zone (MIBEL)"),x:"OMIE"},PRT:{z:T("Portekiz teklif bölgesi (MIBEL)","Portugal bidding zone (MIBEL)"),x:"OMIE"},
  // GME'nin gün öncesi piyasası (MGP) bölgeleri: Nord, Centro Nord, Centro Sud, Sud, Calabria, Sicilia, Sardegna: https://gme.mercatoelettrico.org/
  ITA:{z:T("İtalya (yedi teklif bölgesi)","Italy (seven bidding zones)"),x:"GME",g:T("Güney bölgesinin fiyatı","South zone price")},
  // Nord Pool gün öncesi bölgeleri DK1–DK2, FI, NO1–NO5, SE1–SE4: https://data.nordpoolgroup.com/
  SWE:{z:T("İsveç (dört teklif bölgesi, SE1–SE4)","Sweden (four bidding zones, SE1–SE4)"),x:"Nord Pool",g:T("SE3 fiyatı","SE3 price")},
  NOR:{z:T("Norveç (beş teklif bölgesi, NO1–NO5)","Norway (five bidding zones, NO1–NO5)"),x:"Nord Pool",g:T("İsveç SE3 fiyatı","Sweden SE3 price")},
  FIN:{z:T("Finlandiya teklif bölgesi","Finland bidding zone"),x:"Nord Pool",g:T("İsveç SE3 fiyatı","Sweden SE3 price")},
  DNK:{z:T("Danimarka (iki teklif bölgesi, DK1–DK2)","Denmark (two bidding zones, DK1–DK2)"),x:"Nord Pool",g:T("Almanya fiyatı","Germany price")}
};
// Panel: noktanın elektriğini nereye sattığı. Türkiye ve tanımı olmayan ülkede oyundaki piyasanın adı
export function saleTxt(t){
  const n=REG[t.mreg].n,z=t.mreg!=="T"&&ZONE[t.a3];if(!z)return T(`${n} piyasasına satar`,`Sells to the ${n} market`);
  const game=z.z.startsWith(n)&&!z.g?"":T(` (oyunda ${n} piyasası${z.g?", "+z.g:""})`,` (in the game: ${n} market${z.g?", "+z.g:""})`);
  return T(`Satış: ${z.z}, ${z.x}${game}`,`Sells to: ${z.z}, ${z.x}${game}`);
}
// Noktanın gün öncesi borsası (bilinmiyorsa null)
export const exchangeOf=t=>(t&&ZONE[t.a3]||{}).x||null;

// İzin makamı ve izin adı (panel: "Satın aldıktan sonra izin gerekir: …"). Oyunda izin sahaya bir kez verilir; metin sahada
// kurulabilecek ana teknolojileri (rüzgâr, güneş) kapsar.
const PERMIT={
  // ÇED kararı Çevre, Şehircilik ve İklim Değişikliği Bakanlığı'nın (ÇED Yönetmeliği, tanımlar; RG 29.07.2022/31907): https://www.lexpera.com.tr/resmi-gazete/metin/cevresel-etki-degerlendirmesi-yonetmeligi-31907
  // orman izni Tarım ve Orman Bakanlığı'nın (Orman Kanunu md. 17/3 yönetmeliği): https://www.tarimorman.gov.tr/DKMP/Belgeler/MEVZUAT/2873%20Say%C4%B1l%C4%B1%20Milli%20Parklar%20Kanunu/4-)%20Orman%20Kanununun%2017%20Nci%20Maddesinin%20%C3%9C%C3%A7%C3%BCnc%C3%BC%20F%C4%B1kras%C4%B1n%C4%B1n%20Uygulanmas%C4%B1%20Hakk%C4%B1nda%20Y%C3%B6netmelik.pdf
  TUR:t=>T(`Çevre, Şehircilik ve İklim Değişikliği Bakanlığı (ÇED kararı)${t.ter==="f"?" ve Tarım ve Orman Bakanlığı (orman izni)":""}`,
    `EIA (ÇED) decision from the Ministry of Environment, Urbanisation and Climate Change${t.ter==="f"?" and a forest permit from the Ministry of Agriculture and Forestry":""}`),
  // rüzgâr: 50 m'den yüksek türbin BImSchG izni ister (4. BImSchV Ek 1, 1.6): https://igsvtu.lanuk.nrw.de/VTUP=6/dokus/601026.pdf
  // yetkili makam eyalet hukukuna göre (ör. Bavyera: Landratsamt ya da kreisfreie Stadt, Art. 1 BayImSchG): https://www.umweltpakt.bayern.de/luft/fachwissen/373/genehmigungsverfahren-nach-bimschg
  // güneş parkı: imar planı (Bebauungsplan) gerekir: https://www.ml.niedersachsen.de/download/189442 ; deniz (MEB): BSH https://www.bsh.de/DE/THEMEN/Offshore/Offshore-Vorhaben/Windparks/windparks.html
  DEU:t=>t.sea?T("münhasır ekonomik bölgede BSH'nin (Federal Denizcilik ve Hidrografi Dairesi) onayı","approval from the BSH (Federal Maritime and Hydrographic Agency) in the exclusive economic zone")
    :T("rüzgâr türbininde eyaletin (Land) yetkili makamından BImSchG izni (Federal İmisyon Kontrol Yasası; 50 m'den yüksek türbin), güneş parkında belediyenin imar planı (Bebauungsplan) ve yapı izni","for wind turbines, a BImSchG permit (Federal Immission Control Act; turbines over 50 m) from the competent state (Land) authority; for solar parks, the municipality's zoning plan (Bebauungsplan) and a building permit"),
  // ≤50 MW özerk topluluk, üstü ve karasuları devlet (MITECO): https://www.miteco.gob.es/es/energia/renovables/preguntas-frecuentes.html
  ESP:t=>t.sea?T("Ekolojik Dönüşüm Bakanlığı'nın (MITECO) idari izni","administrative authorisation from the Ministry for the Ecological Transition (MITECO)"):T("özerk topluluğun (comunidad autónoma) idari izni (50 MW'a kadar; üstünde Ekolojik Dönüşüm Bakanlığı, MITECO)","administrative authorisation from the autonomous community (comunidad autónoma) up to 50 MW; above that, from the Ministry for the Ecological Transition (MITECO)"),
  // DGEG lisans makamı; 1 MW üstü yenilenebilirde üretim lisansı: https://www.dgeg.gov.pt/pt/areas-setoriais/energia/energia-eletrica/producao-de-energia-eletrica/
  PRT:t=>t.sea?null:T("DGEG'nin (Enerji ve Jeoloji Genel Müdürlüğü) üretim lisansı (licença de produção; 1 MW üstü)","generation licence (licença de produção; above 1 MW) from the DGEG (Directorate-General for Energy and Geology)"),
  // rüzgâr: valinin (préfet) çevre izni: https://www.ecologie.gouv.fr/politiques-publiques/eolien-terrestre ; güneş parkı: yapı izni
  // https://www.ecologie.gouv.fr/sites/default/files/documents/Guide%20instruction%20demandes%20autorisation%20urbanisme%20-%20PV%20au%20sol.pdf
  FRA:t=>t.sea?null:T("rüzgârda valinin (préfet) çevre izni (autorisation environnementale), güneş parkında yapı izni (permis de construire)","for wind, an environmental permit (autorisation environnementale) from the prefect (préfet); for solar parks, a building permit (permis de construire)"),
  // D.Lgs. 190/2024: büyük projede bölgenin tek izni, küçükte belediyede PAS: https://www.regione.toscana.it/-/autorizzazioni-rinnovabili-1
  ITA:t=>t.sea?null:T("bölge yönetiminin (Regione) tek izni (autorizzazione unica), küçük projede belediyede basitleştirilmiş izin (PAS; D.Lgs. 190/2024)","single authorisation (autorizzazione unica) from the regional government (Regione); for small projects, a simplified permit from the municipality (PAS; D.Lgs. 190/2024)"),
  // büyük rüzgâr parkı: miljöbalken izni (länsstyrelse) ve belediye onayı: https://www.lansstyrelsen.se/download/18.8cd5a1b19362fb4fc23914/1732539669359/Bilaga%201.pdf
  SWE:t=>t.sea?null:T("büyük rüzgâr parkında il yönetiminin (länsstyrelse) çevre izni (miljöbalken) ve belediye onayı (kommunens tillstyrkan)","for large wind farms, an environmental permit (miljöbalken) from the county administrative board (länsstyrelse) and municipal approval (kommunens tillstyrkan)"),
  // 1 MW üstü karada rüzgâr NVE imtiyazı ister (energiloven), önce belediyenin imar planı: https://www.nve.no/konsesjon/konsesjonsbehandling-av-vindkraft-paa-land/soeke-om-konsesjon-for-vindkraftverk-paa-land/
  NOR:t=>t.sea?null:T("rüzgârda NVE'nin (Norveç Su Kaynakları ve Enerji Müdürlüğü) imtiyaz izni (konsesjon, energiloven) ve belediyenin imar planı","for wind, a licence (konsesjon, energiloven) from the NVE (Norwegian Water Resources and Energy Directorate) and the municipality's zoning plan"),
  // imar ve izinlere belediye karar verir; türbin yapı izni ister: https://www.ymparisto.fi/fi/rakennettu-ymparisto/kaavoitus-ja-alueidenkaytto/tuulivoimatietoa
  FIN:t=>t.sea?null:T("belediyenin (kunta) imar planı ve yapı izni (rakennuslupa)","the municipality's (kunta) zoning plan and building permit (rakennuslupa)"),
  // karada rüzgârda plan ve çevre makamı belediye (miljøvurderingsloven izni): https://ens.dk/energikilder/vindmoeller-paa-land/saadan-opstiller-du-landvindmoeller
  DNK:t=>t.sea?null:T("belediyenin (kommune) yerel imar planı ve çevresel değerlendirme izni (miljøvurderingsloven)","the municipality's (kommune) local plan and environmental assessment permit (miljøvurderingsloven)"),
  // federal arazide BLM geçiş hakkı izni: https://www.blm.gov/programs/lands-and-realty/rights-way
  USA:t=>t.sea?null:T("eyalet ve yerel (county) izinleri; federal arazide BLM'nin geçiş hakkı izni (right-of-way grant)","state and local (county) permits; on federal land, a BLM right-of-way grant")
};
export function permitOf(t){
  const f=PERMIT[t.a3],x=f&&f(t);if(x)return x;
  return t.sea?T("deniz alanı kullanım izni ve çevresel etki değerlendirmesi","sea area use permit and environmental impact assessment"):T("çevre izni (çevresel etki değerlendirmesi) ve yerel imar izni","environmental permit (environmental impact assessment) and local zoning permit");
}

// Oyuncunun piyasaları: santrallerin sahaları, santral yoksa sahalar
const own=()=>{const ps=S.plants.map(p=>S.sites[p.t]).filter(Boolean);return ps.length?ps:Object.values(S.sites);};
// Santrallerin hepsi Türkiye'de mi: masadaki terimler (GÖP teklifi, PTF) buna göre (desk.js). Masanın adı her durumda
// "Gün öncesi masası" (sekme ve düğmelerde tutarlı); borsa (EPİAŞ GÖP, EPEX SPOT…) masanın etiketinde ayrıca yazılır
export const gopOnly=()=>{const o=own();return o.length>0&&o.every(t=>t.mreg==="T");};
export const deskName=()=>T("Gün öncesi masası","Day-ahead desk");
export const deskExchanges=()=>[...new Set(own().map(exchangeOf).filter(Boolean))];
// Bir piyasaya özgü haber ve kartlar oyuncu için geçerli mi: o piyasada sahası var. none: hiç sahası yokken de geçerli say
// (oyunun açılışı; Türkiye haberleri yeni oyunda görünür)
export const hasMkt=m=>Object.values(S.sites).some(o=>o.mreg===m);
export const mktOn=m=>hasMkt(m)||!Object.keys(S.sites).length;
