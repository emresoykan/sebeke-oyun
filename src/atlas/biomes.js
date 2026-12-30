// Art direction for the landscape. These colours and motifs never feed into
// the game's resource, permit or site calculations.
const ranges={
  ice:["c0e0ea","f8f8e9"],
  fjord:["6eb3aa","c3dfbf"],
  taiga:["609f85","a9c887"],
  alpine:["71ac8b","bdd68b"],
  highland:["85aaa1","e1d5ac"],
  meadow:["7bb775","cadf8a"],
  steppe:["a8bf79","e7d889"],
  mediterranean:["93bd78","e4d882"],
  desert:["e6a65f","ffe1a0"],
  outback:["c9714e","f9b967"],
  canyon:["ce8459","f8c883"],
  jungle:["268970","85c97b"],
  savanna:["c1ae58","f0d479"],
  paddy:["72b879","bede76"],
  islands:["4ca989","afdb8a"],
  prairie:["aabb6a","e3d77f"],
  patagonia:["80ae98","cdcf8d"],
};
export const colours=Object.fromEntries(Object.entries(ranges).map(([k,v])=>
  [k,v.map(hex=>hex.match(/../g).map(s=>parseInt(s,16)))]));
const oval=(x,y)=>x*x+y*y<1;

// Soft, irregular transitions between neighbouring climate belts. Named
// mountains, forests and deserts come from the same Natural Earth polygons
// as world.js (m, f, d). Adjacent countries can share the very same valley.
export function biome(lon,lat,terrain){
  const x=lon+.52*Math.sin(lat*1.8),y=lat+.83*Math.sin(lon*.87)+.38*Math.cos(lon*2.2);
  const mountains=terrain==="m";
  if(y<-58||y>70||(x>-73&&x<-23&&y>60))return "ice";
  if((x>-27&&x<-12&&y>62)||(x>4&&x<32&&y>57)||y>64||
      (x<-126&&y>58)||(x>165&&y<-42))return "fjord";
  if(x>110&&x<155&&y<-10&&y>-45){
    if(mountains||!oval((x-133)/17,(y+25)/10))return y<-30?"mediterranean":"savanna";
    return "outback";
  }
  if(x<-100&&x>-120&&y>22&&y<39)return "canyon";
  if(x<-64&&x>-76&&y<-15&&y>-30)return mountains?"highland":"canyon";
  if(x>-19&&x<62&&y>14&&y<33)return mountains?"canyon":"desert";
  if(x>10&&x<32&&y<-17&&y>-29)return x<18?"canyon":"desert";
  if(terrain==="d")return x>65&&y>37?"steppe":"desert";
  if(mountains){
    if((x>63&&x<106&&y>25&&y<43)||(x<-63&&x>-82&&y<9)||(x<-102&&y>40))return "highland";
    if(y<13&&y>-16&&x>86)return "islands";
    return "alpine";
  }
  if(x<-34&&x>-82&&y<-38)return "patagonia";
  if(y>=54||y>48&&(x<-64||x>47))return "taiga";
  if(x>124&&x<148&&y>29&&y<46)return "islands";
  if(x>75&&x<125&&y>6&&y<36)return "paddy";
  if((x>94||x<-133)&&Math.abs(y)<25||x<-58&&x>-90&&y>9&&y<24)return "islands";
  if(terrain==="f")return Math.abs(y)<24?"jungle":"taiga";
  if(oval((x+62)/18,(y+4)/11)||oval((x-22)/11,(y+1)/8)||Math.abs(y)<7&&x>85)return "jungle";
  if(x>-18&&x<54&&y>-35&&y<15)return "savanna";
  if(x<-70&&x>-112&&y>31&&y<51||x<-36&&x>-69&&y<-14)return "prairie";
  if(x>-11&&x<54&&y>31&&y<45||x<-117&&y>32&&y<41)return "mediterranean";
  if(x>40&&y>23&&y<50||x<-100&&y<33&&y>14)return "steppe";
  if(Math.abs(y)<22)return "savanna";
  return "meadow";
}

// Stable world-grid variation, independent of draw order and the game RNG.
export function variation(x,y,salt=0){
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(salt,1442695041);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function wash(x,y,period){
  const i=Math.floor(x),j=Math.floor(y);
  const u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  const l=(i+period)%period,r=(l+1)%period;
  return (variation(l,j)*(1-a)+variation(r,j)*a)*(1-b)+
    (variation(l,j+1)*(1-a)+variation(r,j+1)*a)*b;
}
