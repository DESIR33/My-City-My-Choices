import test from 'node:test';import assert from 'node:assert/strict';import * as THREE from 'three';
import {planPoleLamps,planPatches,createNeighborhoodNight,createPatchMaterial,LAMP} from '../assets/neighborhood-night.js';
import {COMMUNITY_ROADS} from '../assets/world-rules.js';import {dressedHomes,homeLayout} from '../assets/home-exteriors.js';
const road=COMMUNITY_ROADS.find(r=>r.z1===r.z2&&r.x2-r.x1>100),poles=[-288,-256,-224,-192,-160].map(x=>({x,z:road.z1-11.5})).concat([{x:-68.05,z:45},{x:68.05,z:45}]);
test('Lamps lean from their pole towards the road and keep clear of older lamps',()=>{
 const lamps=planPoleLamps(poles);assert.equal(lamps.length,7);
 for(const l of lamps.slice(0,5)){assert.ok(Math.abs(l.z-road.z1)<Math.abs(l.poleZ-road.z1));assert.equal(l.x,l.poleX);}
 assert.ok(lamps[5].x>-68.05&&lamps[6].x<68.05);
 assert.equal(planPoleLamps(poles,[{x:-256,z:road.z1-9}]).length,6);
});
test('Every home lamp puts light on its own wall and step',()=>{
 const patches=planPatches([]);assert.equal(patches.length,dressedHomes().length*7);
 for(const h of dressedHomes()){const s=h.heading===0?1:-1,x=h.x+s*(homeLayout(h).garageX-3.32),z=h.z+s*(h.d/2+.27);assert.ok(patches.some(p=>!p.up&&p.s===s&&Math.hypot(p.x-x,p.z-z)<.01),h.id);}
});
test('Lamps follow the street props, the hour and the player',()=>{
 let extra=null;const atmosphere={sample:{night:0},indoors:false,streetLamps:[],registerGlow(){},setExtraLamps(l){extra=l;}},scene=new THREE.Scene(),streetLife={active:false,group:null,entries:[{item:{model:'pole',...poles[0]},hidden:false},{item:{model:'pole',...poles[1]},hidden:true},{item:{model:'bin',x:0,z:0}}]};
 const night=createNeighborhoodNight({scene,atmosphere,groundHeight:()=>.06,streetLife});night.update({x:0,z:0});assert.equal(night.group,null);
 streetLife.active=true;streetLife.group={};night.update({x:0,z:0});assert.equal(extra.length,1,'A pole that made room has no lamp');assert.deepEqual(extra[0].fade,[LAMP.near,LAMP.far]);
 const patch=night.group.getObjectByName('Lamp light on surfaces');assert.equal(patch.visible,false,'Nothing by day');
 atmosphere.sample.night=1;night.update({x:3,z:4});assert.equal(patch.visible,true);assert.deepEqual(patch.material.uniforms.eye.value.toArray(),[3,4]);
 atmosphere.indoors=true;night.update({x:3,z:4});assert.equal(patch.visible,false);
 streetLife.active=false;night.update({x:3,z:4});assert.equal(night.group.visible,false);
});
test('Patches brighten what is there and never cover it',()=>{const m=createPatchMaterial();assert.equal(m.blendSrc,THREE.DstColorFactor);assert.equal(m.blendDst,THREE.OneFactor);assert.equal(m.depthWrite,false);});
