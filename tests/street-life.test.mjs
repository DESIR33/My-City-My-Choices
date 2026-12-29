import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {planStreetLife,decodeStreetKit,createStreetLife,wireGeometry,footprint,SOLID,CAR_SIZE,STREET_CARS} from '../assets/street-life.js';
import {MAPLE_STREETS,COMMUNITY_ROADS,COMMUNITY_HOMES,COMMUNITY_PARKED_CARS,communityDriveway,communityPoint} from '../assets/world-rules.js';
import {BLOCK_STYLES} from '../assets/downtown-styles.js';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const packed=gunzipSync(readFileSync(new URL('../assets/city/street-kit.bin.gz',import.meta.url))),kit=decodeStreetKit(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.length));
const buildings=Object.keys(BLOCK_STYLES).map(k=>{const [x,z]=k.split(',').map(Number);return {x,z,w:14,d:20,shop:true,mapleBlock:true,shopName:BLOCK_STYLES[k].sign};});
const walls=[...buildings,...COMMUNITY_HOMES].map(b=>({minX:b.x-b.w/2-.35,maxX:b.x+b.w/2+.35,minZ:b.z-b.d/2-.35,maxZ:b.z+b.d/2+.35}));
const errand={x:-55,z:-78,r:4},plan=(o={})=>planStreetLife({buildings,obstacles:walls,vehicles:COMMUNITY_PARKED_CARS,keepClear:[errand],...o}),life=plan(),cars=life.items.filter(i=>i.car),on=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minZ<b.maxZ&&a.maxZ>b.minZ;

test('streets are full, varied and the same on every visit',()=>{
 assert.deepEqual(plan(),life);assert.ok(cars.length>70&&cars.length<170,String(cars.length));assert.ok(life.items.length>450);
 for(const road of ['Maple Grove Lane','Cedar Run','Willow Way']){const z=COMMUNITY_ROADS.find(r=>r.name===road).z1;assert.ok(cars.filter(c=>!c.drive&&c.x<-150&&Math.abs(c.z-z)<7).length>=6,road);}
 for(const m of STREET_CARS)assert.ok(cars.some(c=>c.model===m),m);assert.ok(new Set(cars.map(c=>c.paint)).size>8);
 for(const m of ['hydrant','mailbox','bin','pole','transformer','signpost','namepost','planter','bikes','dumpster'])assert.ok(life.items.some(i=>i.model===m),m);
});
test('nothing overlaps, stands in a wall or crowds a place an errand needs',()=>{
 const solid=life.items.filter(i=>i.car||SOLID[i.model]).map(i=>[i,footprint(i)]);
 for(let i=0;i<solid.length;i++){for(let j=i+1;j<solid.length;j++)assert.ok(!on(solid[i][1],solid[j][1]),solid[i][0].model+' and '+solid[j][0].model+' at '+solid[i][0].x+','+solid[i][0].z);assert.ok(!walls.some(w=>on(solid[i][1],w)),solid[i][0].model+' in a wall');}
 for(const i of life.items)assert.ok(Math.hypot(i.x-errand.x,i.z-errand.z)>=errand.r+(i.car?3:1.1));
});
test('both traffic lanes, every crossing and every driveway stay open',()=>{
 const roads=[...MAPLE_STREETS.flatMap(n=>[{minX:n-4.9,maxX:n+4.9,minZ:-157,maxZ:157},{minX:-120,maxX:157,minZ:n-4.9,maxZ:n+4.9}]),...COMMUNITY_ROADS.map(r=>({minX:Math.min(r.x1,r.x2)-(r.z1===r.z2?0:4.9),maxX:Math.max(r.x1,r.x2)+(r.z1===r.z2?0:4.9),minZ:Math.min(r.z1,r.z2)-(r.z1===r.z2?4.9:0),maxZ:Math.max(r.z1,r.z2)+(r.z1===r.z2?4.9:0)}))];
 assert.equal(life.items.filter(i=>i.road).length,5,'the road repair');for(const i of life.items){const f=footprint(i);assert.ok(!roads.some(r=>on(f,r)),i.model+' in a lane at '+i.x+','+i.z);}
 for(const c of cars)for(const x of MAPLE_STREETS)for(const z of MAPLE_STREETS)assert.ok(Math.abs(c.x-x)>=13.4||Math.abs(c.z-z)>=13.4,'car at a crossing');
 for(const h of COMMUNITY_HOMES){const d=communityDriveway(h),blockers=life.items.filter(i=>!i.drive&&(i.car||SOLID[i.model])&&on(footprint(i),{...d,minZ:d.minZ-(h.heading?3:0),maxZ:d.maxZ+(h.heading?0:3)}));assert.deepEqual(blockers.map(b=>b.model),[],h.address+' '+h.street);
  // The front walk from the pavement to the door stays free as well.
  const walk=communityPoint(h,h.w*.24,h.d/2+4);assert.ok(!life.items.some(i=>SOLID[i.model]&&Math.hypot(i.x-walk.x,i.z-walk.z)<1.2),'walk at '+h.address);}
});
test('no car parks at a hydrant, and people keep room on the pavement',()=>{
 for(const h of life.items.filter(i=>i.model==='hydrant'))for(const c of cars)assert.ok(Math.hypot(c.x-h.x,c.z-h.z)>3.8,'car at hydrant '+h.x+','+h.z);
 for(const i of life.items){if(i.car||!SOLID[i.model])continue;const f=footprint(i);for(const n of MAPLE_STREETS)for(const [lo,hi,at] of [[f.minX,f.maxX,i.x],[f.minZ,f.maxZ,i.z]]){const near=Math.abs(at-n);if(near<7.6||near>9)continue;assert.ok(Math.max(Math.abs(lo-n),Math.abs(hi-n))<=9.15,i.model+' narrows the pavement');}}
});
test('wires hang clear of cars and people, and house drops reach a wall',()=>{
 assert.ok(life.wires.length>60);for(const w of life.wires){assert.ok(Math.min(w.a[1],w.b[1])-w.sag>=4.9,JSON.stringify(w));assert.ok(Math.hypot(w.a[0]-w.b[0],w.a[2]-w.b[2])<70);}
 const g=wireGeometry(life.wires,()=>.1);assert.ok(g.attributes.position.array.every(Number.isFinite)&&g.attributes.offset.array.every(Number.isFinite));
});
test('the kit holds every model at both levels, and models fit the space they claim',()=>{
 for(const m of new Set(life.items.map(i=>i.model))){const k=kit[m];assert.ok(k,m);assert.ok(k.near.index.count>=k.far.index.count,m);
  for(const g of [k.near,k.far]){assert.ok(g.index.array.every(i=>i<g.attributes.position.count));g.computeBoundingBox();const b=g.boundingBox,[w,d]=k.car?[CAR_SIZE[m].width/2,CAR_SIZE[m].length/2]:SOLID[m]||[9,9];
   assert.ok(b.min.y>-.12,m+' sinks');if(!['pole','transformer','hoop','namepost'].includes(m))assert.ok(Math.max(-b.min.x,b.max.x)<=w+.06&&Math.max(-b.min.z,b.max.z)<=d+.08,m+' '+JSON.stringify(b));}
  if(k.car)assert.ok(k.near.index.count/3<19000&&k.far.index.count/3<3200,m+' '+k.near.index.count/3);}
 assert.throws(()=>decodeStreetKit(new ArrayBuffer(64)));
});
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document={createElement:()=>({getContext:()=>ctx})};
const city=(extra={})=>{const obstacles=[{minX:900,maxX:901,minZ:900,maxZ:901}],scene=new THREE.Scene();let changes=0;return {obstacles,scene,get changes(){return changes;},life:createStreetLife({scene,obstacles,groundHeight:()=>.2,document,plan,loadKit:async()=>kit,onChange:()=>changes++,...extra})};};
test('switching the look on and off adds and removes everything, solid parts included',async()=>{
 const c=city();c.life.set(true);assert.equal(c.life.group,null,'the city stays playable while the file loads');await c.life.ready;assert.ok(c.life.group.visible);const full=c.obstacles.length;assert.ok(full>400&&c.changes>0);
 c.life.update({x:-224,z:-90});assert.ok(c.life.entries.some(e=>e.level==='near')&&c.life.entries.some(e=>e.level==='far'));
 c.life.set(false);assert.equal(c.obstacles.length,1);assert.equal(c.life.group.visible,false);c.life.set(true);assert.equal(c.obstacles.length,full);
});
test('anything on top of a person or a parked vehicle gives way, and stays away',async()=>{
 const target=cars[3],c=city({occupied:()=>[{x:target.x,z:target.z,r:1}]});c.life.set(true);await c.life.ready;const hit=c.life.entries.find(e=>e.item===target||e.item.x===target.x&&e.item.z===target.z);assert.ok(hit.hidden);assert.ok(!c.obstacles.includes(hit.obstacle));
 const other=c.life.entries.find(e=>e.item.car&&!e.hidden);assert.equal(c.life.makeRoom([{x:other.item.x,z:other.item.z,r:.5}])>0,true);assert.ok(!c.obstacles.includes(other.obstacle));c.life.set(false);c.life.set(true);assert.ok(!c.obstacles.includes(other.obstacle));
});
test('a missing file leaves the streets as they were, and phones never ask for it',async()=>{
 const warn=console.warn;console.warn=()=>{};try{const c=city({loadKit:async()=>{throw Error('404');}});c.life.set(true);await c.life.ready;assert.equal(c.life.active,false);assert.equal(c.obstacles.length,1);assert.equal(c.life.set(true),false);}finally{console.warn=warn;}
 assert.match(html,/const streetLife=mobileGraphics\?null:createStreetLife\(/);assert.match(html,/streetLife\?\.makeRoom\(\[\{x:pose\.x,z:pose\.z/);
});
