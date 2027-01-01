import assert from 'node:assert/strict';
import test from 'node:test';
import * as S from '../assets/city-shares.js';
import {createInvestor} from '../assets/investor.js';
const IDS=S.SHARES.map(c=>c.id),seeds=n=>Array.from({length:n},(_,i)=>S.freshShares('t'+i,1)),after=(s,id,days)=>S.priceOn(s,id,1+days)/S.priceOn(s,id,1),spread=(id,days,n=150)=>{const r=seeds(n).map(s=>after(s,id,days)).sort((a,b)=>a-b);return {mean:r.reduce((a,b)=>a+b)/n,low:r[Math.floor(n*.05)],high:r[Math.floor(n*.95)]};};
test('Prices are fixed by the save and the day, differ between saves, and stay sensible for years',()=>{
 for(const id of IDS){const a=S.freshShares('one',5),b=S.freshShares('two',5),p=S.pricesBack(a,id,60,55);assert.deepEqual(p,S.pricesBack({...a},id,60,55));assert.notDeepEqual(p,S.pricesBack(b,id,60,55));
  for(const d of [1,40,400,2000]){const v=S.priceOn(a,id,d);assert.ok(Number.isSafeInteger(v)&&v%5===0&&v>=50,id+d);assert.ok(v<S.shareOf(id).start*60,id+d+' '+v);}}
 assert.equal(S.priceOn(S.freshShares('one',500),'metro',500),S.priceOn(S.freshShares('one',5),'metro',5),'a late start sees an ordinary market');
});
test('Waiting pays on average, risk is real, and the mix has milder bad times',()=>{
 const m=Object.fromEntries(IDS.map(id=>[id,spread(id,30)])),tag=JSON.stringify(m);for(const id of IDS)assert.ok(m[id].mean>1.01&&m[id].mean<1.35,tag);
 assert.ok(m.metro.low>m.airport.low&&m.airport.low>m.hotel.low&&m.hotel.low>m.drones.low,tag);assert.ok(m.drones.low<.7&&m.drones.high>1.6,tag);assert.ok(m.mix.low>m.hotel.low&&m.mix.low>m.drones.low&&m.mix.low>=m.airport.low-.01,tag);
 for(const id of ['metro','mix'])assert.ok(spread(id,100).low>1,id+' comes back after a slump');
});
test('Bad times come for everybody, never on the first day, and pass',()=>{
 for(const s of seeds(12)){let fell=0;for(let d=1;d<=90;d++)if(/Prices fall all over/.test(S.cityNews(s,d)))fell++;assert.ok(fell>=3&&fell<=12,String(fell));}
 const s=S.freshShares('t1',1);assert.ok(Array.from({length:30},(_,i)=>S.cityNews(s,i+1)).some(t=>t&&!/Prices fall|getting over/.test(t)),'companies make news too');
});
test('Buying and selling adds up to the cent, and nothing can be had for free',()=>{
 let s=S.freshShares('t3',1),wallet=100000,spent=0;const buy=(id,n,d)=>{const r=S.buyShares(s,id,n,d,wallet);assert.ok(r);wallet-=r.cents;s=r.state;spent+=r.cents;};buy('metro',7,1);buy('metro',3,4);buy('mix',5,4);assert.equal(S.costOf(s),spent);
 const part=S.sellShares(s,'metro',3,9);assert.equal(part.cents,3*S.priceOn(s,'metro',9));assert.equal(part.gain+ (s.cost.metro-part.state.cost.metro),part.cents);const all=S.sellShares(part.state,'metro',7,9);assert.equal(all.state.held.metro,undefined);assert.equal(all.state.cost.metro,undefined);assert.equal(all.state.earned,part.cents+all.cents-s.cost.metro);
 for(const bad of [0,-1,1.5,1e9,NaN]){assert.equal(S.buyShares(s,'metro',bad,1,wallet),null);assert.equal(S.sellShares(s,'metro',bad,1),null);}assert.equal(S.buyShares(s,'metro',1,1,10),null);assert.equal(S.buyShares(s,'gold',1,1,wallet),null);assert.equal(S.sellShares(s,'hotel',1,1),null);
 assert.ok(Math.abs(Object.values(S.INSIDE).reduce((a,b)=>a+b)-1)<1e-9);const b=S.biggest({...s,held:{mix:10},cost:{mix:1}},3);assert.ok(b.part<.5);assert.ok(S.biggest({...s,held:{drones:10},cost:{drones:1}},3).part===1);
});
test('Payouts come every five days, and only from companies that pay',()=>{
 const s={...S.freshShares('t4',3),held:{metro:100,drones:100},cost:{metro:1,drones:1}};for(let d=4;d<20;d++){const r=S.nightShares(s,d);assert.equal(r.payout>0,(d-3)%5===0);if(r.payout)assert.equal(r.payout,Math.round(100*S.priceOn(s,'metro',d)*.008));assert.equal(r.change,S.worthOf(s,d)-S.worthOf(s,d-1));}
});
test('Broken saves cannot invent shares',()=>{
 const s={...S.freshShares('abc',4),held:{metro:3},cost:{metro:6000},earned:-50,paid:10};assert.deepEqual(S.restoreShares(JSON.parse(JSON.stringify(s))),s);assert.equal(S.restoreShares(null),null);assert.equal(S.restoreShares({seed:'<b>',from:1}),null);assert.equal(S.restoreShares({seed:'a',from:0}),null);
 assert.deepEqual(S.restoreShares({...s,held:{metro:-3,hotel:5000,gold:9},cost:{gold:1},paid:-1}),{...S.freshShares('abc',4),earned:-50});
});
test('The investing desk keeps the wallet right, needs no shop, and stays quiet until something is owned',()=>{
 let city={},wallet=100000,day=3,last='',notes=0;const game={show:h=>{last=h;},money:c=>'$'+(c/100).toFixed(2),city:()=>city,wallet:()=>wallet,day:()=>day,seed:()=>'s1',pay:c=>{wallet-=c;},gain:c=>{wallet+=c;notes++;},cue(){}},desk=createInvestor(game);
 assert.equal(desk.night(),'');assert.equal(desk.holds(),false);desk.panel();for(const c of S.SHARES)assert.match(last,new RegExp(c.name));assert.match(last,/Nobody knows tomorrow/);desk.company('hotel');desk.buy('hotel',5);assert.equal(wallet,100000-5*S.priceOn(city.shares,'hotel',3));assert.ok(desk.holds());desk.panel();assert.match(last,/depend on one company, Flamingo Hotel/);
 desk.buy('hotel',1e6);desk.sell('hotel',6);assert.equal(city.shares.held.hotel,5);day++;assert.match(desk.night(),/^Your shares (went|did not)/);const before=wallet;desk.sell('hotel',5);assert.equal(wallet,before+5*S.priceOn(city.shares,'hotel',4));assert.equal(desk.holds(),false);assert.doesNotMatch(last,/>Sell /,'nothing left to sell');assert.doesNotMatch(last,/undefined|NaN/);
});
