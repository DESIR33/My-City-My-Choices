import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {play} from './shop-play.mjs';
import {shiftCustomer} from '../assets/cafe-shift.js';
import {KITCHEN} from '../assets/cafe-kitchen.js';
import {RECIPE_USES,rushLength} from '../assets/shop-business.js';
import {skillState} from '../assets/learning/mastery.js';
import {formatMoney} from '../assets/economy.js';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const who=(w,tier)=>{const r=w.shop('cafe').today.rush;return shiftCustomer({easy:w.counter('cafe').first()&&r.index===0,day:w.day(),index:r.index,tier,level:r.level,price:w.counter('cafe').price,skip:r.skip});};
// Makes one thing by walking its recipe, and stops every pour inside the line.
function make(w,id){
 const work=w.cafe.work;w.use(KITCHEN[id].base);for(const s of KITCHEN[id].left){w.use(s);if(work.pour){w.until(()=>!work.pour||work.pour.level>=.8);if(work.pour)w.use(s);}}
 if(id==='sandwich'){for(const side of [0,1]){w.until(()=>work.grill.side===side&&work.grill.t>4.6);w.use('grill');}}
}
function open(tier,day=1,first=true){const w=play(tier,{day});w.owner.buy('cafe');if(!first)w.set(s=>({cafe:{...s.cafe,history:[{day:0,sales:1,profit:0}]}}));w.owner.desk('cafe');if(/A decision to make/.test(w.last()))w.owner.decide(1);w.owner.open();return w;}
test('The whole rush can be worked at every level, for the same prices, and every sale lands in the wallet once',()=>{
 for(const tier of ['sprout','builder','planner']){const w=open(tier),work=w.cafe.work;let sold=0,uses={};assert.equal(w.wallet(),500000);
  for(let n=0;n<rushLength(w.shop('cafe'));n++){w.until(()=>work.phase==='order');const p=who(w,tier);w.use('customer');assert.equal(work.phase,'make');
   if(n===1){w.use('mug');w.use('brew');w.until(()=>!work.pour||work.pour.level>=.8);if(work.pour)w.use('brew');uses.beans=(uses.beans||0)+1;if(!p.items.includes('coffee')){w.use('customer');assert.equal(w.shop('cafe').today.rush.misses,1,'the wrong order is a mistake');}w.use('bin');}
   for(const id of p.items){make(w,id);for(const k of RECIPE_USES[id])uses[k]=(uses[k]||0)+1;w.use('customer');}
   if(tier!=='sprout'){w.until(()=>work.phase==='total');w.answer(r=>w.cafe.answer(r),formatMoney(p.total),(p.total/100).toFixed(2));}
   w.until(()=>work.phase==='change');const before=w.wallet();work.give();assert.equal(w.wallet(),before,'not before the change is right');assert.equal(w.change(work.till,p.change),0);const misses=w.shop('cafe').today.rush.misses;work.give();work.give();sold+=p.total;
   const tips=w.shop('cafe').today.tips;assert.equal(w.wallet()-500000,sold+tips);assert.ok(misses>0,'giving no change at all counts as a mistake');}
  w.until(()=>!w.hands.active());assert.match(w.last(),/rush is over/i);const t=w.shop('cafe').today;assert.equal(t.sales,sold);assert.equal(t.served,4);assert.ok(t.rush.done);
  const fresh=play(tier);fresh.owner.buy('cafe');for(const [k,n] of Object.entries(fresh.shop('cafe').stock))assert.equal(w.shop('cafe').stock[k],n-(uses[k]||0),tier+' '+k);
  w.owner.open();assert.equal(w.hands.active(),false,'one rush a day');for(const id of ['read.detail','change.make'])assert.ok(skillState(w.learning(),id).attempts.length>=4);assert.ok(w.made.every(a=>!a.visible),'everyone has gone home');}
});
const DAY=[...Array(40).keys()].map(d=>d+1).find(day=>{const [a,b]=shiftCustomer({day,index:0,tier:'builder',level:1}).items;return !RECIPE_USES[a].some(k=>RECIPE_USES[b].includes(k));});
test('Sold out: the player says sorry, the customer takes the rest or leaves, and it costs reputation',()=>{
 // A day whose first order shares no supplies.
 const w=open('builder',DAY,false),work=w.cafe.work;w.until(()=>work.phase==='order');const p=who(w,'builder'),rating=w.shop('cafe').rating;
 w.set(s=>({cafe:{...s.cafe,stock:Object.fromEntries(Object.keys(s.cafe.stock).map(k=>[k,RECIPE_USES[p.items[0]].includes(k)?0:9]))}}));w.use('customer');assert.ok(w.tools().includes('Sorry, sold out'));w.use(KITCHEN[p.items[0]].base);assert.match(w.log.said.at(-1),/left\. Say sorry/);assert.equal(work.held,null);
 w.tool('Sorry, sold out');assert.equal(w.shop('cafe').today.lost,1);assert.ok(w.shop('cafe').rating<rating);assert.deepEqual(w.shop('cafe').today.rush.skip,[p.items[0]]);assert.ok(!who(w,'builder').items.includes(p.items[0]));
 w.set(s=>({cafe:{...s.cafe,stock:Object.fromEntries(Object.keys(s.cafe.stock).map(k=>[k,0]))}}));w.run();if(work.phase==='make'){w.hands.active();work.pause();w.owner.open();w.until(()=>work.phase==='make');w.tool('Sorry, sold out');}
 w.until(()=>w.shop('cafe').today.rush.index===1);assert.equal(w.shop('cafe').today.sales,0,'nothing sold, nothing earned');
});
test('A break keeps the place in the rush',()=>{
 const w=open('planner'),work=w.cafe.work;w.until(()=>work.phase==='order');w.use('customer');work.pause();assert.equal(w.hands.active(),false);assert.equal(w.shop('cafe').today.rush.step,1);w.owner.desk('cafe');assert.match(w.last(),/Back to the rush/);w.owner.open();w.until(()=>work.phase==='make');
});
function counter(){const actor=(x,z)=>{const a=new THREE.Group();a.position.set(x,.21,z);a.userData.character={last:new THREE.Vector2()};return a;},w=play('builder');globalThis.endPartyTalk=()=>{if(globalThis.partyTalk){globalThis.partyTalk.end();globalThis.partyTalk=null;}};w.player.position.set(-25,.21,-36.6);return {...w,actor};}
test('Every view has a phone version, and panels follow an order being made',()=>{
 const w=counter();for(const kind of ['order','watch'])for(const aspect of [1.78,1.33,.54]){w.cafe.face(kind);const v=globalThis.partyTalk.view(aspect);assert.ok(v.position.every(Number.isFinite)&&v.fov>30&&v.fov<=78);assert.ok(v.position[0]>-40.5&&v.position[0]<-19.4&&v.position[2]>-40.6&&v.position[2]<-27);endPartyTalk();}
 w.cafe.face('watch');assert.equal(globalThis.partyTalk.live,true);endPartyTalk();
 assert.match(html,/globalThis\.partyTalk\?\.live\?Math\.min\(frameTime,\.04\)/);assert.match(html,/face\('watch'\)/);assert.match(html,/foodPic\{/);assert.ok(readFileSync(new URL('../assets/cafe/menu.webp',import.meta.url)).length<90000);
});
test('At the bakery the same counter faces the baker, and puts everyone back',()=>{
 const w=counter(),baker=w.actor(-38,-98.25),shop=globalThis.mapleBakery;shop.baker=()=>baker;w.player.position.set(-41,.21,-90);w.cafe.face('bakery');assert.ok(globalThis.partyTalk);assert.ok(Math.abs(w.player.position.x+38)<.01&&w.player.position.z>-96.3);for(const aspect of [1.78,.54]){const [x,,z]=globalThis.partyTalk.view(aspect).position;assert.ok(x>-48.5&&x<-35.4&&z>-99&&z<-80);}
 endPartyTalk();assert.deepEqual(w.player.position.toArray(),[-41,.21,-90]);assert.ok(!baker.userData.character.lookAt);shop.baker=()=>null;w.cafe.face('bakery');assert.ok(!globalThis.partyTalk,'and without a baker the plain menu stays');
});
