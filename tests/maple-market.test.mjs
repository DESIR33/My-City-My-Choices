import assert from 'node:assert/strict';
import test from 'node:test';
import {play} from './shop-play.mjs';
import {GOODS,good,goodPrice,spotOf,marketCustomer,MARKET_FLOOR,STAFF_FLOOR,MARKET_SOLIDS,buyGroceries,restoreMarket,freshMarket} from '../assets/market-rules.js';
import {priceAt} from '../assets/shop-business.js';
import {shiftMoney} from '../assets/cafe-shift.js';
import {onFloor,routeOn} from '../assets/shop-hands.js';
const canPay=(cents,money)=>{let left=cents;for(const d of [...money].sort((a,b)=>b.value-a.value))left%=d.value;return left===0;};
function open(tier,order){const w=play(tier);w.owner.buy('market');if(order){w.owner.desk('market');w.owner.supplies();for(const [id,n] of Object.entries(order))w.owner.add(id,n);w.owner.fast(true);w.owner.place();}w.owner.desk('market');w.owner.open();return w;}
function serve(w,tier){
 const r=w.shop('market').today.rush,c=marketCustomer({easy:w.counter('market').first()&&r.index===0,day:w.day(),index:r.index,tier,price:w.counter('market').price,stock:w.shop('market').stock});w.until(()=>w.store.phase==='scan');while(w.store.belt.length)w.use('item-'+w.store.belt[0].i);w.until(()=>w.store.phase==='change');
 const before=w.wallet();w.store.give();assert.equal(w.wallet(),before);w.change(w.store.till,c.change);w.store.give();w.store.give();assert.equal(w.wallet()-before,c.total,'paid once, and no tip after a slip');return c;
}
test('Every shelf can be reached, and customers only get what is there, at the price on the card',()=>{
 const start={x:-18,z:-81.4};for(const g of GOODS){const [x,z]=spotOf(g.id).stand;assert.ok(onFloor(MARKET_FLOOR,x,z),g.id);assert.ok(!MARKET_SOLIDS.some(([a,b,w,d])=>Math.abs(x-a)<w/2&&Math.abs(z-b)<d/2),g.id);assert.ok(routeOn(MARKET_FLOOR,start,{x,z}),g.id);assert.ok(routeOn(STAFF_FLOOR,{x:-23.72,z:-83.3},{x,z}),g.id+' from the desk');}
 for(const tier of ['sprout','builder','planner'])for(let day=1;day<60;day++)for(let index=0;index<3;index++)for(const step of [0,2,4]){const price=id=>priceAt('market',id,step),stock=Object.fromEntries(GOODS.map((g,i)=>[g.id,(i+day)%3])),c=marketCustomer({day,index,tier,price,stock});
  for(const id of new Set(c.items))assert.ok(c.items.filter(i=>i===id).length<=stock[id]);for(const id of c.short)assert.ok(good(id));assert.equal(c.total,c.items.reduce((n,id)=>n+price(id),0));assert.ok(c.change>0&&canPay(c.change,shiftMoney(tier,3)));assert.ok(marketCustomer({day,index,tier}).items.length>=(tier==='sprout'?2:3));}
});
test('The owner unpacks, then runs the checkout at every level, and the shelves really empty',()=>{
 for(const tier of ['sprout','builder','planner']){const w=open(tier,{rice:1,cheese:2});assert.equal(w.store.phase,'unpack');assert.equal(w.shop('market').stock.cheese,0);
  while(Object.keys(w.shop('market').boxes).length){const id=w.store.boxes[0].id;w.use('box-'+id);w.use('shelf-soup');assert.match(w.log.said.at(-1),/The box says/);let taps=0;while(w.shop('market').boxes[id]){w.use('shelf-'+id);taps++;}assert.ok(taps<=4,'a few taps, however big the box');}
  assert.deepEqual([w.shop('market').stock.rice,w.shop('market').stock.cheese],[12,24]);w.until(()=>w.store.phase==='walk');w.use('desk');const was={...w.shop('market').stock},sold=[];for(let n=0;n<3;n++)sold.push(...serve(w,tier).items);
  w.until(()=>!w.hands.active());assert.match(w.last(),/rush is over/i);for(const id of Object.keys(was))assert.equal(w.shop('market').stock[id],was[id]-sold.filter(i=>i===id).length);assert.equal(w.shop('market').today.served,3);assert.equal(globalThis.mapleMarket.away,false);}
});
test('Opening with boxes still closed works, and they can be unpacked after the rush',()=>{
 const w=open('builder',{milk:1,soap:1});w.tool('Open the checkout');w.use('desk');for(let n=0;n<3;n++)serve(w,'builder');w.until(()=>!w.hands.active());assert.equal(w.shop('market').boxes.milk,12);w.owner.desk('market');assert.match(w.last(),/Unpack the delivery/);w.owner.unpack();for(const id of ['milk','soap']){w.use('box-'+id);while(w.shop('market').boxes[id])w.use('shelf-'+id);}w.until(()=>!w.hands.active());assert.match(w.last(),/All unpacked/);
});
test('Someone else’s store is for shopping with your own money',()=>{
 const w=play('builder',{cash:1500});w.store.open();assert.match(w.last(),/Buy this store/);w.store.shop();w.use('milk');w.use('soup');w.use('soup');w.tool('Put one back');w.use('clerk');assert.match(w.last(),/Ready to pay/);w.store.paySelf();assert.equal(w.wallet(),1500-goodPrice('milk')-goodPrice('soup'));w.store.paySelf();assert.equal(w.wallet(),1500-goodPrice('milk')-goodPrice('soup'),'paid once');
 const r=buyGroceries({},800,['milk'],3);assert.ok(r.ok);assert.deepEqual(restoreMarket(JSON.parse(JSON.stringify(r.state.market))),r.state.market);assert.equal(buyGroceries({},100,['milk'],3).ok,false);assert.deepEqual(restoreMarket({receipts:[{day:0}],lists:[1]}),freshMarket());
});
