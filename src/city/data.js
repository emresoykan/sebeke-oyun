// --- Yaşayan şehir: bölümler, maliyetler, yük profilleri ---
// Para gerçek ölçekte ABD doları. Kaynaklı: santral ve batarya yatırımı (IRENA 2024; src/finance.js FIN). Diğer tutarlar, tüketimler ve
// işletme oranları VARSAYIM: gerçekçi mertebede seçildi, tek tek kaynakla doğrulanmadı (docs/veri-kaynaklari.md).
// Zaman: 1 oyun günü = 1 ayın temsil günü. Enerji ve para o ayın gün sayısıyla çarpılır; inşaat süreleri oyun saatiyle verilir.
import { T } from "../i18n.js";
import { TRAFOS } from "../core/lines.js";
export const ROADS=[null,
  {k:1,n:T("Stabilize yol","Gravel road"),cost:9000,maxLv:2,slope:22},
  {k:2,n:T("Asfalt yol","Asphalt road"),cost:42000,maxLv:3,slope:16},
  {k:3,n:T("Bulvar","Boulevard"),cost:120000,maxLv:4,slope:12}];
export const BRIDGE=5; // su üstünde yol maliyeti çarpanı
export const ZONES=[null,{k:"r",n:T("Konut","Homes"),cost:6000},{k:"c",n:T("Ticaret","Shops"),cost:8000},{k:"i",n:T("Sanayi","Industry"),cost:7000}];
// Saatlik profiller (ortalama 1); biçimler tipik, ölçüm değil
const norm=a=>{const m=a.reduce((x,y)=>x+y,0)/24;return a.map(x=>x/m);};
export const PROF={
  r:norm([.62,.54,.5,.48,.5,.6,.85,1.05,.95,.85,.8,.82,.88,.86,.84,.88,1,1.25,1.55,1.75,1.78,1.6,1.25,.88]),
  c:norm([.35,.32,.3,.3,.32,.4,.6,.95,1.35,1.55,1.65,1.7,1.7,1.68,1.66,1.62,1.55,1.5,1.45,1.3,1.1,.8,.55,.42]),
  i:norm([.72,.7,.7,.7,.74,.85,1.05,1.25,1.35,1.38,1.36,1.28,1.3,1.35,1.34,1.28,1.15,1.02,.95,.9,.88,.85,.8,.75]),
  s:norm([.3,.3,.3,.3,.3,.4,.8,1.6,2,2.1,2.1,2,1.9,1.9,1.8,1.4,.9,.6,.5,.4,.35,.3,.3,.3]),
  h:norm([.8,.78,.76,.76,.78,.84,.95,1.08,1.18,1.22,1.24,1.22,1.2,1.2,1.18,1.14,1.08,1.05,1.03,1,.96,.9,.86,.82]),
  e:norm([.35,.25,.2,.2,.25,.4,.7,1,1.1,1.15,1.2,1.3,1.35,1.3,1.25,1.3,1.5,1.8,1.9,1.7,1.35,1,.7,.5]),
  p:norm([1.6,1.6,1.6,1.6,1.6,1.2,.3,.2,.2,.2,.2,.2,.2,.2,.2,.2,.4,1.2,1.8,1.9,1.9,1.9,1.8,1.7]),
  f:norm([.95,.95,.95,.95,.95,1,1.03,1.05,1.05,1.05,1.05,1.05,1.05,1.05,1.05,1.05,1.03,1,1,1,.98,.97,.96,.95])
};
// Yapı düzeyleri (1 hücre = 1 ha). hh hane, kw ortalama yük, jobs çalışan
export const LEVELS={
  r:[null,{n:T("Müstakil evler","Houses"),hh:14,kw:4.6},{n:T("Sıra evler","Townhouses"),hh:36,kw:11.5},{n:T("Apartmanlar","Apartments"),hh:110,kw:34},{n:T("Yüksek konut","Towers"),hh:270,kw:82}],
  c:[null,{n:T("Dükkânlar","Shops"),jobs:18,kw:16},{n:T("Çarşı","High street"),jobs:60,kw:58},{n:T("Ofis ve AVM","Offices and mall"),jobs:210,kw:200}],
  i:[null,{n:T("Atölye","Workshop"),jobs:30,kw:45},{n:T("Fabrika","Factory"),jobs:90,kw:190},{n:T("Ağır sanayi","Heavy industry"),jobs:190,kw:620}]
};
export const PF=.95,LV_LOSS=.03,HH=3.1; // güç katsayısı, alçak gerilim kaybı, hane büyüklüğü (varsayım)
// Yerleştirilebilir tesisler. size hücre kenarı; h inşaat (oyun saati); slope en fazla eğim (%)
export const K={
  pvs:{n:T("Küçük GES","Small solar"),size:1,mwdc:.8,mw:.64,cost:553000,h:6,slope:18,om:9600,elec:1,grp:"gen",d:T("0,8 MWp · 1 ha","0.8 MWp · 1 ha")},
  pv:{n:T("GES","Solar plant"),size:2,mwdc:3.2,mw:2.6,cost:2211000,h:30,slope:16,om:38400,elec:1,grp:"gen",d:T("3,2 MWp · 4 ha","3.2 MWp · 4 ha")},
  wt:{n:T("Rüzgâr türbini","Wind turbine"),size:1,mw:3.4,turb:"t3",cost:3539000,h:54,slope:34,om:136000,elec:1,grp:"gen",gap:4,d:T("3,4 MW · 130 m rotor","3.4 MW · 130 m rotor")},
  bess:{n:T("Batarya","Battery"),size:1,mw:2,mwh:8,cost:1536000,h:20,slope:12,om:16000,elec:1,grp:"gen",d:T("2 MW · 8 MWh","2 MW · 8 MWh")},
  bio:{n:T("Biyogaz santrali","Biogas plant"),size:1,mw:1,cost:3242000,h:36,slope:12,om:120000,fuel:48,elec:1,grp:"gen",d:T("1 MW · sürekli","1 MW · dispatchable")},
  tr:{n:T("Dağıtım trafosu","Distribution transformer"),size:1,cost:0,h:2,slope:25,om:900,elec:1,grp:"net"},
  ev:{n:T("Şarj istasyonu","EV charging hub"),size:1,kw:180,cost:420000,h:12,slope:14,om:12000,grp:"soc",prof:"e",d:T("Araçlara satış 0,28 $/kWh","Sells at $0.28/kWh")},
  park:{n:T("Park","Park"),size:1,kw:2,cost:24000,h:6,slope:30,om:3000,grp:"soc",prof:"p",r:3.5},
  sch:{n:T("Okul","School"),size:1,kw:55,cost:190000,h:16,slope:14,om:9000,grp:"soc",prof:"s",r:6,d:T("Belediye ortaklığı, şirket payı","Shared with the municipality")},
  hos:{n:T("Hastane","Hospital"),size:2,kw:420,cost:780000,h:40,slope:12,om:30000,grp:"soc",prof:"h",r:11,crit:1,d:T("Kritik yük","Critical load")},
  tm:{n:T("Ana trafo merkezi","Main substation"),size:2,elec:1},
  fab:{n:T("Sanayi kampüsü","Industrial campus"),size:2,kw:2400,prof:"f",crit:0}
};
export const TR_KINDS={d400:{...TRAFOS.d400,cost:46000},d1000:{...TRAFOS.d1000,cost:64000},d1600:{...TRAFOS.d1600,cost:82000},d2500:{...TRAFOS.d2500,cost:108000}};
export const TR_R=3.2; // trafonun beslediği yarıçap (hücre, ~320 m AG hattı)
export const LINE_KINDS=["pigeon","hawk","xlpe95","xlpe240"];
export const EV_PRICE=280;
export const TM_UP={cost:1450000,h:36,mva:25,conn:12};
export const EXTRA={track:.1,topcon:.04}; // izleyici ve çift yüzlü panel yatırım farkı (varsayım)
export const FINC={rate:.086,over:.18,tenor:10,ltv:.65,dscr:1.15,tax:.25,dep:20,salvage:.55,netFee:11,staff:7000};
// Ülke piyasası. base $/MWh; hr saatlik biçim (Türkiye: oyunun kalibre edilmiş BASE profili, src/config.js); mon aylık talep
const HR_T=norm([2600,2450,2350,2300,2300,2400,2700,2950,3050,3000,2900,2850,2800,2800,2850,2950,3100,3300,3400,3400,3300,3150,2950,2750]);
const HR_F=norm([.72,.68,.66,.66,.7,.85,1.12,1.35,1.4,1.25,1.12,1.02,.96,.9,.88,.92,1.05,1.25,1.4,1.38,1.2,1.02,.88,.78]);
export const MARKETS={
  T:{n:T("Türkiye","Türkiye"),base:66,hr:HR_T,mon:[.954,.951,.995,.916,1.025,.979,1.132,1.141,1.052,1.012,.999,.951],dip:.3,vol:.1,min:0,max:220,tariff:108,co2:.42,tax:.25},
  F:{n:T("Finlandiya","Finland"),base:52,hr:HR_F,mon:[1.5,1.6,1.05,.75,.7,.55,.6,.8,.95,1.05,1.15,1.35],dip:.35,vol:.38,min:-20,max:600,tariff:132,co2:.05,tax:.2}
};
// Bölümler. tm/vil/gate: [satır, sütun]; hedefler goals içinde ölçülür. start: ay (0-11)
const C=(o)=>o;
export const CHAPTERS=[
  C({id:"konya",no:1,n:"Konya",t:T("İlk ışık","First light"),market:"T",wx:"konya",cash:3.4e6,tm:[12,25],vil:[12,16],gate:[14,27],start:4,mva:25,conn:8,rivals:2,heat:.012,cool:.012,
    d:T("Ova güneşli, köy karanlık. İlk santralini kur, hattı çek, mahalleyi aydınlat.","The plain is sunny, the village is dark. Build your first plant, run the line, light the homes."),
    p:T("Öğlen fazlası var, akşam zirvesinde yok.","Surplus at noon, none at the evening peak."),
    stars:[["pop",2000],["ren",60,"avail",99],["worth",5.5e6,"loop",1]]}),
  C({id:"balikesir",no:2,n:"Balıkesir",t:T("Rüzgârın gücü","Power of the wind"),market:"T",wx:"balikesir",cash:5.2e6,tm:[13,25],vil:[15,13],gate:[14,27],start:2,mva:25,conn:14,rivals:2,heat:.011,cool:.01,
    d:T("Kapıdağ kıstağında rüzgâr sırtlarda, yük kıyıda. Uzun hattın kaybını ve fırtınayı yönet.","On the Kapıdağ isthmus the wind blows on the ridges and the load sits on the coast. Manage long lines and storms."),
    p:T("Sırttaki türbinler uzun hat ve yüksek gerilim ister; fırtına havai hattı devirir.","Ridge turbines need long lines and strong voltage; storms bring down overhead lines."),
    stars:[["pop",2500],["windmw",10,"avail",98.5],["worth",13e6,"rival",1]]}),
  C({first:"wt",id:"helsinki",no:3,n:"Helsinki",t:T("Kışa hazırlık","Ready for winter"),market:"F",wx:"helsinki",cash:6.5e6,tm:[13,3],vil:[18,9],gate:[16,0],start:7,mva:25,conn:10,rivals:2,heat:.03,cool:.004,
    d:T("Östersundom'da yaz uzun, kış karanlık. Isıtma yükü güneşin olmadığı aylarda zirve yapar.","In Östersundom summer is long and winter is dark. Heating load peaks when there is no sun."),
    p:T("Aralıkta GES neredeyse durur; fiyatlar sıçrar.","Solar nearly stops in December and prices spike."),
    stars:[["pop",3000],["winter",60,"avail",99],["worth",15e6,"batt",16]]}),
  C({id:"izmir",no:4,n:"İzmir",t:T("Kıyı şebekesi","Coastal grid"),market:"T",wx:"izmir",cash:6e6,tm:[20,8],vil:[11,14],gate:[27,17],start:4,mva:25,conn:10,rivals:3,heat:.006,cool:.022,summer:1.7,
    d:T("Çeşme yarımadasında yazın nüfus ve klima yükü katlanır. Kıyıda toprak pahalı, havai hat istenmez.","On the Çeşme peninsula the summer crowd multiplies the load. Coastal land is scarce and overhead lines are unwelcome."),
    p:T("Temmuz–ağustos yükü kışın iki katı; kıyı mahallelerinde yalnızca yeraltı kablosu.","July–August load doubles; only underground cable is allowed near the coast."),
    ugCoast:1,stars:[["pop",4000],["peak",4,"avail",99],["worth",13e6,"batt",16]]}),
  C({first:"wt",id:"istanbul",no:5,n:"İstanbul",t:T("Büyük talep","Big demand"),market:"T",wx:"istanbul",cash:9e6,tm:[21,13],vil:[12,16],gate:[27,20],start:3,mva:25,conn:8,rivals:3,heat:.013,cool:.014,grow:1.7,
    d:T("Arnavutköy kıyısında nüfus hızla artıyor. Bağlantı kapasitesi dar, rakipler kalabalık.","On the Arnavutköy coast the population is surging. Grid connection is tight and rivals are many."),
    p:T("Yük üretimden hızlı büyür; ana trafo ve bağlantı izni darboğazdır.","Load grows faster than supply; the main transformer and connection permits are the bottleneck."),
    stars:[["pop",5500],["avail",99.3,"loop",1],["worth",20e6,"rival",1]]})
];
// Tasarlanmış, henüz oynanamayan bölümler (hava verisi hazır; arazi ve denge çalışması yapılmadı)
export const PLANNED=[["antalya",6,"Antalya",T("Yaz zirvesi","Summer peak")],["erzurum",7,"Erzurum",T("Soğuk hava","Cold snap")],["berlin",8,"Berlin",T("Sanayi dönüşümü","Industrial shift")],["amsterdam",9,"Amsterdam",T("Deniz rüzgârı","Offshore wind")],["madrid",10,"Madrid",T("Güneş imparatorluğu","Solar empire")],["oslo",11,"Oslo",T("Su ve enerji","Water and power")],["londra",12,T("Londra","London"),T("Değişken hava","Changeable weather")],["dubai",13,"Dubai",T("Çölün elektriği","Desert power")],["kahire",14,T("Kahire","Cairo"),T("Hızlı büyüme","Rapid growth")],["nairobi",15,"Nairobi",T("Kırsal elektrifikasyon","Rural electrification")],["mumbai",16,"Mumbai",T("Muson mevsimi","Monsoon")],["tokyo",17,"Tokyo",T("Yoğun şehir","Dense city")],["seul",18,T("Seul","Seoul"),T("Teknoloji merkezi","Tech hub")],["pekin",19,T("Pekin","Beijing"),T("Büyük dönüşüm","Great transition")],["sidney",20,T("Sidney","Sydney"),T("Uzak mesafeler","Long distances")],["losangeles",21,"Los Angeles",T("Dilimlere ayrılan talep","Time-of-use demand")],["newyork",22,"New York",T("Kesintisiz şehir","The city that never blacks out")],["toronto",23,"Toronto",T("Kış krizi","Winter crisis")],["saopaulo",24,"São Paulo",T("Sanayi ve su","Industry and water")],["santiago",25,"Santiago",T("Dağların ötesi","Beyond the mountains")],["capetown",26,"Cape Town",T("Kaynak dengesi","Balancing resources")],["reykjavik",27,"Reykjavik",T("Jeotermal güç","Geothermal power")],["singapur",28,T("Singapur","Singapore"),T("Sınırlı arazi","Limited land")],[null,29,T("Avrupa","Europe"),T("Kıtalararası enerji","Continental energy")],[null,30,T("Dünya","World"),T("Küresel enerji imparatorluğu","Global energy empire")]];
export const RIVALS=[
  {id:"a",n:"Anka Enerji",c:"#c8553d",wacc:.095,margin:.07,style:"pv"},
  {id:"b",n:"Boreas Güç",c:"#5b6bbf",wacc:.088,margin:.1,style:"wt"},
  {id:"d",n:"Delta Elektrik",c:"#8a5a9e",wacc:.1,margin:.05,style:"mix"}];
export const LEVEL_NAMES=[T("Oyuncu","Player"),T("Profesyonel","Professional"),T("Mühendislik","Engineering")];
export const chapter=id=>CHAPTERS.find(c=>c.id===id);
