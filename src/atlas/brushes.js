// Small vector illustrations. Local origin is at the foot of each object.
// Reusing the paths keeps the worker independent from DOM/SVG and fonts.
const paths=new Map();
export function pen(c){
  return (colour,d,width=0)=>{
    let p=paths.get(d);
    if(!p){p=new Path2D(d); paths.set(d,p);}
    if(width){c.strokeStyle=colour;c.lineWidth=width;c.stroke(p);}
    else{c.fillStyle=colour;c.fill(p);}
  };
}
export function stamp(c,x,y,scale,draw){
  c.save();c.translate(x,y);c.scale(scale,Math.abs(scale));draw();c.restore();
}
const shade="#18483c38",cream="#fff3c9";
export function shadow(c,w,h=3,colour=shade){
  c.beginPath();c.ellipse(1,0,w,h,-.04,0,Math.PI*2);c.fillStyle=colour;c.fill();
}
function peaks(c,p,b){
  const gold=b==="desert"||b==="canyon",frost=b==="ice"||b==="fjord",high=b==="highland";
  const sun=gold?"#ca8049":frost?"#8fbac4":high?"#8c9c92":"#649a71";
  const rock=gold?"#a4593f":frost?"#507d90":high?"#537684":"#327760";
  const dark=gold?"#823f39":frost?"#366678":high?"#3e5864":"#265e56";
  shadow(c,26,4);
  p(sun,"M-26 0l13-17L0 0M-5 0l19-21L29 0");
  p(rock,"M-13-17L-15 0h15M14-21L12-1l17 1");
  if(!gold)p("#e1f5df","M-18-11l5-6 6 8-6-3-2 2M6-12l8-9 7 10-7-3-4 4");
  p(rock,"M-21 2L-3-27 2-31 9-20 19 2Z");
  p(sun,"M-21 2L-3-27 2-31-3-9l-2-2L-15 2");
  p(dark,"M2-31L9-20 19 2 9-2 4-15 1-15");
  p(gold?"#ffcf83":cream,"M-10-16L-3-27 2-31 10-17 5-19 4-16 0-21-4-16-5-19Z");
  p(gold?"#f2b175":"#c4e3d9","M2-31l8 14-5-2-1 3-4-5");
  p("#fffbc071","M-14-7l5-6m-1 8 3-4m17 3-2-6",1);
}
function pines(c,p,snow){
  shadow(c,18,3);
  for(const [x,y,f] of [[-10,-1,.78],[10,-1,.7],[1,2,1.12],[-6,3,.57]]){
    stamp(c,x,y,f,()=>{
      p("#305e4d","M-1 0v-7h2v7");
      p(snow?"#327580":"#227454","M-7-2l4-8h-2L0-23l5 13H3l4 8Z");
      p(snow?"#1b5566":"#125943","M0-23l5 13H3l4 8H0Z");
      p(snow?"#eff8df":"#59a459","M-5-10L0-23 3-15 0-16-1-13-2-15ZM-7-2l3-6 1 2Z");
    });
  }
}
function grove(c,p,b){
  const rain=b==="jungle"||b==="islands",gold=b==="savanna";
  const shades=b==="aut"?["#934831","#cf682e","#ffc94b"]:rain?["#115947","#1b8058","#63b859"]:gold?["#886034","#9a9233","#d9c449"]:["#37724a","#599a45","#a2c840"];
  shadow(c,19,4);
  for(const [x,y,f] of [[-10,-3,.9],[7,-1,1.25],[-3,2,1],[14,3,.64]]){
    stamp(c,x,y,f,()=>{
      p("#654937","M-1 0L-2-15H2L1 0");
      p(shades[0],"M-7-9Q-10-16-4-17Q-2-24 4-20Q8-20 8-14Q14-7 3-6Q-4-4-7-9");
      p(shades[1],"M-7-10Q-11-16-4-18Q1-26 6-18Q10-11 3-10Q0-7-7-10");
      p(shades[2],"M-8-13Q-8-17-4-18Q-1-23 4-20L1-17-3-16-4-13Z");
    });
  }
}
function dunes(c,p){
  p("#b455344a","M-32 0Q-6-22 7-14L34 1Q12-2 0 2Z");
  p("#f5c075","M-33-1Q-6-24 7-15Q24-3 35-2Q10-4-9 0Z");
  p("#d38348","M6-16Q22-4 35-2Q18-3 4-2Q11-10 6-16");
  p("#ffedac","M-33-1Q-6-24 7-15Q-7-19-33-1");
  p("#d18145","M-21 4Q-15 2-6 3M14 2h9M26 5h3",1.4);
}
export function palms(c,p){
  shadow(c,15);
  for(const [x,y,s] of [[-7,0,.67],[6,1,-1]]){
    stamp(c,x,y,s,()=>{
      p("#945738","M-1 0Q2-13-6-22Q5-17 2 0");
      p("#176853","M-4-19Q-10-28-17-17Q-10-21-6-18Q-12-18-10-10L-4-18Q2-12 8-15Q4-21-2-20Q1-27 8-24Q0-32-4-21");
      p("#68ae58","M-16-19Q-12-27-5-21Q-14-34-3-25L-3-20Q7-24 9-16L-4-19Z");
    });
  }
}
function flatTree(c,p){
  shadow(c,18);
  p("#775139","M-3 0v-9l-9-8h3l7 5 3-7 2 6 9-5-8 9L2 0");
  p("#677932","M-17-14Q-20-23-9-22Q-3-29 6-24Q20-26 19-17L5-15L1-18L-4-14Z");
  p("#a9b444","M-17-19Q-14-24-8-22Q-4-30 7-24Q17-26 18-21L4-20L0-23L-4-20");
}
function mesa(c,p){
  shadow(c,24,3,"#80362740");
  p("#a44635","M-23 0L-16-7-12-19-1-20 4-13 11-13 18-4 24 0Z");
  p("#dd7448","M-23 0L-16-7-12-19-4-20-5-11-10-1ZM2-12l9-1 2 4-8 2-1 7H0");
  p("#f7a861","M-12-19l12-1 2 4-15 1ZM-17-6l11-2-1 2-12 2");
  p("#702f29","M-1-14l-2 9m14-6 2 6",1.5);
}
function fields(c,p,b){
  shadow(c,26,6,"#49794b2e");
  if(b==="paddy"){
    p("#508f55","M-23 0Q-10-18 7-16L24-2Q12 7-23 2");
    p("#badd6c","M-21-1Q-18 4 7-2T18-7M-17-6Q-12-3 0-6T13-12M-10-11Q-1-8 9-14",2.8);
    p("#fffab495","M-17 3Q-4 5 8 1",1);
  }else{
    p("#f8d971","M-28-4L-5-14 9-8-14 2Z");
    p("#95b457","M-12 3L11-7 26-1 4 9Z");
    p("#ba9f49","M-22-2l22-10M-18 0 4-10",1.5);
    p("#6a9b4b","M-7 4L15-6M-2 6L20-3M3 8L24-1",1.7);
  }
}
export function village(c,p,b){
  shadow(c,22,4);
  const snow=["ice","fjord","taiga"].includes(b),tile=snow?"#ecf6e4":"#df7550";
  for(const [x,y,s] of [[-10,-3,.75],[8,-3,.83],[0,2,1]]){
    stamp(c,x,y,s,()=>{
      p(snow?"#b75639":"#fff4ce","M-7-9l5-5 9 6v8H-7Z");
      p(snow?"#783d37":"#c59b65","M-2-10h10v10H-2Z");
      p("#8e4839","M-10-8l6-9 5 9Z");
      p(tile,"M-4-17H5l6 9H1Z");
      p("#2a5654","M-5 0v-5h2v5M2-6h3v3H2Z");
    });
  }
}
function berg(c,p){
  shadow(c,19,4,"#07405250");
  p("#eaffed","M-20-2l8-11 5 1 6-10L9-14l9 12Z");
  p("#9ed7df","M-10-1l9-21 5 17 6-8 9 11Z");
  p("#54b4c2","M-20-3L2-5l16 2-5 5H-16Z");
  p("#d5fff4","M-21 3h9m8 3H9m5-4h8",1.2);
}
function ship(c,p){
  shadow(c,14,2,"#06384875");
  p("#fff6c9","M-2-25L-3-6-14-8ZM1-21Q10-14 11-7L1-6Z");
  p("#eca552","M-2-24L-3-16-9-15Z");
  p("#8a4430","M-15-5h30l-4 5h-22Z");
  p("#fdd482","M-15-5h30",2);
  p("#a7e6d7","M-8 3h9m-22 1h7m-15-4h9",1);
}
export function ocean(c,p,lat,n,z){
  if(Math.abs(lat)>64&&n<.45)return berg(c,p);
  if(n<.085&&z>=3&&z<10)return ship(c,p);
  p("#99e4d394","M-15-3q5 6 10 0q5 6 10 0q5 6 10 0M-10 3q5 6 10 0q5 6 10 0",1.4);
}
export function landscape(c,p,b,terrain,n,z,season){
  if(z>3&&n>.93&&!["ice","jungle","desert","canyon","outback"].includes(b))return village(c,p,b);
  if(terrain==="m"||b==="highland"||b==="alpine"||b==="fjord"&&n<.56)return peaks(c,p,b);
  if(season==="win")return pines(c,p,true);
  if(season==="aut"&&n>.24)return grove(c,p,"aut");
  switch(b){
    case "ice": return n<.4?peaks(c,p,b):berg(c,p);
    case "fjord": case "taiga": return pines(c,p,true);
    case "islands": return n<.45?palms(c,p):grove(c,p,b);
    case "jungle":return grove(c,p,b);
    case "canyon": case "outback":return n<.67?mesa(c,p):dunes(c,p);
    case "desert":return n<.14?palms(c,p):dunes(c,p);
    case "savanna":return n<.72?flatTree(c,p):grove(c,p,b);
    case "paddy":return n<.66?fields(c,p,b):grove(c,p,b);
    case "mediterranean": case "steppe": case "prairie":
      return n<.48?fields(c,p,b):n<.7?pines(c,p,false):grove(c,p,b);
    case "patagonia":return n<.6?peaks(c,p,b):pines(c,p,false);
    default:return n<.32?pines(c,p,false):n<.55?fields(c,p,b):grove(c,p,b);
  }
}
