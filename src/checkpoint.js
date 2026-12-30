// Yerel dosya, bulut ve otomatik kayıt aynı gün görüntüsünü kullanır.
// Havanın 25 kopyası yerine yalnızca gece yarısı durumunu sakla.
const validHour=s=>Number.isInteger(s.hour) && s.hour>=0 && (s.hour<24 || (s.hour===24 && !!s.challenge?.result));
export function snapshot(state,day){
  const out={...state};
  delete out.checkpoint;
  if(day?.dayNo===state.dayNo && day.wxf?.length===25 && validHour(state)){
    const {wxf,...data}=day;
    out.checkpoint={v:1,weather:wxf[0],data};
  }
  return out;
}

// Eski sürümleri de kabul et, okunamayacak bir dosyayla sağlam kaydı değiştirme.
export function validGame(s,tech){
  const coords=t=>t && Number.isFinite(t.lat) && Math.abs(t.lat)<=90 && Number.isFinite(t.lon) && Math.abs(t.lon)<=180;
  if(!s || !Number.isFinite(s.money) || !Number.isSafeInteger(s.dayNo) || s.dayNo<1 ||
      (s.hour!=null&&!validHour(s)) || !coords(s.sel) || !s.sites || Array.isArray(s.sites) ||
      typeof s.sites!=="object" || !Array.isArray(s.plants) || !Array.isArray(s.log) ||
      !Array.isArray(s.hist) || !s.mSolar || typeof s.mSolar!=="object")return false;
  const site=id=>typeof id==="string" && Object.hasOwn(s.sites,id);
  if(s.sel.id!=null&&!site(s.sel.id))return false;
  if(!Object.entries(s.sites).every(([id,t])=>/^[a-zA-Z0-9_-]+$/.test(id)&&
      !Object.hasOwn(Object.prototype,id)&&coords(t)))return false;
  if(s.pins!=null&&(!Array.isArray(s.pins)||s.pins.length>2||!s.pins.every(coords)))return false;
  if(s.loans!=null&&(!Array.isArray(s.loans)||!s.loans.every(l=>l&&site(l.t)&&Number.isFinite(l.bal))))return false;
  return s.plants.every(p=>p&&site(p.t)&&Object.hasOwn(tech,p.k)&&Number.isFinite(p.mw)&&p.mw>0);
}

export function validDay(s,markets){
  const c=s.checkpoint,d=c?.data;
  return c?.v===1 && validHour(s) &&
    d?.dayNo===s.dayNo && d.st?.R && d.st.E && Number.isFinite(d.opening) &&
    Array.isArray(c.weather?.sys) && Array.isArray(s.wx?.sys) && s.desk &&
    markets.every(k=>Array.isArray(d[k]?.price) && Array.isArray(d[k]?.gen) && d[k].price.length===24 && d[k].gen.length===24 &&
      d[k].price.every(Number.isFinite) && d[k].gen.every(g=>g && typeof g==="object"));
}

// localStorage.setItem tek anahtar için atomiktir. Birden fazla anahtarda hata olursa
// sadece başarılı yazmaları ters sırada geri al. Kayıt kilidi bundan sonra alınır.
export function replaceEntries(storage,entries){
  const undo=[];
  try{
    for(const [key,value] of entries){
      const old=storage.getItem(key);
      storage.setItem(key,JSON.stringify(value));
      undo.push([key,old]);
    }
    return true;
  }catch{
    for(const [key,old] of undo.reverse()){
      try{if(old==null)storage.removeItem(key);else storage.setItem(key,old);}catch{/* disk unavailable */}
    }
    return false;
  }
}
