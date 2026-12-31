import assert from 'node:assert/strict';
import test from 'node:test';
import {shiftCustomer,shiftMoney,shiftSteps,freshShift,restoreShift,startShift,advanceShift,missShift,shiftDone,shiftWage,shiftTips,SHIFT_LENGTH,RECIPES,SAID} from '../assets/cafe-shift.js';
import {CAFE_MENU,menuPrice,restoreCityLife,freshCityLife} from '../assets/city-rules.js';
const TIERS=['sprout','builder','planner'];
// Even someone who always reaches for the biggest coin that fits never gets stuck.
const canPay=(cents,money)=>{let left=cents;for(const d of [...money].sort((a,b)=>b.value-a.value))left%=d.value;return left===0;};

test('Every order adds up, can be paid, and its change can be counted out of the drawer',()=>{
 for(const tier of TIERS)for(let level=1;level<=5;level++)for(let day=1;day<=40;day++)for(let index=0;index<SHIFT_LENGTH[tier];index++){
  const c=shiftCustomer({day,index,tier,level}),sum=c.items.reduce((n,id)=>n+menuPrice(CAFE_MENU.find(m=>m.id===id),tier),0),at=[tier,level,day,index].join();
  assert.equal(c.full,sum,at);assert.equal(c.total,sum*(100-c.off)/100,at);assert.ok(c.change>0&&c.change===c.paid-c.total,at);assert.ok(canPay(c.change,shiftMoney(tier,level)),at+' change '+c.change);
  assert.equal(new Set(c.items).size,c.items.length);for(const id of c.items)assert.ok(c.line.includes(SAID[id]),c.line);assert.ok(c.items.includes(c.make)&&RECIPES[c.make].length===3);
  if(tier==='sprout'&&level<=2)assert.equal(c.change%100,0,'whole dollars for the youngest');if(tier==='sprout')assert.equal(c.off,0);
  assert.deepEqual(shiftCustomer({day,index,tier,level}),c,'the same person after a reload');}
 assert.ok([1,2,3].some(day=>shiftCustomer({day,index:1,tier:'planner',level:3}).total%100),'planners meet cents');
});

test('A shift runs its length, pays once a day, and tips more for careful work but always tips',()=>{
 for(const tier of TIERS){let s=startShift(freshShift(),{day:4,level:1}).state,end=null,steps=0;
  for(let i=0;i<40&&!end;i++){if(s.active.index===1&&s.active.step===0&&!s.active.misses)s=missShift(s);const r=advanceShift(s,tier,2);s=r.state;end=r.receipt;steps++;assert.deepEqual(restoreShift(JSON.parse(JSON.stringify(s))),s,'survives a save at every step');}
  assert.equal(steps,SHIFT_LENGTH[tier]*shiftSteps(null,tier).length);assert.deepEqual(end,{day:4,served:SHIFT_LENGTH[tier],neat:SHIFT_LENGTH[tier]-1});assert.ok(shiftDone(s,4));
  assert.equal(startShift(s,{day:4,level:1}).ok,false);assert.equal(startShift(s,{day:5,level:1}).ok,true);assert.equal(advanceShift(s,tier).receipt,undefined);
  assert.ok(shiftTips(end,tier)<shiftTips({...end,neat:end.served},tier)&&shiftTips({...end,neat:0},tier)>0);assert.ok(shiftWage(tier)>0);}
});

test('Broken saves fall back, and the shift is kept with the city',()=>{
 assert.deepEqual(restoreShift(null),freshShift());assert.deepEqual(restoreShift({active:{day:1,index:9},receipts:[{day:-1},{day:2,served:4,neat:9},{day:3,served:3,neat:1},{day:3,served:3,neat:1}]}),{active:null,receipts:[{day:3,served:3,neat:1}]});
 assert.equal(restoreShift({active:{day:3,index:0,level:1,step:0,neat:0},receipts:[{day:3,served:3,neat:1}]}).active,null,'a paid day cannot be reopened');
 const life=freshCityLife();life.cafeShift=startShift(life.cafeShift,{day:2,level:3}).state;assert.deepEqual(restoreCityLife(JSON.parse(JSON.stringify(life))).cafeShift,life.cafeShift);
});
