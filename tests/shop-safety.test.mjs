import assert from 'node:assert/strict';
import test from 'node:test';
import * as B from '../assets/shop-business.js';
import * as S from '../assets/shop-safety.js';
import {play} from './shop-play.mjs';
const IDS=['cafe','bakery','market'];
const evenings=(tax,list)=>{let bill=null,wallet=0;for(const e of list){wallet=e.wallet;const r=S.taxEvening(tax,e);tax=r.tax;bill=r.bill;wallet-=r.put+r.fromWallet;assert.ok(wallet>=0&&tax.jar>=0);}return {tax,bill,wallet};};
test('Tax is a tenth of five days together, and losses count against it',()=>{
 const five=(profits,wallet=500000,share=0)=>evenings({...S.freshTax(),share},profits.map(profit=>({profit,wallet})));
 assert.equal(five([20000,20000,20000,20000,20000]).bill.due,10000);assert.equal(five([20000,-10000,20000,0,7350]).bill.due,3700,'counted on whole ten dollars');assert.equal(five([-5000,1000,0,0,0]).bill.due,0);
 const r=five([20000,20000,20000,20000,20000]);assert.equal(r.bill.fromWallet,10000);assert.equal(r.tax.owed,0);assert.deepEqual([r.tax.days,r.tax.made,r.tax.paid],[0,0,10000]);
});
test('Money put aside pays the tax, and being caught short costs a fee that comes with the next tax',()=>{
 const jar=evenings({...S.freshTax(),share:10},Array(5).fill({profit:20000,wallet:500000}));assert.equal(jar.bill.jar,10000);assert.equal(jar.bill.fromWallet,0);assert.equal(jar.tax.jar,0);
 assert.equal(evenings({...S.freshTax(),share:10},[24330,21110,19990,26470,25555].map(profit=>({profit,wallet:500000}))).bill.fromWallet,0,'ten percent is always enough when no day had a loss');
 const broke=evenings(S.freshTax(),[...Array(4).fill({profit:20000,wallet:500000}),{profit:20000,wallet:3000}]);assert.equal(broke.bill.short,7000);assert.equal(broke.bill.fee,700);assert.equal(broke.tax.owed,7700);assert.equal(broke.wallet,0);
 const next=evenings(broke.tax,Array(5).fill({profit:10000,wallet:500000}));assert.equal(next.bill.total,5000+7700);assert.equal(next.tax.owed,0);
});
test('Accidents are fixed by the day, rare, never early, and cost something everywhere',()=>{
 for(const id of IDS)for(const since of [1,2,7]){let n=0;for(let d=since;d<since+5+S.ACCIDENT_EVERY*10;d++){const a=S.accidentOn(id,d,since);assert.equal(a,S.accidentOn(id,d,since));if(!a)continue;n++;assert.ok(d-since>=5);assert.equal(B.dayEvent({day:d,shop:id}),null,'one thing at a time');}assert.equal(n,10,id+since);}
});
test('Insurance costs a little more than it pays back, so both choices make sense',()=>{
 for(const id of IDS){const mean=S.ACCIDENTS[id].reduce((n,a)=>n+a.cost,0)/S.ACCIDENTS[id].length,back=mean-S.OWN_PART,paid=S.PREMIUM[id]*S.ACCIDENT_EVERY;assert.ok(paid>back,id);assert.ok(paid<back*1.25,id);}
});
test('Insured or not, a repair costs what the shop says, and waiting costs customers',()=>{
 for(const id of IDS)for(const on of [false,true]){let s=B.buyShop(B.freshBusiness(),id,1).state.shops[id];s={...s,cover:{...s.cover,on}};while(!s.broken){const r=B.closeShop(s);assert.equal(r.report.cover,on?S.PREMIUM[id]:0);s=r.state;}
  assert.equal(s.broken.covered,on);const a=S.accident(id,s.broken.id),open=q=>({...q,today:{...q.today,opened:true}}),f=B.repair(s);assert.equal(f.cost,on?S.OWN_PART:a.cost);assert.equal(f.cost+f.back,a.cost);assert.equal(f.state.today.spent,f.cost);assert.ok(B.capacityOf(open(s))<B.capacityOf(open(f.state))*.6);assert.equal(f.state.cover.back,on?a.cost-S.OWN_PART:0);assert.equal(B.repair(f.state),null);
  const r=B.closeShop(f.state).report;assert.equal(r.profit,r.sales+r.tips-r.used-r.running-r.wages-r.extra-r.promise-r.cover);}
});
test('Older and broken saves get safe values',()=>{
 const b=B.buyShop(B.freshBusiness(),'cafe',1).state,old=JSON.parse(JSON.stringify(b));delete old.tax;delete old.shops.cafe.cover;delete old.shops.cafe.broken;const r=B.restoreBusiness(old);assert.deepEqual(r.tax,S.freshTax());assert.deepEqual(r.shops.cafe.cover,S.freshCover());assert.equal(r.shops.cafe.broken,null);
 const bad=B.restoreBusiness({...old,tax:{jar:-5,owed:1.5,share:55,days:9,made:'x'},shops:{cafe:{...old.shops.cafe,cover:{on:'yes',paid:-1},broken:{id:'oven'}}}});assert.deepEqual(bad.tax,S.freshTax());assert.equal(bad.shops.cafe.cover.on,false);assert.equal(bad.shops.cafe.broken,null);
});
test('At the desk, at every age: the same tax, the same insurance, and the wallet always adds up',()=>{
 const ends=['sprout','builder','planner'].map(tier=>{
  const w=play(tier),o=w.owner;o.buy('cafe');o.desk('cafe');o.tax();assert.match(w.last(),/one tenth of your profit/);o.save(55);assert.equal(w.city().business.tax.share,0);o.save(10);o.insurance();assert.match(w.last(),/once in 12 days/);o.insure(true);assert.equal(w.shop('cafe').cover.on,true);
  let taxed=0,broke=0;for(let d=1;d<=20;d++){o.desk('cafe');if(/A decision to make/.test(w.last()))o.decide(1);
   if(w.shop('cafe').broken){broke++;assert.match(w.last(),/Bad news this morning/);assert.match(w.last(),/Your insurance pays/);const before=w.wallet();o.fix();assert.equal(before-w.wallet(),S.OWN_PART);assert.equal(w.shop('cafe').broken,null);}
   w.set(s=>({cafe:{...s.cafe,stock:Object.fromEntries(Object.keys(s.cafe.stock).map(k=>[k,300])),today:{...s.cafe.today,opened:true}}}));const jar=w.city().business.tax.jar,before=w.wallet();o.closeUp(true);if(tier!=='sprout'&&d%5===0&&/It is tax day/.test(w.last()))taxed++;o.report();const t=w.city().business.tax,r=w.log.nights.at(-1)[0];
   assert.equal(w.wallet()+t.jar+t.paid-(before+jar+(w.was??0)),r.sales-r.running-r.cover,tier+' day '+d);w.was=t.paid;if(d%5===0)assert.match(w.last(),/Tax day/);else assert.match(w.last(),/Tax so far/);}
  assert.ok(broke>=1);if(tier!=='sprout')assert.ok(taxed>=3);assert.ok(w.city().business.tax.paid>0);const t=w.city().business.tax;if(t.jar){const c=w.wallet();o.empty();assert.equal(w.wallet(),c+t.jar);}return [w.city().business.tax.paid,w.shop('cafe').cover];});
 assert.deepEqual(ends[0],ends[1]);assert.deepEqual(ends[1],ends[2]);
});
