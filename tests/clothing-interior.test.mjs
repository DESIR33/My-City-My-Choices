import assert from 'node:assert/strict';import test from 'node:test';import * as THREE from 'three';
import {createCityMaterials} from '../assets/city-materials.js';import {createClothingWorld} from '../assets/clothing-world.js';import {buildClothingInterior} from '../assets/clothing-interior.js';import {ROOM_LAMPS,createRoomLamps} from '../assets/room-lamps.js';
import {SHOP_TABLES} from '../assets/wardrobe.js';
import {createRoomLights,ROOM_LIGHT} from '../assets/home-interiors.js';import {COMMUNITY_HOMES} from '../assets/world-rules.js';
const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:1}):()=>{},set:()=>true}),document={createElement:()=>({getContext:()=>ctx})};globalThis.document??=document;
const pbr=createCityMaterials(),visualKit={pbr,concrete:pbr.surface('concrete',0x888888),asphalt:pbr.surface('concrete',0x333333),brick:h=>pbr.surface('brick',h),masonry:h=>pbr.surface('stone',h),atmosphere:{registerGlow(){}}},obstacles=[];
const characters={create:o=>{const g=new THREE.Group();g.position.set(o.x,.21,o.z);return g;},setAppearance(){}};
const store=createClothingWorld({scene:new THREE.Scene(),visualKit,obstacles,buildings:[],groundSurfaces:[],characters}),built=buildClothingInterior({visualKit,document});
const blocked=(x,z,r=.5)=>obstacles.some(o=>x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r);
store.update({x:0,y:0,z:0});
test('fittings stay on their colliders and leave the aisle, till and door clear',()=>{
 built.group.updateMatrixWorld(true);let points=0,triangles=0;const p=new THREE.Vector3();
 built.group.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;triangles+=(m.geometry.index?.count??a.count)/3;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);points++;assert.ok(Number.isFinite(p.x+p.y+p.z));assert.ok(p.x>35.2&&p.x<48.75&&p.z>20.2&&p.z<40,m.name+' leaves the shop at '+p.toArray());
  if(p.y>.3&&p.y<2.1)assert.ok(blocked(p.x,p.z,.42),`${m.name} at ${p.toArray()} stands away from any collider`);}});
 console.log('Clothing store:',Math.round(triangles),'triangles');assert.ok(triangles<330000);
 for(let z=45;z>=25;z-=.1)assert.equal(blocked(42,z),false);for(let x=42;x<=45;x+=.1)assert.equal(blocked(x,25),false);for(let z=25;z>=23.6;z-=.1)assert.equal(blocked(45,z),false);
});
test('all four shared displays release players from older saves until clear',()=>{
 const count=()=>obstacles.filter(o=>o.kind==='display-table').length;
 assert.equal(count(),4);
 for(const t of SHOP_TABLES){
  assert.ok(blocked(t.x,t.z));
  store.update(t);assert.equal(count(),3);assert.ok(!blocked(t.x,t.z));
  store.update({x:t.x,z:t.z+1.4});assert.equal(count(),3);
  store.update({x:42,z:36});assert.equal(count(),4);
 }
});
test('the same merchandise, mirror and cashier stay when the exterior changes',()=>{
 for(const name of ['Thread & Sole · merchandise','Thread & Sole · fitting mirror']){
  const mesh=store.root.getObjectByName(name);
  assert.ok(mesh);
  for(let parent=mesh;parent;parent=parent.parent)assert.ok(!store.classic.includes(parent));
 }
 assert.ok(!store.classic.includes(store.clerk));
 assert.ok(built.group.children.length>0);
 store.update({x:46.29,z:31.9});
 assert.ok(store.root.getObjectByName('Thread & Sole · fitting mirror').visible);
 assert.ok(store.lights.every(l=>l.visible&&l.intensity>0));
});
test('the shop and home floors use the one lamp pool',()=>{
 const lamps=createRoomLamps(new THREE.Scene()),on=()=>lamps.lights.filter(l=>l.visible&&l.intensity>0);assert.equal(lamps.update('clothing',1),1);const size=lamps.lights.length;assert.equal(size,11);assert.equal(on().length,ROOM_LAMPS.clothing.pendants.length+ROOM_LAMPS.clothing.tracks.length+1);
 lamps.update({key:'h:down',lamps:[{x:1,y:3,z:2},{x:4,y:3,z:2}]},1);assert.equal(lamps.lights.length,size);assert.equal(on().length,2);assert.deepEqual(on()[0].position.toArray(),[1,3,2]);
 lamps.update({key:'h:up',lamps:[{x:1,y:6,z:2}]},1);assert.equal(on().length,1);lamps.update(null,1);assert.equal(on().length,0);
 const home=createRoomLights(new THREE.Scene());home.update(COMMUNITY_HOMES[3],[{x:0,z:0,y:3}],{x:0,z:0});home.dim(1);assert.ok(home.lights[0].intensity<ROOM_LIGHT.intensity*.3);home.dim(0);assert.equal(home.lights[0].intensity,ROOM_LIGHT.intensity);
});
