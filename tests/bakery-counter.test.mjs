import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
const fields={};globalThis.document={querySelector:s=>fields[s]??=({textContent:'',innerHTML:'',style:{},classList:{add(){}}}),querySelectorAll:()=>[]};globalThis.window=globalThis;
const {createBakeryCounter}=await import('../assets/bakery-counter.js'),{bakeBatch,BATCHES}=await import('../assets/bake-shift.js'),{shiftWage,shiftTips}=await import('../assets/cafe-shift.js'),{freshCityLife,restoreCityLife}=await import('../assets/city-rules.js'),{freshLearning,skillState}=await import('../assets/learning/mastery.js'),{formatValue}=await import('../assets/learning/format.js'),{setEconomyTier,formatMoney}=await import('../assets/economy.js'),{createCharacterSystem}=await import('../assets/characters.js');
function world(tier){
 setEconomyTier(tier);const actor=(x,z)=>{const a=new THREE.Group();a.position.set(x,.21,z);a.userData.character={last:new THREE.Vector2()};return a;},player=actor(-41,-90),baker=actor(-38,-98.25),log={panels:[],earned:[],saved:0};let city=freshCityLife(),learning={...freshLearning('t'),tier};
 globalThis.mapleBakery={baker:()=>baker};globalThis.endPartyTalk=()=>{if(globalThis.partyTalk){globalThis.partyTalk.end();globalThis.partyTalk=null;}};
 const root=new THREE.Group(),counter=createBakeryCounter({show:h=>{endPartyTalk();for(const k in fields)delete fields[k];log.panels.push(h);},close:()=>endPartyTalk(),player,characters:{setActivity(){}},root,civicWorld:{bakeryInside:()=>true},modal:{classList:{add(){}}},notify:t=>log.note=t,city:()=>city,save:()=>{city=restoreCityLife(JSON.parse(JSON.stringify(city)));},tier:()=>tier,day:()=>3,money:formatMoney,name:()=>'Ana',payday:()=>8,cue(){},learning:()=>learning,learn:f=>{learning=f(learning);},earn:(label,wage,tips)=>{log.earned.push([label,wage,tips]);return tier==='planner'?0:wage;},saveForGoal:c=>log.saved=c});
 return {counter,log,player,baker,root,city:()=>city,learning:()=>learning,last:()=>log.panels.at(-1),batch:()=>{const a=city.bakeryShift.active;return bakeBatch({day:a.day,index:a.index,tier,level:a.level});}};
}
const scoops=(b,need)=>{const ok=[[]];for(let v=1;v<=need;v++)for(const [i,c] of b.tools.entries())if(v>=c.value&&ok[v-c.value]&&(!ok[v]||ok[v].length>ok[v-c.value].length+1))ok[v]=[...ok[v-c.value],i];return ok[need];};

test('A whole baking shift can be worked at every age, pays once, and puts everyone back',()=>{
 for(const tier of ['sprout','builder','planner']){const w=world(tier),c=w.counter,home=[w.player,w.baker].map(a=>a.position.toArray().join());c.shift();assert.match(w.last(),/Tie on the apron/);c.start();
  for(let n=0;n<BATCHES;n++){const b=w.batch();assert.ok(w.last().includes('Make '+b.count+' '+b.name));assert.equal(w.player.userData.character.stool,.28);
   c.pour();assert.equal(w.city().bakeryShift.active.misses,0,'an empty jug is not a mistake');
   if(n===1){c.scoop(b.tools.length-1);const wrong=b.parts[0].need===b.tools.at(-1).value;if(wrong)c.scoop(b.tools.length-1);c.pour();assert.equal(w.city().bakeryShift.active.misses,1);assert.match(fields['#cafeSay'].textContent,/^(Not enough|A bit too much)/);c.empty();for(let i=0;i<9;i++)c.scoop(0);assert.match(fields['#cafeSay'].textContent,/jug is full/);c.empty();}
   for(const p of b.parts){for(const i of scoops(b,p.need))c.scoop(i);if(p===b.parts[0]&&n===0){c.pause();assert.deepEqual([w.player,w.baker].map(a=>a.position.toArray().join()),home);assert.equal(w.player.userData.character.stool,0);assert.equal(w.root.children.length,0);assert.match(c.shiftButton(),/Back to my shift/);c.next();for(const i of scoops(b,p.need))c.scoop(i);}c.pour();}
   assert.match(w.last(),/Into the oven/);c.pour();c.scoop(0);assert.equal(w.log.earned.length,0);
   if(tier==='planner')c.answer(formatValue(b.oven.out,'time'));else for(let i=0;i<4&&/Into the oven/.test(w.last());i++)c.answer(i);
   assert.ok(w.last().includes(b.count+' '+b.name+', fresh'));assert.equal(w.root.children.length,Math.min(6,b.count));c.answer(0);if(n<BATCHES-1)c.next();}
  const receipt=w.city().bakeryShift.receipts[0];assert.deepEqual(w.log.earned,[['Maple Bakery shift',shiftWage(tier),shiftTips(receipt,tier)]]);assert.equal(w.city().cafeShift.receipts.length,0);
  c.end();assert.equal(/next paycheck/.test(w.last()),tier==='planner');c.save(1e9);assert.equal(w.log.saved,shiftTips(receipt,tier)+(tier==='planner'?0:shiftWage(tier)));endPartyTalk();
  assert.deepEqual([w.player,w.baker].map(a=>a.position.toArray().join()),home);assert.equal(c.shiftButton(),'');c.shift();assert.match(w.log.note,/next business day/);for(const id of ['fractions.measure','time.order'])assert.equal(skillState(w.learning(),id).attempts.length,BATCHES);}
});

test('The step stool really lifts the player while the game keeps running',()=>{
 const chars=createCharacterSystem(new THREE.Scene(),{onError:()=>{},baseURL:'file:///nowhere/',groundHeight:()=>.21}),player=chars.create({x:0,z:0,model:'child',customizable:true});player.userData.vertical={managed:true,y:.21,grounded:true};
 const run=()=>{for(let i=0;i<5;i++)chars.update(.02,player);return player.position.y;};assert.ok(Math.abs(run()-.21)<1e-9);player.userData.character.stool=.5;assert.ok(Math.abs(run()-.71)<1e-9);player.userData.vertical.managed=false;assert.ok(Math.abs(run()-.71)<1e-9);player.userData.character.stool=0;assert.ok(Math.abs(run()-.21)<1e-9);
});
