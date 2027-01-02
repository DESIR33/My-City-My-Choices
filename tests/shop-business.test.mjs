import assert from 'node:assert/strict';
import test from 'node:test';
import * as B from '../assets/shop-business.js';
import * as S from '../assets/shop-strategy.js';
import {play} from './shop-play.mjs';
import {setEconomyTier} from '../assets/economy.js';
const IDS=['cafe','bakery','market'],fresh=(id,day=1)=>B.buyShop(B.freshBusiness(),id,day).state.shops[id];
const opened=s=>({...s,today:{...s.today,opened:true}});
// The same after a careful rush by hand.
const worked=s=>({...s,mess:[],today:{...s.today,cleaned:s.mess.length,opened:true,served:4,careful:4,sales:4000,tips:800,used:1000}});
// Keeps enough of everything and bakes two of each, as a careful owner would.
function tend(s,more=0){const order={};for(const [k,p] of Object.entries(B.SUPPLIES[s.id])){const have=(s.stock[k]||0)+(s.boxes[k]||0)+(s.orders[k]||0)*p.uses,want=(s.id==='bakery'?5:s.id==='market'?22:40)*(1+more);if(have<want)order[k]=Math.ceil((want-have)/p.uses);}return order;}
function run(id,days,{care=true,hire=false}={}){
 let s=fresh(id),cash=B.START_MONEY-B.SHOP_PRICE;const profits=[];
 for(let d=1;d<=days;d++){s=care?worked(B.unpackAll(s)):opened(s);if(care){const o=tend(s,s.team.length*.5),c=B.orderCost(s,o);cash-=c;s={...s,orders:o};}
  if(hire&&d===3&&s.rating>=2.5)s={...s,team:[B.applicants({day:3,shop:id})[1]]};if(id==='bakery'&&care)for(const b of ['croissant','muffin','roll']){const q=B.useUp(s,B.BATCH_USES[b]);if(q)s={...q,shelf:{...q.shelf,[b]:(q.shelf[b]||0)+B.BATCH}};}
  const r=B.closeShop(s);cash+=r.cash+s.today.sales+s.today.tips;profits.push(r.report.profit);s=r.state;assert.ok(Number.isSafeInteger(cash));assert.ok(s.rating>=1&&s.rating<=5);assert.ok(Object.values(s.stock).every(n=>n>=0));}
 return {s,cash,mean:profits.reduce((a,b)=>a+b,0)/days};
}
test('Prices and costs are the same for everybody, and every sale earns something at the fair price',()=>{
 const list=()=>JSON.stringify(IDS.map(id=>[B.menuOf(id).map(m=>[0,1,2,3,4].map(k=>B.priceAt(id,m.id,k))),Object.values(B.SUPPLIES[id]).map(p=>p.cost)]));const town=list();for(const t of ['sprout','builder','planner'])
  {setEconomyTier(t);assert.equal(list(),town,t);}setEconomyTier('town');
 for(const id of IDS)for(const m of B.menuOf(id)){const fair=B.priceAt(id,m.id,2);assert.ok(fair>B.unitCost(id,m.id)*1.3,id+' '+m.id);assert.equal(fair,B.fairPrice(id,m.id));for(let k=1;k<5;k++)assert.ok(B.priceAt(id,m.id,k)>=B.priceAt(id,m.id,k-1));for(let k=0;k<5;k++)assert.equal(B.priceAt(id,m.id,k)%25,0,'coins can pay it');}
 assert.equal(B.START_MONEY,1000000);assert.equal(B.SHOP_PRICE,500000);
});
test('Caring for a shop pays, and neglect does not',()=>{
 for(const id of IDS){const good=run(id,20),team=run(id,20,{hire:true}),bad=run(id,20,{care:false});assert.ok(good.mean>5000,id+' '+good.mean);assert.ok(good.s.rating>=3);assert.ok(bad.mean<good.mean/2,id+' neglect '+bad.mean);assert.ok(bad.s.rating<2);assert.ok(team.mean>good.mean,id+' a team earns its wages '+team.mean+' vs '+good.mean);
  const closed=B.closeShop(fresh(id));assert.equal(closed.report.profit,-B.SHOPS[id].running-(id==='bakery'?0:0)-closed.report.used);assert.ok(closed.report.rating<3);}
});
test('Decisions have consequences: prices, upgrades, flyers and a day’s choice move the customers',()=>{
 const s=fresh('cafe'),base=B.demandOf(s),all=k=>({...s,prices:Object.fromEntries(B.menuOf('cafe').map(m=>[m.id,B.priceAt('cafe',m.id,k)]))});assert.ok(B.demandOf(all(0))>base&&B.demandOf(all(4))<base*.7);assert.ok(B.demandOf({...s,upgrades:['sign']})>base);assert.ok(B.demandOf({...s,ad:2})>base);assert.ok(B.demandOf({...s,rating:5})>base);
 assert.equal(B.capacityOf(s),0,'nobody is there to serve');assert.ok(B.capacityOf({...opened(s),upgrades:['machine']})>B.capacityOf(opened(s)));assert.ok(B.orderCost({...s,upgrades:['cooling']},{beans:3})<B.orderCost(s,{beans:3}));assert.ok(B.orderCost(s,{beans:3},true)>B.orderCost(s,{beans:3}));
 let seen=0;for(let day=1;day<40;day++)for(const id of IDS){const e=B.dayEvent({day,shop:id});if(!e)continue;seen++;assert.ok(e.options.some(o=>!o.cost),'there is always a free choice');const t={...fresh(id,day)},r=B.takeEvent(t,0);assert.equal(r.state.today.event.choice,0);assert.equal(B.takeEvent(r.state,1),null,'one decision a day');}assert.ok(seen>30);
});
test('A day adds up, repeats exactly after a reload, and deliveries come the next morning',()=>{
 for(const id of IDS){const s={...opened(fresh(id)),orders:{[Object.keys(B.SUPPLIES[id])[0]]:2}},copy=B.restoreBusiness(JSON.parse(JSON.stringify({shops:{[id]:s},loan:0,gift:true}))).shops[id];assert.deepEqual(copy,s);const a=B.closeShop(s),b=B.closeShop(copy);assert.deepEqual(a,b);const r=a.report;assert.equal(r.profit,r.sales+r.tips-r.used-r.running-r.wages-r.extra);assert.equal(a.cash,r.sales-r.running-r.wages);
  const k=Object.keys(B.SUPPLIES[id])[0],got=id==='market'?a.state.boxes[k]:a.state.stock[k]-B.runDay(s).stock[k];assert.equal(got,2*B.SUPPLIES[id][k].uses);assert.deepEqual(a.state.orders,{});assert.equal(a.state.today.day,2);assert.equal(a.state.today.rush,null);if(id==='bakery')assert.ok(Object.values(a.state.shelf).every(n=>n===0),'bread does not keep');}
});
test('Broken saves fall back and can never invent a shop, a price or a worker',()=>{
 assert.deepEqual(B.restoreBusiness(null),B.freshBusiness());assert.deepEqual(B.restoreBusiness({shops:{casino:{since:1},cafe:'x'},loan:-5,gift:'yes'}),B.freshBusiness());
 const s=B.restoreBusiness({shops:{cafe:{since:2,stock:{beans:-3,milk:7,gold:9},prices:{coffee:99999,latte:1,espresso:412},upgrades:['sign','jet'],team:[{name:'Zed',wage:1,speed:9999,care:1}],rating:99,today:{day:3,rush:{index:1,step:0,level:9,skip:['cake','coffee'],make:'x'}}}}}).shops.cafe;
 assert.equal(s.stock.beans,0);assert.equal(s.stock.milk,7);assert.equal('gold' in s.stock,false);assert.deepEqual(s.prices,{coffee:B.priceAt('cafe','coffee',2)*1.8%25?s.prices.coffee:B.fairPrice('cafe','coffee')*1.8,espresso:400,latte:B.priceAt('cafe','latte',1)},'an old price step becomes the price it stood for');assert.deepEqual(s.upgrades,['sign']);assert.deepEqual(s.team,[]);assert.equal(s.rating,5);assert.deepEqual(s.today.rush,{index:1,step:0,level:1,misses:0,done:false,skip:['coffee'],make:null});
});
test('The owner’s desk: pay once, hire from the third day, buy a second shop and borrow with open eyes',()=>{
 const w=play('planner'),o=w.owner;o.compare();assert.match(w.last(),/Maple Cafe · \$5,000\.00/);o.buy('cafe');o.buy('cafe');assert.equal(w.wallet(),500000);o.desk('cafe');o.upgrade('sign');o.upgrade('sign');assert.equal(w.wallet(),460000,'an upgrade is paid once');o.advertise();o.advertise();assert.equal(w.wallet(),448000);
 o.price('coffee',1);assert.equal(w.counter('cafe').price('coffee'),B.fairPrice('cafe','coffee')+25);for(let i=0;i<40;i++)o.price('coffee',1);assert.equal(w.shop('cafe').prices.coffee,S.clampPrice(B.fairPrice('cafe','coffee'),1e6));o.allPrices(0);assert.equal(w.shop('cafe').prices.coffee,B.fairPrice('cafe','coffee'));o.team();assert.match(w.last(),/third day/);o.hire(1);assert.equal(w.shop('cafe').team.length,0);
 for(let d=0;d<2;d++){o.desk('cafe');if(/A decision/.test(w.last()))o.decide(1);o.closeUp(true);}assert.equal(w.day(),3);w.set(s=>({cafe:{...s.cafe,rating:3}}));o.desk('cafe');o.team();o.hire(1);assert.equal(w.shop('cafe').team.length,1);assert.ok(o.staffed('cafe'));
 w.earn(500000);o.buy('bakery');assert.deepEqual(o.owned(),['cafe','bakery']);const before=w.wallet();o.closeUp();assert.match(w.last(),/Not every shop was open/);assert.match(w.last(),/Maple Bakery stayed closed/);o.closeUp(true);const night=w.log.nights.at(-1);assert.equal(night.length,2);assert.ok(night.find(r=>r.id==='cafe').worked&&!night.find(r=>r.id==='bakery').worked,'a team keeps a shop open without the player');
 assert.equal(w.wallet()-before,night.reduce((n,r)=>n+r.sales-r.running-r.wages,0));const cash=w.wallet();o.borrow();assert.equal(w.wallet(),cash+100000);assert.equal(w.city().business.loan,110000);for(let i=0;i<9;i++)o.borrow();assert.ok(w.city().business.loan<=330000);const owed=w.city().business.loan;o.repay(50000);assert.equal(w.city().business.loan,owed-50000);o.repay(1e9);assert.equal(w.city().business.loan,owed-50000);
 o.desk('cafe');o.letGo(0);assert.equal(w.shop('cafe').team.length,0);
});
test('An evening question never stands between the player and the books',()=>{
 for(const tier of ['sprout','builder','planner']){const w=play(tier);w.owner.buy('cafe');for(let d=1;d<=7;d++){w.set(s=>({cafe:{...s.cafe,stock:Object.fromEntries(Object.keys(s.cafe.stock).map(k=>[k,40])),today:{...s.cafe.today,opened:true,event:{id:'x'}}}}));w.owner.closeUp(true);assert.ok(/class="receipt"|shopOwner\.report\(\)/.test(w.last()),tier+' '+d);w.owner.report();assert.match(w.last(),/Rent, power and water/);}}
});
