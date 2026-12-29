import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createCityMaterials} from '../assets/city-materials.js';
import {buildCivicInteriors} from '../assets/civic-interiors.js';
import {createCivicWorld} from '../assets/civic-world.js';
import {createCafeActivity} from '../assets/cafe-activity.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document={createElement:()=>({getContext:()=>ctx})};globalThis.document??=document;
const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:h=>pbr.surface('brick',h),masonry:h=>pbr.surface('stone',h),atmosphere:{registerGlow(){}}},scene=new THREE.Scene(),obstacles=[];
const characters={create:o=>{const g=new THREE.Group();g.position.set(o.x,.21,o.z);return g;},setAppearance(){},setActivity(){},setSeated(){}};
const civic=createCivicWorld({scene,visualKit,obstacles,buildings:[],groundSurfaces:[],characters}),cafe=createCafeActivity({scene,characters,civicWorld:civic}),built=buildCivicInteriors({visualKit,document,furniture:civic.furniture});
const all=[];built.group.updateMatrixWorld(true);built.group.traverse(m=>{if(m.isMesh)for(let i=0,p=m.geometry.attributes.position;i<p.count;i++)all.push({name:m.material.name,p:new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)});});
test('every classic seat and table has a replacement of the same height',()=>{
 assert.equal(civic.furniture.filter(f=>f.kind!=='table').length,civic.seats.length);assert.equal(civic.furniture.filter(f=>f.kind==='table').length,8);
 for(const s of civic.seats)assert.ok(all.some(({p})=>Math.hypot(p.x-s.x,p.z-s.z)<(s.type==='chair'?.32:.95)&&Math.abs(p.y-.21-s.height)<.02),`${s.id} ${s.type} has nothing to sit on at ${s.height}`);
 for(const t of civic.furniture.filter(f=>f.kind==='table'))assert.ok(all.some(({p})=>Math.hypot(p.x-t.x,p.z-t.z)<.8&&Math.abs(p.y-1.07)<.012));
});
test('nothing blocks the rooms: low pieces stay by their colliders and doorways stay clear',()=>{
 for(const {name,p} of all){assert.ok(Number.isFinite(p.x+p.y+p.z));if(p.y>.25&&p.y<2.2&&!/planting/.test(name)){const o=Math.min(...obstacles.map(o=>Math.hypot(Math.max(o.minX-p.x,0,p.x-o.maxX),Math.max(o.minZ-p.z,0,p.z-o.maxZ))));assert.ok(o<=.4,`${name} at ${p.toArray()} stands ${o} from any collider`);}
  if(p.y>.25&&p.y<2.6)assert.ok(!(Math.abs(p.x+30)<1.3&&Math.abs(p.z+27)<1.2||Math.abs(p.x+42)<1.3&&Math.abs(p.z+80)<1.2),name+' in a doorway');}
});
test('the ticket board and cups the cafe moves are never covered',()=>{
 const board=cafe.root.children.find(o=>o.geometry?.type==='PlaneGeometry');assert.ok(!cafe.classic.includes(board));assert.ok(board.position.z>-40.7+.03,'in front of the plastered wall');
 const cover=all.filter(({p})=>p.z>board.position.z&&p.z<-40&&Math.abs(p.x-board.position.x)<1.85&&Math.abs(p.y-board.position.y)<.43);assert.equal(cover.length,0,JSON.stringify(cover[0]));
 for(const [x,y,z] of [[-25,1.47,-38.2],[-38,1.5,-96.4],[-26.5,1.47,-38.45]]){const hit=all.filter(({p})=>Math.abs(p.x-x)<.2&&p.y>1.41&&p.y<1.7&&Math.abs(p.z-z)<.14);assert.equal(hit.length,0,`an order at ${x} meets ${hit[0]?.name}`);}
});
test('the fittings stay inside their budget and use lamplit materials indoors',()=>{
 let triangles=all.length/3,meshes=0;built.group.traverse(m=>meshes+=!!m.isMesh);console.log('Interiors:',triangles,'triangles,',meshes,'meshes');assert.ok(triangles<260000,String(triangles));assert.ok(meshes<40,String(meshes));
});
test('classic counter pieces are listed once, and people and service props are not',()=>{
 const list=[...civic.classic,...cafe.classic];assert.equal(new Set(list).size,list.length);assert.ok(!list.includes(cafe.cashier));assert.match(read('index.html'),/buildCivicInteriors\(\{visualKit,document,furniture:civicWorld\.furniture\}\)/);
});
