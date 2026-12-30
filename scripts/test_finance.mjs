import test from "node:test";
import assert from "node:assert/strict";
import {dayNet,instalment,projectCash,closeLedger,contractDifference,imbalance,compareDay,variableMWh} from "../src/economy.js";
import {snapshot,validDay,validGame,replaceEntries} from "../src/checkpoint.js";
import {useSequences,draw} from "../src/random.js";
import {newChallenge,weekId,finishDay,matchesSlot} from "../src/modes.js";

test("Gün sonu hareketleri ve kredi sonrası bakiye",()=>{
  const net=dayNet({R:{ges:260.21},opex:60,bNet:0,fee:5,imb:3});
  const c=closeLedger(2000,1898.96,net,{paid:393.25,int:393.25},{rewards:100});
  assert.equal(net.toFixed(2),"192.21");
  assert.equal(c.operating.toFixed(2),"-201.04");
  assert.equal(c.delta.toFixed(2),"-101.04");
  assert.ok(Math.abs(c.other)<1e-8);
  assert.equal(c.principal,0);
});
test("Faiz dönemi, anapara, son ödeme ve garanti bitişi",()=>{
  const loan={left:3,g:1,bal:100,rd:.01,ds:51};
  assert.equal(instalment(loan).paid,1);
  const rows=projectCash(150,[loan],[{net:12,fee:2,floors:[{until:2,amount:5}],exposure:4}],2,12);
  assert.equal(rows.length,7);
  assert.equal(rows[0].balance,156);
  assert.equal(rows[0].low,155.5);
  assert.equal(rows[1].balance,112);
  assert.equal(rows[2].due,50.5);
  assert.equal(rows[3].due,0);
  assert.deepEqual([loan.bal,loan.left,loan.g],[100,3,1]);
});
test("Saatlik teklif, fiyat, kısıntı ve sözleşme",()=>{
  assert.equal(variableMWh(5,1.3,1,1,true),5);
  assert.equal(imbalance(-2,100,.35,.3),-270);
  assert.equal(imbalance(2,-100,.35,.3),-260);
  const c={price:60,from:4,until:6};
  assert.deepEqual([3,4,6,7].map(d=>contractDifference(c,d,2,80)),[0,-40,-40,0]);
  assert.equal(contractDifference(c,5,2,20),80);
  const result=compareDay([3,5,1],[0,50,110],true,10,20,90);
  assert.deepEqual([result.mwh,result.price,result.net,result.low,result.spot],[6,60,530,510,330]);
});
test("Hatalı yazma önceki profili geri getirir",()=>{
  const m=new Map([["P","original"],["S","old"]]);
  const storage={getItem:k=>m.get(k),setItem:(k,v)=>{if(k==="S")throw Error("full");m.set(k,v);}};
  assert.equal(replaceEntries(storage,[["P",{}],["S",{}]]),false);
  assert.equal(m.get("P"),"original");
  assert.equal(m.get("S"),"old");
});
test("Günün sürümü, saati ve hava başlangıcı tutarlı",()=>{
  const s={dayNo:2,hour:17,desk:{},wx:{sys:[]}};
  const d={dayNo:2,opening:5,st:{R:{},E:{}},wxf:Array(25).fill(s.wx),T:{price:Array(24).fill(3),gen:Array(24).fill({s:2})}};
  const saved=snapshot(s,d);
  assert.ok(validDay(saved,["T"]));
  assert.equal(saved.checkpoint.data.wxf,undefined);
  assert.ok(!validDay({...saved,hour:24},["T"]));
  assert.ok(!validDay({...saved,dayNo:3},["T"]));
  assert.equal(snapshot({...s,dayNo:3},d).checkpoint,undefined);
});
test("Eksik ve uyumsuz kayıtlar geçerli oyunun yerine yazılmaz",()=>{
  const pos={lat:38,lon:33};
  const s={dayNo:4,hour:16,money:3,sel:pos,sites:{s1:pos},plants:[{t:"s1",k:"ges",mw:5}],log:[],hist:[],mSolar:{}};
  assert.ok(validGame(s,{ges:{}}));
  assert.ok(!validGame({...s,sites:{}},{ges:{}}));
  assert.ok(!validGame({...s,money:Infinity},{ges:{}}));
  assert.ok(!validGame({...s,hour:24},{ges:{}}));
  assert.ok(validGame({...s,hour:24,challenge:{result:{}}},{ges:{}}));
});
test("Piyasa ve olay dizileri bağımsız, kayıtla sürdürülebilir",()=>{
  const s={seed:8};useSequences(s);
  const first=draw("market"),copy=structuredClone(s),next=draw("market");
  useSequences(copy);
  draw("events");draw("forecast");Math.random();
  assert.equal(draw("market"),next);
  useSequences({seed:8});assert.equal(draw("market"),first);
});
test("Hafta sınırı UTC, senaryo sonucu yalnızca bir defa hesaplanır",()=>{
  assert.equal(weekId(new Date("2027-01-03T23:59:00Z")),"20261228");
  assert.equal(weekId(new Date("2027-01-04T00:00:00Z")),"20270104");
  const s={challenge:newChallenge("turkey"),money:500,plants:["res","ges","batt"].map(k=>({k,mw:5,ac:{e:1}}))};
  const end=dayNo=>finishDay(s,{dayNo,loan:{int:3},curt:2},800000,["ges","res"]);
  end(119);assert.ok(!s.challenge.result);
  end(120);end(121);
  assert.equal(s.challenge.result.success,true);
  assert.equal(s.challenge.result.loanCost,6);
  assert.equal(s.challenge.result.curtailed,4);
});

test("Senaryo yedekleri ana oyundan ve birbirinden ayrılır",()=>{
  assert.ok(matchesSlot({},null));
  for(const kind of ["turkey","weekly"]){
    const c=newChallenge(kind,new Date("2026-12-30T00:00:00Z"));
    const s={challenge:c,dayNo:4,seed:c.seed};
    assert.ok(matchesSlot(s,kind));
    assert.ok(!matchesSlot(s,null));
    assert.ok(!matchesSlot({},kind));
    assert.ok(!matchesSlot(s,kind==="weekly"?"turkey":"weekly"));
    assert.ok(!matchesSlot({...s,dayNo:c.days+1},kind));
    assert.ok(!matchesSlot({...s,seed:c.seed+1},kind));
  }
});
