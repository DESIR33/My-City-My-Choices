import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createCharacterShadows,footShade,lampShadows,FOOT_REACH} from '../assets/character-shadows.js';
import {lockPaths,ribbonGeometry,scalpRoots} from '../assets/character-hair.js';
import {clothScale,makeHairMaterial,makeAvatarMaterial,avatarUniforms,CHARACTER_TONES} from '../assets/character-looks.js';
const at=(x,y,z)=>new THREE.Vector3(x,y,z),lamp=(x,z,power=145)=>{const l=new THREE.SpotLight(0xffffff,power,24,1.05,.7);l.position.set(x,6.5,z);l.target.position.set(x,0,z);return l;};
test('a shoe patch is full on the ground, gone when lifted, and never jumps',()=>{
 assert.equal(footShade(0),1);assert.equal(footShade(-.02),1);assert.equal(footShade(FOOT_REACH),0);assert.equal(footShade(3),0);
 for(let h=0;h<.4;h+=.005)assert.ok(footShade(h)>=footShade(h+.005)&&footShade(h)-footShade(h+.005)<.03);
});
test('lamps throw shadows away from themselves and hand over smoothly',()=>{
 const one=lampShadows(at(3,0,0),0,1.5,[lamp(0,0)]);assert.equal(one.length,1);assert.ok(one[0].x>.99&&one[0].length>.5&&one[0].length<=3.2&&one[0].strength>.5);
 assert.equal(lampShadows(at(40,0,0),0,1.5,[lamp(0,0)]).length,0,'out of reach');const off=lamp(0,0);off.visible=false;assert.equal(lampShadows(at(3,0,0),0,1.5,[off]).length,0);
 const low=lamp(0,0);low.position.y=1.4;assert.equal(lampShadows(at(3,0,0),0,1.5,[low]).length,0,'a lamp below head height throws nothing');
 let last=null;for(let x=0;x<=12;x+=.05){const s=lampShadows(at(x,0,1),0,1.5,[lamp(0,0),lamp(12,0)]),pull=s.reduce((n,k)=>n+k.x*k.strength,0);assert.ok(s.every(k=>Number.isFinite(k.x+k.z+k.length+k.strength)&&k.strength<=1));if(last!==null)assert.ok(Math.abs(pull-last)<.12,`jump at ${x}`);last=pull;}
});
test('patches are one bounded draw that lies flat and points along the shoe',()=>{
 const scene=new THREE.Scene(),s=createCharacterShadows(scene,{capacity:4});assert.equal(scene.children.length,1);assert.equal(s.mesh.material.depthWrite,false);
 s.begin();s.foot(2,1,3,1,0,0);s.foot(2,1,3,1,0,.5);s.end();assert.equal(s.count,1,'a lifted shoe adds nothing');
 const m=new THREE.Matrix4();s.mesh.getMatrixAt(0,m);const long=at(0,0,1).transformDirection(m);assert.ok(long.x>.999);const p=at(0,0,0).applyMatrix4(m);assert.ok(p.x===2&&p.z===3&&p.y>1&&p.y<1.02);
 s.begin();for(let i=0;i<20;i++)s.body(i,0,0,0);s.end();assert.equal(s.count,4,'never past capacity');s.begin();s.end();assert.equal(s.mesh.count,0);
});
test('fine curls stay bounded, fan their normals and keep to a triangle budget',()=>{
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(.1,24,16)),actor=new THREE.Group();actor.add(mesh);actor.updateMatrixWorld(true);
 const roots=scalpRoots(mesh,actor,new THREE.Vector3(),(u,v)=>v>.5,640),paths=lockPaths(roots,{strands:6}),g=ribbonGeometry(paths);assert.equal(paths.length,3840);
 assert.ok(g.index.count/3<125000,String(g.index.count/3));for(const k of ['position','normal','color','flow'])assert.ok(g.attributes[k].array.every(Number.isFinite),k);
 g.computeBoundingSphere();assert.ok(g.boundingSphere.radius<.3);assert.ok(paths.every(p=>Number.isFinite(p.crown)),'hats can still hide the crown');
 for(let i=0;i<g.attributes.normal.count;i+=97){const n=new THREE.Vector3().fromBufferAttribute(g.attributes.normal,i);assert.ok(Math.abs(n.length()-1)<1e-4);}
});
test('thread keeps one size on every body and only the new look compiles it',()=>{
 const g=new THREE.PlaneGeometry(1,2),k=clothScale(g,2/.86);assert.ok(Math.abs(k-Math.SQRT2)<.02,String(k));g.scale(100,100,100);assert.ok(Math.abs(clothScale(g,2/.86)-k)<1e-6,'whatever unit the scan uses');assert.equal(clothScale(new THREE.BufferGeometry(),1.5),1.1);
 const compile=m=>{const s={uniforms:{},fragmentShader:THREE.ShaderLib.standard.fragmentShader,vertexShader:THREE.ShaderLib.standard.vertexShader};m.onBeforeCompile(s);return s;},u=avatarUniforms(CHARACTER_TONES.child),make=(part,real)=>compile(makeAvatarMaterial(new THREE.MeshStandardMaterial(),part,u,{},real)).fragmentShader;
 const body=make('body',{value:1});assert.match(body,/float clothNoise/);assert.match(body,/mapN\.xy \*= normalScale\*/);assert.match(body,/clothBump\(normal,personThread/);assert.doesNotMatch(make('head',{value:1}),/float clothNoise/);assert.doesNotMatch(make('body',null),/float clothNoise/);
 assert.match(body,/personKnit=0.;personDenim=0.;/);
 assert.ok(body.indexOf('normal=nonPerturbedNormal;')>body.indexOf('clothBump(normal,personThread'),'gown arms override the scanned shirt normal map');
 for(const real of [null,{value:1}]){const s=compile(makeHairMaterial(real,true));assert.match(s.vertexShader,/attribute vec3 flow/);assert.match(s.fragmentShader,/normal=normalize\(vNormal\)/);}
 assert.notEqual(makeHairMaterial({value:1},true).customProgramCacheKey(),makeHairMaterial({value:1}).customProgramCacheKey());
});
test('the game passes its lamps to people and phones share the ground patches',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/characters\.update\(globalThis\.partyTalk\?Math\.min\(frameTime,\.04\):dt,player,wardrobePreview\?frameTime:0,wardrobePreview\?\.gesture,visualKit\.lamps\(\)\)/);
});
