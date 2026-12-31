// --- İletken, kablo ve trafo kitaplığı ---
// Türkiye'de dağıtım 36 kV ve altıdır; yaygın OG kademesi 34,5 kV, iletim 154 ve 400 kV (Elektrik Şebeke Yönetmeliği tanımları).
// r (Ω/km, 20 °C): Swallow…Hawk için Türk ACSR kataloğu (TS EN 50182 / TEDAŞ MYD 96-014). x, c, akım: aynı kesitteki EN 50182
// iletkeninin pandapower 3.5 "standard type" değeri (BSD-3); 34,5 kV direk geometrisi için yaklaşık (varsayım).
// Kablolar: NA2XS2Y (Al, XLPE), pandapower standart türü; 20 kV kablo değerinin 34,5 kV'a taşınması varsayım.
// cost: $/km, tahmin (kaynakla doğrulanmadı). fail: arıza/km·yıl, literatür mertebesinde varsayım.
export const LINES={
  raven:{n:"Raven 1/0 (54 mm²)",oh:1,kv:34.5,r:.536,x:.372,c:9.5,ka:.21,cost:42000,fail:.08},
  pigeon:{n:"Pigeon 3/0 (85 mm²)",oh:1,kv:34.5,r:.337,x:.35,c:10,ka:.31,cost:55000,fail:.08},
  hawk:{n:"Hawk 477 MCM (242 mm²)",oh:1,kv:34.5,r:.119,x:.32,c:11,ka:.645,cost:95000,fail:.07},
  xlpe95:{n:"NA2XS2Y 95 mm²",oh:0,kv:34.5,r:.313,x:.132,c:216,ka:.252,cost:130000,fail:.02},
  xlpe240:{n:"NA2XS2Y 240 mm²",oh:0,kv:34.5,r:.122,x:.112,c:304,ka:.421,cost:190000,fail:.02},
  ag120:{n:"NAYY 4×120 (AG)",oh:0,kv:.4,r:.225,x:.08,c:264,ka:.242,cost:60000,fail:.05},
  hv477:{n:"154 kV Hawk",oh:1,kv:154,r:.119,x:.39,c:9,ka:.645,cost:220000,fail:.01},
  hv1272:{n:"154 kV Pheasant 1272 MCM",oh:1,kv:154,r:.0451,x:.36,c:9.95,ka:1.15,cost:330000,fail:.01}
};
// Trafolar. Dağıtım (34,5/0,4): pfe ve pk AB 548/2014 Kademe 2 mertebesi (birincil metinle yeniden denetlenmedi), uk tipik.
// Güç trafoları: pandapower 25/40/63 MVA 110/20 kV türlerinden 154/34,5'e taşındı (varsayım).
export const TRAFOS={
  d400:{n:"400 kVA",s:.4,hv:34.5,lv:.4,uk:4,pk:3.25,pfe:.39,i0:.3,cost:16000},
  d1000:{n:"1000 kVA",s:1,hv:34.5,lv:.4,uk:6,pk:7.6,pfe:.69,i0:.25,cost:29000},
  d1600:{n:"1600 kVA",s:1.6,hv:34.5,lv:.4,uk:6,pk:12,pfe:1.08,i0:.2,cost:42000},
  d2500:{n:"2500 kVA",s:2.5,hv:34.5,lv:.4,uk:6,pk:18.5,pfe:1.58,i0:.2,cost:60000},
  p25:{n:"25 MVA 154/34,5",s:25,hv:154,lv:34.5,uk:12,pk:102.5,pfe:14,i0:.07,cost:1.1e6},
  p50:{n:"50 MVA 154/34,5",s:50,hv:154,lv:34.5,uk:16.2,pk:170,pfe:20,i0:.05,cost:1.7e6},
  p100:{n:"100 MVA 154/34,5",s:100,hv:154,lv:34.5,uk:18,pk:300,pfe:32,i0:.04,cost:2.6e6}
};
// Üç fazlı akım (kA) ve hat başına yaklaşık gerilim düşümü (%)
export const current=(mw,kv,pf=1)=>mw/(Math.sqrt(3)*kv*pf);
export const dropPct=(mw,mvar,km,l,kv=l.kv)=>100*(mw*l.r*km+mvar*l.x*km)/(kv*kv);
export const lineLoss=(mw,km,l,kv=l.kv,pf=1)=>3*current(mw,kv,pf)**2*l.r*km; // MW (kA², Ω)
