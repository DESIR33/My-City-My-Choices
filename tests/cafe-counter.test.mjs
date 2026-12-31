import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
const fields={};globalThis.document={querySelector:s=>fields[s]??=({textContent:'',innerHTML:'',classList:{add(){}}}),querySelectorAll:()=>[]};globalThis.window=globalThis;
const {createCafeCounter}=await import('../assets/cafe-counter.js'),{shiftCustomer,shiftMoney,SHIFT_LENGTH,shiftWage,shiftTips}=await import('../assets/cafe-shift.js'),{CAFE_MENU,freshCityLife,restoreCityLife}=await import('../assets/city-rules.js'),{freshLearning,skillState}=await import('../assets/learning/mastery.js'),{setEconomyTier,formatMoney}=await import('../assets/economy.js');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function world(tier){
 setEconomyTier(tier);const actor=(x,z)=>{const a=new THREE.Group();a.position.set(x,.21,z);a.userData.character={last:new THREE.Vector2()};return a;};
 const player=actor(-25,-36.6),cashier=actor(-24.8,-40.05),log={panels:[],earned:[],saves:0,cues:0},made=[];let city=freshCityLife(),learning={...freshLearning('t'),tier};
 globalThis.endPartyTalk=()=>{if(globalThis.partyTalk){globalThis.partyTalk.end();globalThis.partyTalk=null;}};
 const game={show:h=>{endPartyTalk();log.panels.push(h);},close:()=>endPartyTalk(),player,characters:{create:o=>{const a=actor(o.x,o.z);made.push(a);return a;},setAppearance(){},setActivity(a,type){a.userData.character.activity=type;}},cafeActivity:{cashier,root:new THREE.Group(),queue:[],customers:[]},civicWorld:{cafeInside:p=>p.z>-60,bakeryInside:p=>p.z<-60},modal:{classList:{add(){}}},notify:t=>log.note=t,city:()=>city,save:()=>{log.saves++;city=restoreCityLife(JSON.parse(JSON.stringify(city)));},tier:()=>tier,day:()=>3,money:c=>formatMoney(c),name:()=>'Ana',payday:()=>8,cue:()=>log.cues++,learning:()=>learning,learn:f=>{learning=f(learning);},earn:(label,wage,tips)=>{log.earned.push([wage,tips]);return tier==='planner'?0:wage;},saveForGoal:c=>log.saved=c};
 return {game,log,player,cashier,made,counter:createCafeCounter(game),city:()=>city,learning:()=>learning,last:()=>log.panels.at(-1)};
}
const who=(w,tier)=>{const a=w.city().cafeShift.active;return shiftCustomer({day:a.day,index:a.index,tier,level:a.level});};

test('A whole shift can be worked at every age, pays once, and puts everyone back',()=>{
 for(const tier of ['sprout','builder','planner']){const w=world(tier),c=w.counter,home=w.player.position.clone();c.shift();assert.match(w.last(),/Tie on the apron/);c.start();
  for(let n=0;n<SHIFT_LENGTH[tier];n++){const p=who(w,tier);assert.ok(w.last().includes(p.line));
   if(n===0){c.take();assert.equal(w.city().cafeShift.active.misses,0,'an empty order is not a mistake');}
   if(n===1){c.pick(CAFE_MENU.findIndex(m=>!p.items.includes(m.id)));c.take();assert.match(fields['#cafeSay'].textContent,/did not ask for/);c.pick(CAFE_MENU.findIndex(m=>!p.items.includes(m.id)));}
   for(const id of p.items)c.pick(CAFE_MENU.findIndex(m=>m.id===id));c.take();assert.match(w.last(),/recipeSteps/);assert.equal(/recipeCard/.test(w.last()),tier!=='planner');
   assert.ok(w.player.position.y>home.y+.3,'on the step stool');c.cook(0);c.cook(1);c.ready();assert.match(w.last(),/recipeSteps/,'not before it is made');c.cook(2);c.ready();c.ready();
   if(tier!=='sprout'){assert.match(w.last(),/Ring it up/);if(tier==='planner')c.answer((p.total/100).toFixed(2));else for(let i=0;i<4&&/Ring it up/.test(w.last());i++)c.answer(i);}
   assert.match(w.last(),/pays with/);if(n===0){c.pause();assert.deepEqual(w.player.position.toArray(),home.toArray(),'a break steps down from behind the counter');assert.equal(w.cashier.position.x,-24.8);assert.match(c.shiftButton(),/Back to my shift/);c.next();}
   c.give();assert.equal(w.log.earned.length,0);let left=p.change;const m=shiftMoney(tier,w.city().cafeShift.active.level);while(left){const i=m.map((d,k)=>[d.value,k]).filter(([v])=>v<=left).sort((a,b)=>b[0]-a[0])[0][1];c.add(i);left-=m[i].value;}
   c.give();c.give();c.add(0);assert.match(w.last(),/in the tip jar/);if(w.city().cafeShift.active)assert.equal(w.city().cafeShift.active.misses,0,'a double tap is not the next customer’s mistake');if(n<SHIFT_LENGTH[tier]-1)c.next();}
  const receipt=w.city().cafeShift.receipts[0];assert.deepEqual(w.log.earned,[[shiftWage(tier),shiftTips(receipt,tier)]]);c.give();assert.equal(w.log.earned.length,1,'the last button cannot pay twice');
  c.end();assert.match(w.last(),/Save it all for my goal/);assert.equal(/next paycheck/.test(w.last()),tier==='planner');c.save(1e9);assert.equal(w.log.saved,shiftTips(receipt,tier)+(tier==='planner'?0:shiftWage(tier)));w.log.saved=0;c.save(500);assert.equal(w.log.saved,0,'only once');
  endPartyTalk();assert.deepEqual(w.player.position.toArray(),home.toArray());assert.ok(w.made.every(a=>!a.visible));assert.equal(c.shiftButton(),'');c.shift();assert.match(w.log.note,/next business day/);
  for(const id of ['read.detail','change.make'])assert.equal(skillState(w.learning(),id).attempts.length,SHIFT_LENGTH[tier]);}
});

test('Every view has a phone version, and panels follow an order being made',()=>{
 const w=world('builder');for(const kind of ['order','watch'])for(const aspect of [1.78,1.33,.54]){w.counter.face(kind);const v=globalThis.partyTalk.view(aspect);assert.ok(v.position.every(Number.isFinite)&&v.fov>30&&v.fov<=78);assert.ok(v.position[0]>-40.5&&v.position[0]<-19.4&&v.position[2]>-40.6&&v.position[2]<-27);endPartyTalk();}
 w.counter.face('watch');assert.equal(globalThis.partyTalk.live,true);endPartyTalk();
 assert.match(html,/globalThis\.partyTalk\?\.live\?Math\.min\(frameTime,\.04\)/);assert.match(html,/face\('watch'\)/);assert.match(html,/foodPic\{/);assert.ok(readFileSync(new URL('../assets/cafe/menu.webp',import.meta.url)).length<90000);
});

test('At the bakery the same counter faces the baker, and never from the wrong shop',()=>{
 const w=world('builder'),baker=new THREE.Group();baker.position.set(-38,.21,-98.25);baker.userData.character={};globalThis.mapleBakery={baker:()=>baker};
 w.counter.face('bakery');assert.ok(!globalThis.partyTalk,'not from the cafe');w.player.position.set(-41,.21,-90);w.counter.face('order');assert.ok(!globalThis.partyTalk,'nor the cafe from the bakery');
 w.counter.face('bakery');assert.ok(globalThis.partyTalk);assert.ok(Math.abs(w.player.position.x+38)<.01&&w.player.position.z>-96.3);for(const aspect of [1.78,.54]){const [x,,z]=globalThis.partyTalk.view(aspect).position;assert.ok(x>-48.5&&x<-35.4&&z>-99&&z<-80);}
 endPartyTalk();assert.deepEqual(w.player.position.toArray(),[-41,.21,-90]);assert.ok(!baker.userData.character.lookAt);delete globalThis.mapleBakery;w.counter.face('bakery');assert.ok(!globalThis.partyTalk,'and without a baker the plain menu stays');
});
