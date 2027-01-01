import assert from 'node:assert/strict';
import test from 'node:test';
import {BATCHES,CARD_FOR,JUG,bakeCups,bakeBatch,canMeasure,measureHint,bakeSale} from '../assets/bake-shift.js';
import {amountText,cupText,fractionsMeasure} from '../assets/learning/generators/kitchen.js';
const each=f=>{for(const tier of ['sprout','builder','planner'])for(let level=1;level<=5;level++)for(let day=1;day<=60;day++)for(let index=0;index<BATCHES;index++)f(bakeBatch({day,index,tier,level}),tier,level,day,index);};

test('Every batch can be measured exactly with the cups on the counter, and fits the jug',()=>{
 const times={sprout:new Set(),builder:new Set(),planner:new Set()};
 each((b,tier,level,day,index)=>{times[tier].add(b.times);assert.equal(b.count,CARD_FOR*b.times);assert.ok(Number.isInteger(b.count));
  for(const p of b.parts){assert.equal(p.need,p.card*b.times);assert.ok(p.need<=JUG&&canMeasure(p.need,b.tools),`${tier} ${level} ${p.id} ${p.need}`);assert.ok(!cupText(p.need).includes('/')&&!cupText(p.card).includes('/'));}
  if(tier==='sprout'&&index===0)assert.equal(b.times,1);else assert.notEqual(b.times,1);assert.equal(b.parts.length,tier==='sprout'?2:3);assert.deepEqual(b,bakeBatch({day,index,tier,level}),'the same after a reload');});
 assert.deepEqual([...times.sprout].sort(),[1,2]);assert.ok(times.builder.size===3&&times.planner.size===3,JSON.stringify([...times.builder,...times.planner]));
 for(let day=1;day<20;day++)assert.equal(new Set([0,1,2].map(index=>bakeBatch({day,index,tier:'builder',level:2}).make)).size,3,'three different things a day');
 for(const tier of ['builder','planner'])for(let level=1;level<=5;level++)for(let day=1;day<60;day++)assert.ok(new Set([0,1,2].map(index=>bakeBatch({day,index,tier,level}).times)).size>1,'not the same sum all shift');
 assert.deepEqual(bakeCups('sprout',1).map(c=>c.value),[12,6]);assert.equal(bakeCups('planner').length,4);assert.ok(!canMeasure(5,bakeCups('planner'))&&!canMeasure(0,bakeCups('planner'))&&!canMeasure(4.5,bakeCups('planner')));
});

test('The oven clock is right and stays in the morning or early afternoon',()=>each(({oven},tier)=>{assert.equal(oven.out,oven.start+oven.bake*oven.trays);assert.ok(oven.start>=480&&oven.out<840&&oven.start%5===0);if(tier==='sprout')assert.equal(oven.start%60+oven.bake,30);if(tier==='planner')assert.equal(oven.trays,2);}));

test('Hints say which way to go, then show the sum, and are always true',()=>{
 each(b=>{for(const p of b.parts)for(const given of [0,p.need+3])for(const misses of [1,2]){const h=measureHint(b,p,given,misses);assert.match(h,given<p.need?/^Not enough/:/^A bit too much/);assert.ok(!/undefined|NaN|\/12/.test(h),h);if(misses===2)assert.ok(h.includes(cupText(p.need)),h);}});
 const b={times:1.5,count:9},p={id:'flour',card:18,need:27};assert.equal(measureHint(b,p,3,2),'Not enough yet. Half of 1½ cups is ¾ cup. 1½ cups + ¾ cup makes 2¼ cups.');
 assert.equal(measureHint({times:.5,count:3},{id:'milk',card:6,need:3},9,2),'A bit too much. Half of ½ cup is ¼ cup.');
 assert.deepEqual([3,4,12,18,20,5,17,36].map(amountText),['¼','⅓','1','1½','1⅔','5/12','1 and 5/12','3']);assert.deepEqual([6,12,15].map(cupText),['½ cup','1 cup','1¼ cups']);
});

test('The owner picks what to bake, and customers only get what is on the shelf',()=>{
 for(const make of ['roll','croissant','muffin'])for(const tier of ['sprout','builder','planner'])for(let day=1;day<30;day++)for(let index=0;index<3;index++){const b=bakeBatch({day,index,tier,level:2,make});assert.equal(b.make,make);assert.ok(b.parts.every(p=>canMeasure(p.need,b.tools)));
  const shelf={roll:1,muffin:0,croissant:3},price=id=>({roll:175,muffin:650,croissant:525})[id],s=bakeSale({day,index,tier,level:2,make,price,shelf});for(const i of s.items)assert.ok(i.n>0&&i.n<=shelf[i.id]);assert.ok(!s.items.some(i=>i.id==='muffin'));assert.equal(s.total,s.items.reduce((n,i)=>n+i.n*price(i.id),0));assert.ok(s.change>0&&s.change===s.paid-s.total);if(make==='muffin')assert.ok(s.short.includes('muffin'));}
 assert.equal(bakeSale({day:1,index:0,tier:'builder',level:1,shelf:{}}).items.length,0);
});

test('Fraction questions for the parent report have the right answers',()=>{
 const read=s=>{const m=s.match(/^(\d+)?([¼⅓½⅔¾])? cups?$/);return (Number(m[1])||0)*12+({'¼':3,'⅓':4,'½':6,'⅔':8,'¾':9}[m[2]]||0);};
 for(let i=0;i<400;i++){for(const [level,times] of [[2,2],[3,.5],[4,1.5]]){const q=fractionsMeasure(level,i),card=read(q.prompt.match(/needs (.+? cups?) of/)[1]);assert.equal(read(q.correct),card*times,q.prompt);}
  const q=fractionsMeasure(5,i);assert.equal(read(q.correct),read(q.prompt.match(/needs (.+? cups?) of/)[1])*Number(q.prompt.match(/for (\d+) muffins\?/)[1])/6);const one=fractionsMeasure(1,i),[part,all]=[...one.prompt.matchAll(/(\d*[¼⅓½]?) cups?/g)].map(m=>read(m[0]));assert.equal(one.answer*part,all,one.prompt);}
});
