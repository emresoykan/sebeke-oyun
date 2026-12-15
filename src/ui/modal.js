// --- Pencere sırası: olay kartı, gün öncesi masası, ilk satış kartı ve hedef (kilometre taşı) pencereleri tek tek açılır ---
// Kuyrukta pencere varken oyun bekler (main.js held); kuyruk boşalınca önceki hızla sürer. Bekletme kuyruk boyunca bir kez
// sayılır: art arda iki pencere de oyunu yalnızca bir kez durdurur, sonuncusu kapanınca bir kez bırakır.
// Oyuncunun kendi açtığı bir pencere (sürüm notları, sözlük, profil, ayarlar…) açıksa sıradaki pencere o kapanana kadar
// bekler: pencereler üst üste binmez. Kuyruktaki pencerenin içinden açılan sözlük gibi pencereler bundan etkilenmez
// (kuyruk o sırada açık pencerenin kapanmasını bekliyordur).
const hold=v=>window.dispatchEvent(new CustomEvent(v?"sebeke:hold":"sebeke:release"));
const q=[];let busy=false,waitT=0;
// open(done): pencereyi açar, kapanınca done() çağırır
export function enqueue(open){q.push(open);if(!busy)next();}
// kuyruk dışından açık bir pencere (oyuncunun açtığı) var mı
const otherOpen=()=>!!document.querySelector("dialog[open]");
function next(){
  clearTimeout(waitT);waitT=0;
  if(!q.length){if(busy){busy=false;hold(false);}return;}
  if(!busy){busy=true;hold(true);}
  if(otherOpen()){waitT=setTimeout(next,250);return;}
  const f=q.shift();let fin=false;
  f(()=>{if(fin)return;fin=true;setTimeout(next,0);});
}
export const modalBusy=()=>busy;
// Pencere kapanınca done(). Aynı <dialog> art arda kullanılınca (iki olay kartı, iki hedef) öncekinin "close" olayı tarayıcıda
// sonradan gelebilir: o sırada pencere yeniden açıksa olay yok sayılır, yoksa yeni pencere kapanmış sayılır ve oyun sürerdi.
export function onClosed(d,done){const f=()=>{if(d.open)return;d.removeEventListener("close",f);done();};d.addEventListener("close",f);}
export const modalLen=()=>q.length; // sırada bekleyen pencere sayısı (testler)
