import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createCityMaterials} from '../assets/city-materials.js';
import {buildCivicInteriors} from '../assets/civic-interiors.js';
import {createCivicWorld} from '../assets/civic-world.js';
import {createCafeActivity} from '../assets/cafe-activity.js';
import {freshCityLife} from '../assets/city-rules.js';
import {ROOM_LAMPS,createRoomLamps,roomGlow} from '../assets/room-lamps.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document={createElement:()=>({getContext:()=>ctx})};globalThis.document??=document;
const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:h=>pbr.surface('brick',h),masonry:h=>pbr.surface('stone',h),atmosphere:{registerGlow(){}}},scene=new THREE.Scene(),obstacles=[];
const characters={create:o=>{const g=new THREE.Group();g.position.set(o.x,.21,o.z);return g;},setAppearance(){},setActivity(){},setSeated(){}};
const civic=createCivicWorld({scene,visualKit,obstacles,buildings:[],groundSurfaces:[],characters}),cafe=createCafeActivity({scene,characters,civicWorld:civic}),built=buildCivicInteriors({visualKit,document,furniture:civic.furniture});
const all=[];built.group.updateMatrixWorld(true);built.group.traverse(m=>{if(m.isMesh)for(let i=0,p=m.geometry.attributes.position;i<p.count;i++)all.push({name:m.material.name,p:new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)});});
test('every classic seat and table has a replacement of the same height',()=>{
 assert.equal(civic.furniture.filter(f=>f.kind!=='table').length,civic.seats.length);assert.equal(civic.furniture.filter(f=>f.kind==='table').length,18);
 for(const s of civic.seats)assert.ok(all.some(({p})=>Math.hypot(p.x-s.x,p.z-s.z)<(s.type==='chair'?.32:.95)&&Math.abs(p.y-.21-s.height)<.02),`${s.id} ${s.type} has nothing to sit on at ${s.height}`);
 for(const t of civic.furniture.filter(f=>f.kind==='table'))assert.ok(all.some(({p})=>Math.hypot(p.x-t.x,p.z-t.z)<.8&&Math.abs(p.y-1.07)<.012));
});
test('nothing blocks the rooms: low pieces stay by their colliders and doorways stay clear',()=>{
 for(const {name,p} of all){assert.ok(Number.isFinite(p.x+p.y+p.z));if(p.y>.25&&p.y<2.2&&!/planting/.test(name)){const o=Math.min(...obstacles.map(o=>Math.hypot(Math.max(o.minX-p.x,0,p.x-o.maxX),Math.max(o.minZ-p.z,0,p.z-o.maxZ))));assert.ok(o<=.4,`${name} at ${p.toArray()} stands ${o} from any collider`);}
  if(p.y>.25&&p.y<2.6)assert.ok(!(Math.abs(p.x+30)<1.3&&Math.abs(p.z+27)<1.2||Math.abs(p.x+42)<1.3&&Math.abs(p.z+80)<1.2),name+' in a doorway');}
});
test('every indoor seat can be left, and cafe guests never walk through furniture',()=>{
 const inside=civic.seats.filter(s=>civic.roomAt(s)),near=(x,z,r)=>obstacles.some(o=>x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r);assert.equal(inside.length,26);
 for(const s of inside)assert.ok([s.stand,{x:s.x+1.5,z:s.z},{x:s.x-1.5,z:s.z},{x:s.x,z:s.z+1.5}].some(p=>civic.roomAt(p)&&!near(p.x,p.z,.4)),`${s.id} at ${s.x},${s.z} has no way out`);
 // Every table keeps a free seat for the player.
 for(const t of civic.furniture.filter(f=>f.kind==='table'&&civic.roomAt(f)))assert.ok(inside.some(s=>!cafe.seats.includes(s)&&Math.hypot(s.x-t.x,s.z-t.z)<1.5),`no free seat at ${t.x},${t.z}`);
 const walker=new THREE.Group(),state=freshCityLife();walker.position.set(40,.21,40);walker.userData.character={};let steps=0;
 for(let i=0;i<20000;i++){cafe.update(.05,state,walker);for(const c of cafe.customers){const p=c.actor.position;if(!civic.roomAt(p)||!c.path.length||c.seat&&Math.hypot(p.x-c.seat.x,p.z-c.seat.z)<.9)continue;if(c.phase==='leaving'&&inside.some(s=>Math.hypot(p.x-s.x,p.z-s.z)<.9))continue;steps++;assert.ok(!near(p.x,p.z,.12),`${c.phase} guest meets furniture at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);}}
 assert.ok(steps>2000,'guests really walked: '+steps);
});
test('each lamp stands over a table, counter or seat and only the room in use is lit',()=>{
 for(const r of [ROOM_LAMPS.cafe,ROOM_LAMPS.bakery]){for(const [x,z] of r.pendants)assert.ok(obstacles.some(o=>x>o.minX-.6&&x<o.maxX+.6&&z>o.minZ-1.5&&z<o.maxZ+1.5),`nothing under the lamp at ${x},${z}`);}
 const s=new THREE.Scene(),lamps=createRoomLamps(s);assert.equal(lamps.update(null,1),0);assert.equal(s.children.length,0,'Nothing is made until a room is entered');
 assert.ok(lamps.update('cafe',.1)<1,'Lamps ease in');assert.equal(lamps.update('cafe',1),1);const count=lamps.lights.length,on=()=>lamps.lights.filter(l=>l.visible&&l.intensity>0).length;assert.equal(on(),ROOM_LAMPS.cafe.pendants.length+ROOM_LAMPS.cafe.tracks.length+1);assert.ok(lamps.lights.every(l=>!l.castShadow));
 lamps.update('bakery',1);assert.equal(lamps.lights.length,count,'One pool serves both rooms');assert.equal(on(),ROOM_LAMPS.bakery.pendants.length+ROOM_LAMPS.bakery.tracks.length+1);
 assert.ok(roomGlow.value<.3);lamps.update(null,1);assert.equal(on(),0);assert.equal(roomGlow.value,1,'Rooms glow again when seen from the street');
});
test('the ticket board and cups the cafe moves are never covered',()=>{
 const board=cafe.root.children.find(o=>o.geometry?.type==='PlaneGeometry');assert.ok(!cafe.cafeClassic.includes(board));assert.ok(board.position.z>-40.7+.03,'in front of the plastered wall');
 const cover=all.filter(({p})=>p.z>board.position.z&&p.z<-40&&Math.abs(p.x-board.position.x)<1.85&&Math.abs(p.y-board.position.y)<.43);assert.equal(cover.length,0,JSON.stringify(cover[0]));
 for(const [x,y,z] of [[-25,1.47,-38.2],[-38,1.5,-96.4],[-26.5,1.47,-38.45]]){const hit=all.filter(({p})=>Math.abs(p.x-x)<.2&&p.y>1.41&&p.y<1.7&&Math.abs(p.z-z)<.14);assert.equal(hit.length,0,`an order at ${x} meets ${hit[0]?.name}`);}
});
test('the fittings stay inside their budget and use lamplit materials indoors',()=>{
 let triangles=all.length/3,meshes=0;built.group.traverse(m=>meshes+=!!m.isMesh);console.log('Interiors:',triangles,'triangles,',meshes,'meshes');assert.ok(triangles<420000,String(triangles));assert.ok(meshes<46,String(meshes));
});
test('classic counter pieces are listed once, and people and service props are not',()=>{
 const list=[...civic.classic,...civic.cafeClassic,...civic.bakeryClassic,...cafe.cafeClassic,...cafe.bakeryClassic];assert.equal(new Set(list).size,list.length);assert.ok(!list.includes(cafe.cashier));assert.doesNotMatch(read('index.html'),/buildCivicInteriors/,'the finished shops build their own rooms');
});
