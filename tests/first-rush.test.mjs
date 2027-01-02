import assert from 'node:assert/strict';
import test from 'node:test';
import {formatValue} from '../assets/learning/format.js';
import {play,levelFor} from './shop-play.mjs';
import {shiftCustomer} from '../assets/cafe-shift.js';
import {bakeBatch,bakeSale,bakeCups,canMeasure,cupFor} from '../assets/bake-shift.js';
import {marketCustomer} from '../assets/market-rules.js';
const TIERS=['sprout','builder','planner'],IDS=['cafe','bakery','market'];
const start=(id,tier)=>{const w=play(tier);w.owner.buy(id);w.owner.desk(id);w.owner.open();return w;};
// A beginner who knows nothing: uses only what the arrow points at, answers the questions and counts the change.
function follow(w,id,{served=99}={}){
 const at=()=>id==='market'?w.store:w[id].work,said=[];let steps=0;
 while(w.hands.active()&&w.shop(id).today.served<served){
  assert.ok(steps++<4000,'stuck at '+at().phase+' | '+said.slice(-4).join(' / '));const s=w.hands.session,phase=at().phase;const line=s.coach();if(line&&line!==said.at(-1))said.push(line);assert.ok(!/undefined|NaN|null/.test(line),line);
  if(phase==='choose'){w.bakery.choose('roll');continue;}
  if(phase==='change'){const c=w.log.ticket,cents=t=>Math.round(Number(t.replace(/[$,]/g,''))*100),m=c.match(/Count up from (\$[\d.,]+) to (\$[\d.,]+)/);w.change(at().till,cents(m[2].replace(/\.$/,''))-cents(m[1]));at().give();continue;}
  if(phase==='total'||phase==='set'){if(phase==='set')w.run(.6);if(/learnFeedback|class="choice"|input/.test(w.last())){const api=id==='cafe'?w.cafe:w.bakery,opts=[...w.last().matchAll(/class="choice"[^>]*>([^<]+)<\/button>/g)].map((_,i)=>i);if(opts.length){for(const i of opts){if(at().phase!==phase)break;api.answer(i);}}else if(id==='cafe')api.answer(w.last().match(/\$([\d.]+)/)[1]);else api.answer(formatValue(bakeBatch({day:w.day(),index:0,tier:tier(w),level:levelFor(w.learning(),'fractions.measure'),make:'roll',easy:true}).oven.out,'time'));}w.run(.3);continue;}
  const g=s.guide(),t=g&&s.targets().find(t=>t.id===g.id&&(!t.when||t.when()));if(!t){w.run(.1);continue;}
  const first=w.shop(id).today.rush.index===0;if(first&&!at().pour)assert.ok(g.always,tier(w)+' '+id+' '+phase+' '+g.id);
  if(at().pour?.on&&at().pour.level<.85){w.run(.05);continue;}w.use(t.id);
 }
 return said;
}
const tier=w=>w.learning().tier;
test('Somebody who only does what the arrow shows serves the first customer in every shop, without a mistake',()=>{
 for(const id of IDS)for(const t of TIERS){const w=start(id,t),said=follow(w,id,{served:1}),d=w.shop(id).today;assert.equal(d.served,1,t+' '+id);assert.ok(d.careful===1||t!=='sprout'&&id!=='market',t+' '+id+' careful');assert.ok(said.length>=(id==='market'?4:5),said.join(' / '));assert.match(said.join(' / '),/Count out the change/);}
});
test('The youngest can finish a whole first rush that way, in every shop',()=>{
 for(const id of IDS){const w=start(id,'sprout');follow(w,id);assert.equal(w.hands.active(),false);assert.match(w.last(),/rush is over/i);if(id!=='market')assert.equal(w.shop(id).today.lost,0,id);}
});
test('The first spill is free, and the next one costs stock',()=>{
 const w=start('cafe','builder'),work=w.cafe.work;const pour=()=>{w.until(()=>work.phase==='make');w.use('mug');w.use('brew');w.until(()=>!work.pour.on);};w.until(()=>work.phase==='order');w.use('customer');const beans=w.shop('cafe').stock.beans;pour();assert.equal(w.shop('cafe').today.rush.misses,0);assert.equal(w.shop('cafe').stock.beans,beans-1,'only the coffee itself');assert.match(w.log.said.at(-1),/No harm done/);
});
test('The help is for the first day only, and reading an order stays the player’s own work',()=>{
 for(const id of IDS){const w=start(id,'builder');assert.equal(w.counter(id).first(),true);w.set(s=>({[id]:{...s[id],history:[{day:0,sales:1,profit:0}]}}));assert.equal(w.counter(id).first(),false);assert.equal(w.hands.session.coach(),'');}
 const w=start('cafe','builder');follow(w,'cafe',{served:1});w.until(()=>w.cafe.work.phase==='order');w.use('customer');const g=w.hands.session.guide();assert.ok(!g.always&&g.after>0);assert.match(w.hands.session.coach(),/^Read what/);
});
test('The first order is one plain thing at every level, and can be paid and measured',()=>{
 for(const t of TIERS)for(let level=1;level<=5;level++)for(let day=1;day<40;day++){const c=shiftCustomer({day,index:0,tier:t,level,easy:true});assert.deepEqual(c.items,['coffee']);assert.equal(c.line,'Hi! May I have a coffee, please?');assert.ok(c.change>0);
  for(const make of ['roll','croissant','muffin']){const b=bakeBatch({day,index:0,tier:t,level,make,easy:true});assert.equal(b.times,1);for(const p of b.parts)assert.ok(p.need===p.card&&canMeasure(p.need,bakeCups(t,level)),[t,level,make,p.id].join());assert.equal(bakeSale({day,index:0,tier:t,level,make,easy:true}).items.length,1);}
  for(const p of bakeBatch({day,index:1,tier:t,level,make:'roll'}).parts){let left=p.need,n=0;while(left>0){const i=cupFor(left,bakeCups(t,level));assert.ok(i>=0&&n++<20,t+' '+level+' '+p.need);left-=bakeCups(t,level)[i].value;}assert.equal(left,0);}
  const m=marketCustomer({day,index:0,tier:t,easy:true});assert.equal(new Set(m.items).size,2);assert.equal(m.items.length,2);}
});
