import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import * as G from '../assets/greenhouse-rules.js';
import {createGreenhouseWorld,BED_AT,GREENHOUSE_FLOOR,SITE,TABLE} from '../assets/greenhouse-world.js';
import {onFloor,routeOn} from '../assets/shop-hands.js';
import {SUPPLIES} from '../assets/shop-business.js';
import {play} from './shop-play.mjs';
const {createGreenhouse}=await import('../assets/greenhouse.js');
const nights=(g,n,care=q=>q)=>{for(let i=0;i<n;i++)g=G.night(care(g));return g;},wet=(g,i,to)=>{while(g.beds[i].water+1<to){const n=G.pour(g,i);if(!n)break;g=n;}return g;};
test('Plants that get what they like ripen in a week, and careless ones take longer or die',()=>{
 for(const c of G.CROPS){let g=G.plant(G.freshGreenhouse(),3,c.id),n=0;for(let i=0;i<c.likes.food;i++)g=G.feed(g,3);if(c.likes.shade)g=G.blind(g,3);while(!G.ready(g.beds[3])&&n<20){g=G.night(wet(g,3,c.likes.water));n++;}assert.ok(n>=4&&n<=7,c.id+n);assert.ok(G.standPrice(g.beds[3])>=c.worth*.95);assert.ok(G.standPrice(g.beds[3])>G.SEEDS*3);
  const dry=nights(G.plant(G.freshGreenhouse(),3,c.id),20).beds[3];assert.ok(G.dead(dry),c.id+' without water');assert.equal(G.harvest({...G.freshGreenhouse(),beds:[dry]},0),null);
  if(c.shop){assert.ok(SUPPLIES[c.shop][c.supply],c.id);assert.ok(Math.abs(SUPPLIES[c.shop][c.supply].cost*c.packs/c.worth-1)<.25,c.id+' is worth about the same either way');}}
});
test('A fair test shows the truth about every plant and every question',()=>{
 for(const c of G.CROPS)for(const about of Object.keys(G.ABOUT)){
  let g=G.startTest(G.freshGreenhouse(),c.id,about);assert.equal(G.testResult(g).state,'wait');
  if(about==='light')g=G.blind(g,0);if(about==='food')for(let i=0;i<3;i++)g=G.feed(g,0);g=nights(g,3,q=>about==='water'?wet(wet(q,0,c.likes.water>5?8:10),1,3):wet(wet(q,0,6),1,6));const r=G.testResult(g),tag=c.id+about+JSON.stringify(r);
  const l=c.likes,more=about==='light'?!l.shade:about==='food'?l.food>=2:l.water>5;if(r.state==='close'){assert.ok(about==='food'&&l.food===1,tag);continue;}
  assert.equal(r.state,'clear',tag);assert.equal(r.more,more,tag);assert.equal(G.concludeTest(g,!r.more),null);const e=G.concludeTest(g,r.more);assert.ok(e.first);assert.equal(e.state.known[c.id][about],true);assert.equal(e.state.test,null);}
});
test('Changing two things makes a test unfair, and changing nothing shows nothing',()=>{
 let g=G.startTest(G.freshGreenhouse(),'carrots','water');g=G.blind(g,0);g=nights(g,3,q=>wet(wet(q,0,8),1,3));let r=G.testResult(g);assert.equal(r.state,'unfair');assert.deepEqual(r.others,['light']);assert.equal(G.concludeTest(g,true),null);
 g=nights(G.startTest(G.freshGreenhouse(),'carrots','water'),3,q=>wet(wet(q,0,5),1,5));assert.equal(G.testResult(g).state,'same');
 g=G.startTest(G.freshGreenhouse(),'lettuce','light');assert.equal(G.startTest(g,'carrots','water'),null);assert.equal(G.plant(g,0,'carrots'),null);assert.equal(G.clearBed(g,0).test,null,'pulling out a twin ends the test');
});
test('Every plant can be discovered completely, prizes come once, and prizes cannot be farmed',()=>{
 let g=G.freshGreenhouse();g={...G.startTest(g,'carrots','light')};g=G.blind(g,0);g=nights(g,3,q=>wet(wet(q,0,5),1,5));const a=G.concludeTest(g,G.testResult(g).more).state;assert.equal(a.prizes,1);let b={...a,beds:a.beds.map(()=>null)};b=G.blind(G.startTest(b,'carrots','light'),0);b=nights(b,3,q=>wet(wet(q,0,5),1,5));const e=G.concludeTest(b,G.testResult(b).more);assert.equal(e.first,false);assert.equal(e.state.prizes,1);
 // Blueberries want one spoon: three against none is a clear answer as well.
 let f=G.startTest(G.freshGreenhouse(),'blueberries','food');for(let i=0;i<3;i++)f=G.feed(f,0);f=nights(f,3,q=>wet(wet(q,0,6),1,6));assert.equal(G.testResult(f).state,'clear');
});
test('Saves keep beds and discoveries, and refuse nonsense',()=>{
 let g=nights(G.startTest(G.freshGreenhouse(),'lettuce','food'),2);g={...g,known:{carrots:{water:true}},prizes:1};assert.deepEqual(G.restoreGreenhouse(JSON.parse(JSON.stringify(g))),g);assert.deepEqual(G.restoreGreenhouse(null),G.freshGreenhouse());
 assert.deepEqual(G.restoreGreenhouse({beds:[{crop:'gold',grown:1},{crop:'carrots',grown:9}],known:{carrots:{gold:true}},test:{crop:'carrots',about:'water'},prizes:-2}),G.freshGreenhouse());
});
const site=()=>{const obstacles=[],groundSurfaces=[],scene=new THREE.Scene(),world=createGreenhouseWorld({scene,obstacles,groundSurfaces,visualKit:{concrete:new THREE.MeshStandardMaterial()},document:null});return {world,obstacles,groundSurfaces,scene};};
test('The building can be walked into, every bed and tool can be reached, and it stays small',()=>{
 const {world,obstacles,scene}=site(),hit=(x,z)=>obstacles.some(o=>x>o.minX-.25&&x<o.maxX+.25&&z>o.minZ-.25&&z<o.maxZ+.25);
 for(let z=SITE.door.z;z>=SITE.inside.z;z-=.1)assert.ok(!hit(SITE.x,z),'the door is open at '+z);assert.ok(hit(29,SITE.maxZ));for(const r of GREENHOUSE_FLOOR)for(const x of [r.minX,r.maxX])for(const z of [r.minZ,r.maxZ])assert.ok(!obstacles.some(o=>x>o.minX&&x<o.maxX&&z>o.minZ&&z<o.maxZ),'floor '+x+','+z);
 const from={x:SITE.inside.x,z:SITE.inside.z};for(const [x,z] of BED_AT)assert.ok(routeOn(GREENHOUSE_FLOOR,from,{x,z:z<-38?-37.85:-35.1}));for(const k of ['can','food','seeds','meter'])assert.ok(onFloor(GREENHOUSE_FLOOR,TABLE[k],-33.3));
 let g=G.freshGreenhouse();G.CROPS.forEach((c,i)=>{g={...g,beds:g.beds.map((b,k)=>k===i?{...G.plant(G.freshGreenhouse(),5,c.id).beds[5],grown:1}:b)};});world.show(g);world.update(.1,{x:32,z:-30});let triangles=0,meshes=0;scene.traverse(o=>{if(o.isMesh&&o.visible){meshes++;const a=o.geometry;triangles+=(a.index?a.index.count:a.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});assert.ok(triangles<60000,String(triangles));assert.ok(meshes<50,String(meshes));
 world.update(.1,{x:900,z:0});assert.equal(world.root.visible,false);
});
test('A whole visit by hand, at every age: plant, water, measure, test, discover, harvest and stock the shop',()=>{
 for(const tier of ['sprout','builder','planner']){
  const w=play(tier),{world}=site();w.owner.buy('market');globalThis.closeGamePanel=()=>{};
  const h=globalThis.greenhouse=createGreenhouse({...w.game,world,hands:w.hands,player:w.player,shops:{owns:id=>w.owner.owns(id),name:()=>'Maple Market',stock:(a,b,c)=>w.owner.stockUp(a,b,c)}});
  h.enter();assert.ok(w.hands.active());assert.match(w.log.said.at(-1),/Six empty beds/);w.use('seeds');const cash=w.wallet();w.use('bed3');assert.match(w.last(),/What would you like to grow/);h.sow(3,'carrots');assert.equal(w.wallet(),cash-G.SEEDS);w.use('seeds');
  w.use('can');w.use('bed3');assert.match(w.log.said.at(-1),/The soil is/);w.use('bed4');assert.match(w.log.said.at(-1),/empty/);w.use('can');w.use('meter');w.use('bed3');assert.match(w.log.said.at(-1),/6 out of 10/);w.use('meter');
  h.plan('strawberries');h.begin('light');assert.equal(w.wallet(),cash-G.SEEDS*3);w.use('cord0');assert.match(w.log.said.at(-1),/shade/);assert.deepEqual(h.state().test,{crop:'strawberries',about:'light'});
  for(let n=0;n<3;n++){for(const i of [0,1,3]){let s=h.state();while(s.beds[i].water<5)s=G.pour(s,i);w.city().greenhouse=s;}h.night();}
  h.test();assert.match(w.last(),/Your results are in/);const before=w.wallet();w.answer(h.answer,'More shade helped it grow','More shade helped it grow');assert.equal(w.wallet(),before);w.answer(h.answer,'More sun helped it grow','More sun helped it grow');assert.equal(w.wallet(),before+G.PRIZE,tier);assert.match(w.last(),/You found it out yourself/);assert.ok(h.state().known.strawberries.light);
  for(let n=0;n<9&&!G.ready(h.state().beds[3]);n++){let s=h.state();while(s.beds[3].water<4)s=G.pour(s,3);w.city().greenhouse=s;h.night();}w.use('bed3');assert.match(w.last(),/Take them to Maple Market/);const had=w.shop('market').stock.carrots;h.gather(3,true);assert.equal(w.shop('market').stock.carrots,had+24);assert.equal(h.state().beds[3],null);h.gather(3,false);h.leave();assert.ok(!w.hands.active());
  assert.ok(w.log.panels.every(p=>!/undefined|NaN/.test(p)),w.log.panels.find(p=>/undefined|NaN/.test(p)));}
});
