// Simülasyonun bağımsız sayı dizileri kaydın parçası. Çizim bu dizileri tüketmez.
const offsets={market:1,forecast:2,rivals:3,events:4,operations:5,auction:6,hydro:7,weather:8};
let sequences;
export function useSequences(state){
  state.seed??=Math.floor(Math.random()*4294967296);
  sequences=state.sequences??={};
  for(const [name,n] of Object.entries(offsets))
    sequences[name]??=(state.seed+Math.imul(n,0x9e3779b9))>>>0;
}
export function draw(name){
  if(!sequences)return Math.random();
  let x=sequences[name]=(sequences[name]+0x6D2B79F5)>>>0;
  x=Math.imul(x^(x>>>15),1|x);
  x^=x+Math.imul(x^(x>>>7),61|x);
  return ((x^(x>>>14))>>>0)/4294967296;
}
