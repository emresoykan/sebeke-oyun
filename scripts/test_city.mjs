import {test} from "node:test";
import assert from "node:assert/strict";
import {start,survey,build,undo,advance,crisis,auction,forecast,route,quote,cities,HUB,fee} from "../src/cityGame.js";

test("a stroke is continuous, reversible and charged only once per layer",()=>{
  assert.deepEqual(route([HUB],27),[24,25,26,27]);
  assert.deepEqual(route([24,25,26],24),[24]);
  assert.deepEqual(route([24],18),[24,25,26,18]);
  const s=start(),a=build(s,"road",[24,25,26,27]);
  assert.equal(a.cash,s.cash-6);
  assert.deepEqual(undo(a),s);
  assert.equal(build(a,"road",[25]),a);
  assert.equal(build(a,"wire",[25,26,27,28]),a);
  assert.equal(quote(a,"wind",[0]).error,"water");
  assert.equal(quote(a,"clear",[24]).error,"hub");
  assert.equal(quote({...s,cash:2},"wire",[25,26,27]).error,"cash");
  const b=build(a,"wire",[25,26,27]);
  assert.equal(b.cash,a.cash-3);
  assert.equal(b.cells[26],3);
  assert.deepEqual([...survey(b).ready],[17,18,19,33,34,35]);
  assert.equal(survey(a).ready.size,0);
  assert.equal(undo(advance(b)).cash,advance(b).cash);
});

function avenue(s,path){
  return build(build(s,"road",path),"wire",path);
}
function homes(s,path){
  for(const i of path)s=build(s,"home",[i]);
  return s;
}
test("network cuts, demolition, overload and restoration affect live service",()=>{
  let s=homes(avenue(start(),[25,26,27]),[17,18,19,33,34]);
  assert.equal(survey(s).people,400);
  assert.equal(survey(s).issues[34],"power");
  s=build(s,"wind",[35]);
  assert.equal(survey(s).people,500);
  const cut=build(s,"clear",[25]);
  assert.equal(survey(cut).people,0);
  assert.equal(survey(undo(cut)).people,500);
  assert.equal(survey(build(cut,"road",[25])).issues[17],"wire");
  assert.equal(survey(build(cut,"wire",[25])).issues[17],"road");
});

test("rivals spend their budgets, tie beats player, district reopens",()=>{
  const s=advance(start(0,0));
  assert.equal(s.event,"auction");
  assert.equal(advance(s),s);
  const loss=auction(s,0);
  const top=Math.max(...loss.last.bids);
  const w=loss.last.winner;
  assert.equal(loss.rivals[w-1],s.rivals[w-1]-top);
  assert.equal(auction(s,top).owners[1],w);
  assert.equal(auction(s,top+1).owners[1],0);
  assert.equal(auction(s,-1),s);
  assert.equal(auction(s,Infinity),s);
  assert.equal(auction(s,s.cash+1),s);
  const day3=advance(loss);
  assert.equal(day3.event,"crisis");
  const repair=crisis(day3,true);
  assert.equal(repair.cash,day3.cash-fee(day3));
  assert.equal(crisis(day3,false).outage,2);
  const day5=advance(auction(advance(repair),40));
  assert.equal(day5.district,1);
  assert.deepEqual(auction(day5,40).owners,[0,0,0]);
});
test("unserved city loses at deadline and cannot be edited",()=>{
  let s=start();
  for(let i=0;i<cities[0].days;i++)s=advance(crisis(auction(s,0),false));
  assert.deepEqual(s.result,{stars:0});
  assert.equal(build(s,"home",[10]),s);
});

for(const [level,c] of cities.entries())test(c.name+" can earn three stars against maximum bids",()=>{
  let s=homes(avenue(start(level),[24,25,26,27]),[17,18,33]);
  if(level)s=homes(s,[34]);
  for(let i=1;i<=c.days&&!s.result;i++){
    if(s.event==="auction"){
      const bid=Math.max(...forecast(s).map(f=>f.high))+1;
      s=auction(s,bid);
    }
    if(s.event==="crisis")s=crisis(s,level===0||s.day>=6&&s.cash>=fee(s));
    if(s.day===2){
      s=avenue(s,[27,19,20]);
      if(level)s=build(s,"wind",[11]);
      s=homes(s,[12]);
    }
    if(level&&s.day>=4){
      s=avenue(s,[27,28,29,30]);
      s=homes(s,[36,37]);
      if(level===2){
        s=avenue(s,[24,32]);
        s=build(s,"wind",[40]);
        s=avenue(s,[20,21,13,5]);
        s=homes(s,[38,39]);
      }

      if(level===1)s=build(s,"works",[21]);
      else {
        s=avenue(s,[30,31]);
        s=build(s,"wind",[14]);
        s=build(s,"works",[4]);
        s=build(s,"works",[6]);
      }
    }
    s=advance(s);
  }
  assert.equal(s.result?.stars,3,JSON.stringify([s.cash,s.day,survey(s),s.cells]));
})
test("declining repairs cuts service and income for two days, then restores power",()=>{
  const s=homes(avenue(start(0,17),[24,25,26,27]),[17,18,19,33]);
  const event=advance(auction(advance(s),0));
  const outage=crisis(event,false);
  assert.equal(survey(outage).people,100);
  assert.equal(survey(outage).income,9);
  assert.equal(survey(crisis(event,true)).people,400);
  const day4=auction(advance(outage),0);
  assert.equal(survey(day4).mw,1);
  const day5=auction(advance(day4),0);
  assert.equal(survey(day5).people,400);
  assert.equal(survey(day5).income,21);
});

test("an empty district cannot win a chapter and speed and reserves score separately",()=>{
  let s=homes(avenue(start(0,7),[24,25,26,27]),[17,18,33,34]);
  s=crisis(advance(auction(advance(s),33)),true);
  assert.equal(advance(s).result,null);
  s=build(s,"clear",[34]);
  s=homes(avenue(s,[27,19,20]),[12]);
  const early=advance({...s,cash:0});
  assert.equal(early.result.stars,2);
  assert.equal(advance({...s,day:6,cash:0}).result.stars,1);
  assert.equal(advance({...s,day:6,cash:90}).result.stars,2);
});
