import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createStreetWater,RAY_START,RAY_GROWTH,RAY_STEPS} from '../assets/street-water.js';
import {createCityMaterials} from '../assets/city-materials.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),lib=THREE.ShaderLib.physical;
const compile=m=>{const s={uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader};m.onBeforeCompile(s);return s;};
test('roads get puddles, a film, rings and traced reflections; pavements only turn damp',()=>{
 const water=createStreetWater(),pbr=createCityMaterials({water}),road=compile(pbr.surface('asphalt',0x41484c)),paving=compile(pbr.surface('concrete',0x92948f)),brick=compile(pbr.surface('brick',0x995544));
 for(const name of ['float puddle','dropRings(vCity','streetReflection(vCity','material.clearcoat=mix','clearcoatNormal=normalize(mix'])assert.ok(road.fragmentShader.includes(name),name);
 assert.equal(road.uniforms.roadWet,water.uniforms.roadWet,'uniforms are shared, not copied');assert.ok(paving.fragmentShader.includes('waterUp')&&!paving.fragmentShader.includes('streetReflection'));assert.ok(!brick.fragmentShader.includes('roadWet'));
 assert.match(pbr.surface('asphalt',0x41484c).customProgramCacheKey(),/-water/);
});
test('the new look works per pixel from a dry road, and the classic look keeps its even sheen',()=>{
 const water=createStreetWater(),pbr=createCityMaterials({water}),road=pbr.surface('asphalt',0x41484c),dry=road.roughness;
 pbr.setWetness(1);assert.ok(road.roughness<dry*.4);assert.equal(water.uniforms.roadWet.value,0);
 water.active=true;pbr.setWetness(1);assert.equal(road.roughness,dry);assert.equal(road.color.getHex(),road.userData.baseColor.getHex());assert.equal(water.uniforms.roadWet.value,1);assert.equal(pbr.wetness,1);
 water.active=false;pbr.setWetness(1);assert.ok(road.roughness<dry*.4);assert.equal(water.uniforms.roadWet.value,0);
 const plain=createCityMaterials().surface('asphalt',0x41484c);assert.doesNotMatch(plain.customProgramCacheKey(),/-water/);assert.ok(!compile(plain).fragmentShader.includes('roadWet'),'phones compile none of it');
});
test('nothing is copied or traced while dry, off or indoors of the classic look',()=>{
 const water=createStreetWater(),pass=water.capture(new THREE.PerspectiveCamera());assert.equal(pass.needsSwap,false);pass.setSize(1280,720);assert.equal(pass.target.width,640);
 water.uniforms.mirrorReady.value=1;water.update(.016,1);assert.equal(pass.enabled,false);assert.equal(water.uniforms.mirrorReady.value,0);assert.equal(water.uniforms.roadRain.value,0);
 water.active=true;water.setWetness(1);water.update(.016,.5);assert.equal(pass.enabled,true);assert.equal(water.uniforms.roadRain.value,.5);water.setWetness(0);water.update(.016);assert.equal(pass.enabled,false);
 water.uniforms.mirrorMap.value={};pass.dispose();assert.equal(water.uniforms.mirrorMap.value,null,'a freed copy is never sampled');
});
test('road paint darkens and shines, then dries to exactly what it was',()=>{
 const water=createStreetWater(),paint=new THREE.MeshStandardMaterial({color:0xe6e2d2,roughness:.94});water.soak(paint);water.active=true;water.setWetness(1);assert.ok(paint.roughness<.35&&paint.color.r<.65);water.setWetness(0);assert.equal(paint.roughness,.94);assert.equal(paint.color.getHex(),0xe6e2d2);
});
test('rays reach across a street in a fixed number of steps',()=>{const reach=RAY_START*RAY_GROWTH**(RAY_STEPS-1);assert.ok(reach>40&&reach<70,String(reach));assert.ok(RAY_STEPS<=28);});
test('the copy follows the scene pass, and only desktops create any of this',()=>{
 const cinema=read('assets/cinematic-renderer.js'),html=read('index.html');assert.match(cinema,/composer\.insertPass\(mirror,1\)/);assert.match(cinema,/composer\.insertPass\(ao,mirror\?2:1\)/);assert.match(html,/streetWater=mobileGraphics\?null:createStreetWater\(\)/);assert.match(html,/streetWater\?\.update\(frameTime,weather\.intensity\)/);
});
