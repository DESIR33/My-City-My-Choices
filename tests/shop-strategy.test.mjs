import assert from 'node:assert/strict';
import test from 'node:test';
import * as B from '../assets/shop-business.js';
import * as S from '../assets/shop-strategy.js';
import {play} from './shop-play.mjs';
const IDS=['cafe','bakery','market'],TEXT=c=>'$'+(c/100).toFixed(2);
const priced=(s,x)=>({...s,prices:Object.fromEntries(B.menuOf(s.id).map(m=>[m.id,S.clampPrice(B.fairPrice(s.id,m.id),B.fairPrice(s.id,m.id)*x)]))});
// Twenty well-run days at one price level. Returns the average profit of a day.
function days(id,x,{plan=null,hire=false}={}){
 let s=B.buyShop(B.freshBusiness(),id,1).state.shops[id],sum=0;const mean=B.menuOf(id).reduce((n,m)=>n+B.fairPrice(id,m.id),0)/B.menuOf(id).length*x;
 for(let d=1;d<=20;d++){s=priced(B.unpackAll(s),x);if(plan&&d===2)s={...s,plan:{id:plan,from:2}};const orders={};for(const [k,p] of Object.entries(B.SUPPLIES[id])){const want=id==='bakery'?7:id==='market'?40:80;if((s.stock[k]||0)<want)orders[k]=Math.ceil((want-(s.stock[k]||0))/p.uses);}
  s={...s,orders,mess:[],today:{...s.today,cleaned:s.mess.length,opened:true,served:4,careful:4,sales:Math.round(mean*8),tips:800,used:1000}};if(hire&&d===3&&s.rating>=2.5)s={...s,team:[B.applicants({day:3,shop:id})[1]]};
  if(id==='bakery')for(const b of B.BAKED_IDS){const q=(s.shelf[b]||0)<50&&B.useUp(s,B.BATCH_USES[b]);if(q)s={...q,shelf:{...q.shelf,[b]:(q.shelf[b]||0)+B.BATCH}};}
  const r=B.closeShop(s);sum+=r.report.profit;s=B.repair(r.state)?.state||r.state;}return sum/20;
}
test('Too cheap and too dear both cost money, and the best price is in between',()=>{
 for(const id of IDS)for(const hire of [false,true]){const at=Object.fromEntries([.5,.8,1,1.1,1.2,1.6,1.8].map(x=>[x,days(id,x,{hire})])),best=Math.max(at[1],at[1.1],at[1.2]),tag=id+hire+JSON.stringify(at);
  assert.ok(at[.5]<best*.3,tag);assert.ok(at[.8]<best*.8,tag);assert.ok(at[1.6]<best*.5,tag);assert.ok(at[1.8]<at[1.6],tag);assert.ok(at[1]>best*.6,'the usual price is a fair start '+tag);}
 for(const id of IDS){const s=B.buyShop(B.freshBusiness(),id,1).state.shops[id];let last=Infinity;for(let x=.5;x<=1.8;x+=.1){const n=B.demandOf(priced(s,x));assert.ok(n<=last,id+x);last=n;}assert.ok(B.demandOf(priced(s,1.8))<B.demandOf(s)*.2);}
});
test('Selling below cost is possible, loses money on every sale, and the books say so',()=>{
 const s=priced({...B.buyShop(B.freshBusiness(),'market',1).state.shops.market,today:{...B.freshToday(1),opened:true}},.5),r=B.closeShop(s).report;assert.ok(r.loss>0);assert.ok(r.sales<r.used+100);assert.ok(r.profit<-B.SHOPS.market.running);
 assert.equal(r.profit,r.sales+r.tips-r.used-r.running-r.wages-r.extra-r.promise);
});
test('Each plan fits different prices, and none is best at every price',()=>{
 for(const id of ['cafe','market']){const grid=x=>Object.fromEntries([null,'value','quality','friendly'].map(p=>[p,days(id,x,{plan:p,hire:true})]));const low=grid(.85),high=grid(1.3),tag=id+JSON.stringify([low,high]);assert.ok(low.value>low.null&&low.value>low.quality&&low.value>low.friendly,tag);assert.ok(high.quality>high.null&&high.quality>high.value,tag);assert.ok(high.value<low.value,tag);assert.ok(days(id,1.1,{plan:'friendly',hire:true})>days(id,1.1,{plan:'value',hire:true}),tag);}
 const plan={id:'value',from:5};assert.ok(S.planStrength(plan,5)<.5);assert.equal(S.planStrength(plan,7),1);assert.equal(S.planStrength(plan,40),1);assert.equal(S.planSense({id:'quality',from:1},9,3),1,'nobody pays more without the stars');assert.ok(S.planSense({id:'quality',from:1},9,4)<1);
});
test('Regulars stay for steady prices and leave when prices jump or the shop is closed',()=>{
 let s={...B.buyShop(B.freshBusiness(),'cafe',1).state.shops.cafe,rating:4};const day=(x,open=true)=>{s=priced({...s,stock:Object.fromEntries(Object.keys(s.stock).map(k=>[k,300])),today:{...s.today,opened:open}},x);s={...B.closeShop(s).state,rating:4};return s.regulars;};
 for(let i=0;i<12;i++)day(1);assert.equal(s.regulars,B.REGULARS);assert.ok(day(1.35)<B.REGULARS-2,'a jump');const left=s.regulars;assert.ok(day(1.35,false)<left,'closed');
 s={...s,plan:{id:'friendly',from:1}};for(let i=0;i<20;i++)day(1);assert.equal(s.regulars,B.REGULARS*2);for(let i=0;i<9;i++)day(1+.03*i);assert.ok(s.regulars>B.REGULARS,'small steps are fine');
});
test('News is the same after a reload, is announced, changes the best price, and everything happens',()=>{
 for(const id of IDS){const seen=new Set();let run=0;for(let d=1;d<=90;d++){const n=S.newsOn(id,d);assert.deepEqual(n,S.newsOn(id,d));if(!n){run=0;continue;}run++;assert.ok(run<=3,'never without a break');assert.ok(d>=4);seen.add(n.id);assert.ok(S.newsText(id,n,k=>B.SUPPLIES[id][k].name).length>20);assert.ok(S.newsTitle(n));if(n.item){assert.ok(B.SUPPLIES[id][n.item]);assert.match(S.newsText(id,n,k=>B.SUPPLIES[id][k].name),new RegExp(B.SUPPLIES[id][n.item].name.toLowerCase()));}}assert.equal(seen.size,6,id+[...seen]);}
 const find=(id,kind)=>{for(let d=4;;d++)if(S.newsOn(id,d)?.id===kind)return d;},on=(id,d)=>{const s=B.buyShop(B.freshBusiness(),id,1).state.shops[id];return {...s,today:B.freshToday(d)};};
 const calm=B.demandOf(on('cafe',1));assert.ok(B.demandOf(on('cafe',find('cafe','festival')))>calm);assert.ok(B.demandOf(on('cafe',find('cafe','rivalShut')))>calm);assert.ok(B.demandOf(on('cafe',find('cafe','rivalSale')))<calm);
 const dear=on('market',find('market','supplyUp')),k=B.newsFor(dear).item;assert.equal(B.supplyCost(dear,k),Math.round(B.SUPPLIES.market[k].cost*1.5/5)*5);assert.ok(B.unitCost('market',k,dear)>B.unitCost('market',k));assert.equal(B.newsFor({...dear,since:dear.today.day}),null,'a new owner gets two calm days');
});
test('A bargain in the window brings people in, and a dear thing there does nothing',()=>{
 const s=B.buyShop(B.freshBusiness(),'market',1).state.shops.market,f=B.fairPrice('market','bread'),cheap={...s,prices:{bread:S.clampPrice(f,f*.6)}};assert.ok(B.demandOf({...cheap,deal:'bread'})>B.demandOf(cheap)+3);assert.equal(B.demandOf({...s,deal:'bread',prices:{bread:f*1.6}}),B.demandOf({...s,prices:{bread:f*1.6}}));
});
test('Goals are won, lost or carried on, and a missed one costs nothing',()=>{
 const d={profit:20000,served:30,missed:0,worked:true,wallet:200000,loan:0},run=(g,list)=>{let r={goal:g,state:'on'},n=0;for(const x of list){if(r.state!=='on')break;r=S.goalDay(r.goal,{...d,...x});n++;}return [r.state,n];};
 const offers=S.goalOffers({day:6,recent:[{profit:30000,served:40}],shops:1});assert.equal(offers.length,3);for(const o of offers){assert.ok(o.target>0);assert.ok(S.goalText(o,TEXT)[0]);}
 const g=(id,target)=>S.startGoal({id,target},1),five=Array(5).fill({});assert.deepEqual(run(g('profit',60000),five),['won',3]);assert.deepEqual(run(g('profit',900000),five),['lost',5]);assert.deepEqual(run(g('full',3),[{},{missed:1},{},{},{}]),['won',5]);assert.deepEqual(run(g('steady',5),[{},{profit:-1}]),['lost',2]);assert.deepEqual(run(g('steady',5),five),['won',5]);assert.deepEqual(run(g('fund',100000),five),['won',5]);assert.deepEqual(run(g('fund',100000),Array(5).fill({loan:5})),['lost',5]);
});
test('At the desk: prices, a plan, a goal and the next evening’s comparison work and survive a save',()=>{
 for(const tier of ['sprout','builder','planner']){const w=play(tier),o=w.owner;o.buy('cafe');o.desk('cafe');o.prices();assert.match(w.last(),/Things to sell before you earn anything/);assert.match(w.last(),/Costs you/);
  for(let i=0;i<30;i++)o.price('sandwich',-1);assert.match(w.last(),/lose \$/);o.allPrices(0);assert.doesNotMatch(w.last(),/lose \$/);o.allPrices(1);assert.ok(Math.abs(B.priceLevel(w.shop('cafe'))-1.05)<.03);o.allPrices(-1);assert.ok(Math.abs(B.priceLevel(w.shop('cafe'))-1)<.02);o.deal('coffee');assert.equal(w.shop('cafe').deal,'coffee');o.deal('coffee');assert.equal(w.shop('cafe').deal,null);
  o.plan();o.choosePlan('casino');assert.equal(w.shop('cafe').plan,null);o.choosePlan('friendly');assert.deepEqual(w.shop('cafe').plan,{id:'friendly',from:1});o.goal();o.chooseGoal(1);assert.equal(w.city().business.goal.id,'full');o.chooseGoal(0);assert.equal(w.city().business.goal.id,'full','one goal at a time');
  const work=()=>w.set(s=>({cafe:{...s.cafe,stock:Object.fromEntries(Object.keys(s.cafe.stock).map(k=>[k,300])),today:{...s.cafe.today,opened:true,event:{id:'x'}}}}));work();o.closeUp(true);o.report();assert.match(w.last(),/Your plan/);work();o.desk('cafe');for(let i=0;i<4;i++)o.allPrices(1);const before=w.wallet();o.closeUp(true);o.report();assert.match(w.last(),/You raised prices by about \d+%/);assert.match(w.last(),/fewer (people|person) wanted to buy/);assert.notEqual(w.wallet(),before);
  work();const cash=w.wallet();o.closeUp(true);o.report();assert.match(w.last(),/Goal reached/);assert.equal(w.city().business.goalsWon,1);assert.equal(w.city().business.goal,null);assert.ok(w.wallet()>cash);o.desk('cafe');o.books();assert.match(w.last(),/What your prices did/);}
});
