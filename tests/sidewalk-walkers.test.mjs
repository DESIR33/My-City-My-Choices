import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {MODELS} from '../assets/character-roster.js';
import {CROWD_LIMITS} from '../assets/crowd-life.js';
import {pedestrianSignalState,vehicleSignalState} from '../assets/traffic-signals.js';
import {WALKER_LIMITS,WALKER_RADIUS,streetModels,walkingSpeed,buildSidewalkNetwork,createSidewalkWalkers} from '../assets/sidewalk-walkers.js';

const controllers=[];for(const ix of [-60,0,60])for(const iz of [-60,0,60])controllers.push({ix,iz,offset:((ix+60)/60*3+(iz+60)/60)%5});
const roadway=(p,c)=>Math.abs(p.x-c.ix)<7.5&&Math.abs(p.z-c.iz)<30||Math.abs(p.z-c.iz)<7.5&&Math.abs(p.x-c.ix)<30;
function town({mobile=false,seed=3,player={x:-9,y:0,z:-20},view={x:-9,z:-25,dx:0,dz:1},obstacles=[],others=[],vehicles=()=>[]}={}){
 const actors=[...others],network=buildSidewalkNetwork({controllers}),s={player,view,clock:0,actors,network};
 const make=model=>{const a={position:{x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{y:0},visible:true,userData:{character:{model,ready:true}}};actors.push(a);return a;};
 s.walkers=createSidewalkWalkers({network,mobile,make,prepare:()=>true,actors,obstacles,seed});
 s.step=(dt=1/30)=>{s.clock+=dt;s.walkers.update(dt,{player:s.player,view:s.view,signalClock:s.clock,vehicles:vehicles(s)});};
 s.run=(seconds,each=()=>{})=>{for(let t=0;t<seconds;t+=1/30){s.step();each(t);}};
 return s;
}
const active=s=>s.walkers.active();

test('The street pool leaves out the party outfit and never repeats a model',()=>{
 for(const [mobile,limits] of [[false,CROWD_LIMITS.desktop],[true,CROWD_LIMITS.mobile]]){
  const pool=streetModels(limits);assert.ok(!pool.includes('fp02'));assert.equal(new Set(pool).size,pool.length);
  assert.ok(pool.every(k=>MODELS[k].crowd));assert.ok(pool.some(k=>MODELS[k].child)&&pool.some(k=>MODELS[k].set==='f')&&pool.some(k=>MODELS[k].set==='m'));
  assert.ok(pool.length>=(mobile?WALKER_LIMITS.mobile:WALKER_LIMITS.desktop),'one body for every walker');
 }
});

test('Walker counts respect the desktop and touch caps while the player travels',()=>{
 for(const mobile of [false,true]){
  const cap=mobile?8:13,s=town({mobile});assert.equal(mobile?WALKER_LIMITS.mobile:WALKER_LIMITS.desktop,cap);let most=0;
  s.run(120,t=>{s.player.x=-50+t;s.view={x:s.player.x-5,z:s.player.z,dx:1,dz:0};const list=active(s);most=Math.max(most,list.length);
   assert.ok(list.length<=cap);assert.equal(s.actors.filter(a=>a.visible).length,list.length,'everyone else is hidden');
   assert.equal(new Set(list.map(w=>w.model)).size,list.length,'no twins');assert.ok(!list.some(w=>w.model==='fp02'));});
  assert.equal(most,cap,'the pool fills');
 }
});

test('Paths follow the street grid and cross only where a signal stands',()=>{
 const {nodes,edges}=buildSidewalkNetwork({controllers});assert.ok(nodes.length>60);
 for(const e of edges.filter(e=>e.kind==='cross')){const c=e.controller;assert.ok(controllers.includes(c));assert.equal(e.walkAxis,e.axis==='x'?'EW':'NS');}
 assert.ok(!edges.some(e=>e.kind==='cross'&&(Math.abs(e.from.ix)===120||Math.abs(e.from.iz)===120)&&!e.controller));
 for(const n of nodes)assert.ok(n.edges.filter(e=>e.kind==='walk').length===2,'every corner lies on a loop round a block');
 const bare=buildSidewalkNetwork({controllers:[]});assert.ok(bare.edges.every(e=>e.kind==='walk'),'no signal, no crossing');
 const gap=buildSidewalkNetwork({controllers,paved:(x,z)=>!(x>8&&x<11&&z>20&&z<40)});assert.ok(!gap.edges.some(e=>e.axis==='z'&&Math.abs(e.from.x-9)<.1&&e.from.z>0&&e.from.z<60&&e.to.z>0&&e.to.z<60),'missing pavement removes that path');
});

test('Nobody steps off against a red pedestrian signal, and roads are clear before cross traffic gets green',()=>{
 let crossings=0;
 for(const seed of [1,2,3]){const s=town({seed}),was=new Map();
  s.run(420,()=>{for(const w of active(s)){const p=w.actor.position,on=controllers.find(c=>Math.abs(p.x-c.ix)<30&&Math.abs(p.z-c.iz)<30&&roadway(p,c));
   if(on){assert.equal(w.leg.kind,'cross','only a crosswalk leg enters the road');const lateral=w.leg.axis==='x'?Math.abs(p.z-on.iz):Math.abs(p.x-on.ix);assert.ok(lateral>6.8&&lateral<9.9,'inside the paint: '+lateral);
    const phase=s.clock+on.offset;if(!was.get(w)){crossings++;assert.equal(pedestrianSignalState(w.leg.walkAxis,phase),'walk');}
    assert.notEqual(vehicleSignalState(w.leg.walkAxis==='EW'?'NS':'EW',phase),'green','still in the road when cars get green');}
   was.set(w,!!on);}});}
 assert.ok(crossings>=12,'they do cross: '+crossings);
});

test('Walkers go around or stop for a standing player, never through',()=>{
 let met=0;
 for(const at of [{x:-9,z:-30},{x:-8.9,z:-34},{x:-9.8,z:-28},{x:-9.4,z:25}])for(const seed of [5,6]){const s=town({seed,player:{...at,y:0},view:{x:at.x,z:at.z-5,dx:0,dz:1}});let passed=new Map();
  s.run(200,()=>{for(const w of active(s)){const p=w.actor.position,d=Math.hypot(p.x-at.x,p.z-at.z);assert.ok(d>.6,'walked into the player: '+d);const side=Math.sign(p.z-at.z);if(Math.abs(p.x-at.x)<2&&Math.abs(p.z-at.z)<3){if(passed.has(w)&&passed.get(w)!==side)met++;passed.set(w,side);}else passed.delete(w);}});}
 assert.ok(met>=5,'walkers did pass the player: '+met);
});

test('Walkers never enter a car or a solid object',()=>{
 const crate={minX:-10.5,maxX:-9.1,minZ:-33,maxZ:-31},car={x:-9.2,y:0,z:-24,heading:.2,width:2.02,length:4.72};
 const s=town({player:{x:-9,y:0,z:-15},view:{x:-9,z:-10,dx:0,dz:-1},obstacles:[crate],vehicles:()=>[car]});
 const inCar=p=>{const dx=p.x-car.x,dz=p.z-car.z,c=Math.cos(car.heading),n=Math.sin(car.heading);return Math.abs(dx*c-dz*n)<1.01+.2&&Math.abs(dx*n+dz*c)<2.36+.2;};
 s.run(240,()=>{for(const w of active(s)){const p=w.actor.position;assert.ok(!(p.x>crate.minX-.2&&p.x<crate.maxX+.2&&p.z>crate.minZ-.2&&p.z<crate.maxZ+.2));assert.ok(!inCar(p));}});
});

test('Nobody appears or vanishes in front of the player',()=>{
 const s=town();s.run(1);let was=new Set(active(s)),births=0;
 s.run(300,()=>{const v=s.view,seen=w=>{const p=w.actor.position,dx=p.x-v.x,dz=p.z-v.z,d=Math.hypot(dx,dz);return (dx*v.dx+dz*v.dz)/d>Math.cos(.9)&&Math.hypot(p.x-s.player.x,p.z-s.player.z)<WALKER_RADIUS.desktop*.9;};
  const now=new Set(active(s));for(const w of now)if(!was.has(w)){births++;assert.ok(!seen(w),'popped in');}for(const w of was)if(!now.has(w))assert.ok(!seen(w),'popped out');was=now;});
 assert.ok(births>0);
});

test('A walker keeps away from a twin standing in the street',()=>{
 const twin={position:{x:9,y:0,z:9},rotation:{y:0},visible:true,userData:{character:{model:'f02',ready:true}}};
 const s=town({others:[twin]});let near=Infinity;s.run(300,()=>{for(const w of active(s))if(w.model==='f02')near=Math.min(near,Math.hypot(w.actor.position.x-9,w.actor.position.z-9));});
 assert.ok(near>12,'twins '+near);
});

test('Adults and children walk at their own believable speeds',()=>{
 const adults=streetModels({}).filter(k=>!MODELS[k].child).map(walkingSpeed),kids=streetModels({}).filter(k=>MODELS[k].child).map(walkingSpeed);
 assert.equal(new Set(adults).size,adults.length);assert.ok(adults.every(v=>v>=1.15&&v<=1.55));assert.ok(kids.every(v=>v>=.85&&v<1.15));
});

test('The game drives walkers from its own controllers, signals and vehicles',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
 assert.ok(html.includes('buildSidewalkNetwork({controllers:trafficControllers,'));assert.ok(html.includes('townWalkers.update(trafficDt,'));assert.ok(!/addCrossingPedestrian[^\n]*fp02/.test(html));
 const loop=html.slice(html.indexOf('function animate()'));assert.ok(loop.indexOf('updateTrafficSignals(trafficDt)')<loop.indexOf('townWalkers.update(')&&loop.indexOf('townWalkers.update(')<loop.indexOf('advanceTraffic(trafficDt)'),'cars see where people just stepped');
});
