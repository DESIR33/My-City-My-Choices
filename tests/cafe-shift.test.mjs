import assert from 'node:assert/strict';
import test from 'node:test';
import {shiftCustomer,shiftMoney,shiftSteps,SAID} from '../assets/cafe-shift.js';
import {fairPrice} from '../assets/shop-business.js';
import {clampPrice} from '../assets/shop-strategy.js';
import {CAFE_MENU,menuPrice} from '../assets/city-rules.js';
const TIERS=['sprout','builder','planner'];
// Even someone who always reaches for the biggest coin that fits never gets stuck.
const canPay=(cents,money)=>{let left=cents;for(const d of [...money].sort((a,b)=>b.value-a.value))left%=d.value;return left===0;};
test('Every order adds up at every price the owner can set, and its change can be counted out of the drawer',()=>{
 for(const tier of TIERS)for(let level=1;level<=5;level++)for(let day=1;day<=40;day++)for(let index=0;index<5;index++)for(const step of [.1,.65,1,1.35,9]){
  const price=id=>clampPrice(fairPrice('cafe',id),fairPrice('cafe',id)*step),c=shiftCustomer({day,index,tier,level,price}),sum=c.items.reduce((n,id)=>n+price(id),0),at=[tier,level,day,index,step].join();
  assert.equal(c.total,sum,at+' pays the same prices at every age');assert.ok(c.change>0&&c.change===c.paid-c.total,at);assert.ok(canPay(c.change,shiftMoney(tier,level)),at+' change '+c.change);
  assert.equal(new Set(c.items).size,c.items.length);assert.ok(c.items.length>0);for(const id of c.items)assert.ok(c.line.includes(SAID[id]),c.line);
  assert.deepEqual(shiftCustomer({day,index,tier,level,price}),c,'the same person after a reload');}
 assert.deepEqual(shiftSteps(null,'sprout'),['order','make','change']);assert.equal(shiftSteps(null,'planner').length,4);
});
test('What is sold out comes off the bill and nothing else changes',()=>{
 for(let day=1;day<30;day++){const a=shiftCustomer({day,index:0,tier:'builder',level:2}),b=shiftCustomer({day,index:0,tier:'builder',level:2,skip:[a.items[0]]});
  assert.deepEqual(b.items,a.items.slice(1));assert.equal(b.name,a.name);assert.equal(b.line,a.line);assert.equal(b.total,menuPrice(CAFE_MENU.find(m=>m.id===a.items[1])));}
});
